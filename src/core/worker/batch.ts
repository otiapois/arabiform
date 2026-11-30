import { createCustodyManifest, hashCustodySources, sha256, type CustodySources } from '../audit/custody';
import { archivePathReport, validateArchivePathPlan } from '../archive/path-contract';
import { isHijriTarget } from '../calculators/hijri-fields';
import { createCustodyQrRecords } from '../custody/records';
import { validateGroupingPlan } from '../export/grouping';
import type { preparePrintJobEstimator } from '../export/print-estimator';
import { planCombinedPrint, planSplitPrint } from '../export/print-job';
import { preflightRow, prepareTemplatePreflight } from '../pdf';
import { createGeneratedZip, createMergedPrint, createSplitMergedZip, createStampedPreview } from '../pdf/exports';
import type { inspectImpositionCompatibility } from '../pdf/imposition';
import type { PrintPreflightReceipt } from '../pdf/print-certificate';
import { validateBatchQrPrintRequest, type BatchQrPrintRequest, type QrPrintRequest } from '../pdf/qr-settings';
import { selectBoundaryRows } from '../preflight/spotlight';
import { localVirtualDate } from '../roster/virtual-columns';
import { prepareConditionalFields } from '../rules/conditional-fields';
import { maskText } from '../shaping/redaction';
import { isTafqeetTarget } from '../tafqeet/fields';
import { prepareRosterSchema } from '../validation/roster-schema';
import type { BatchCommand, BatchInput, BatchPreflightResult, BatchProgress, BatchResult, BatchRowResult } from './protocol';
import { resolveRowSelection } from './row-selection';

export const BATCH_CHUNK_SIZE = 25;
type ProgressListener = (progress: BatchProgress) => void;

type RowInputs = Omit<BatchInput, 'roster' | 'sheetName' | 'lookup'>;

function yieldEventLoop() {
  return new Promise<void>((resolve) => setTimeout(resolve, 0));
}

async function preflightBatch(input: RowInputs, progress: (completed: number, total: number) => void, signal?: AbortSignal) {
  const { rows, template, options, conditional, schema, tafqeetRows, tafqeetProtectedInputs, hijriRows, hijriProtectedInput } = input;
  const results: BatchRowResult[] = [];
  progress(0, rows.length);
  if (!rows.length) return { rows: results, spotlight: {}, renderRows: rows, renderOptions: options };
  if (schema?.rules.length && schema.rows.length !== rows.length) throw new Error('schema-row-count-mismatch');
  const validate = schema?.rules.length ? prepareRosterSchema(schema.rules, schema.columns) : undefined;
  const { check, fields, subject } = await prepareTemplatePreflight(template, options);
  const targets = fields.filter(isTafqeetTarget);
  const tafqeet = targets.length
    ? (await import('../tafqeet/batch-values')).prepareTafqeetBatch(targets, subject, options.maskPolicies, tafqeetProtectedInputs)
    : undefined;
  const hijriTarget = fields.find(isHijriTarget);
  const hijri = hijriTarget
    ? (await import('../calculators/hijri-batch-values')).prepareHijriBatch(hijriTarget, tafqeet?.maskPolicies ?? options.maskPolicies, hijriProtectedInput)
    : undefined;
  const maskPolicies = hijri?.maskPolicies ?? tafqeet?.maskPolicies ?? options.maskPolicies;
  const renderOptions = maskPolicies === options.maskPolicies ? options : { ...options, maskPolicies };
  if (tafqeet && tafqeetRows && tafqeetRows.length !== rows.length) throw new Error('tafqeet-row-count-mismatch');
  if (hijri && hijriRows && hijriRows.length !== rows.length) throw new Error('hijri-row-count-mismatch');
  if (conditional?.rules.length && conditional.rows.length !== rows.length) throw new Error('conditional-row-count-mismatch');
  const evaluate = conditional?.rules.length ? prepareConditionalFields(conditional.rules, conditional.columns, fields) : undefined;
  const evaluatedRows = evaluate ? conditional!.rows.map((row, index) => evaluate(rows[index]!, row)) : undefined;
  const renderRows = evaluatedRows?.map(({ values }) => values) ?? [...rows];
  for (let start = 0; start < rows.length; start += BATCH_CHUNK_SIZE) {
    signal?.throwIfAborted();
    const end = Math.min(start + BATCH_CHUNK_SIZE, rows.length);
    for (let index = start; index < end; index++) {
      const schemaDiagnostics = validate?.(schema!.rows[index]!, index + 1);
      if (schemaDiagnostics?.length) {
        results.push({ status: 'flagged', diagnostics: [], pageNumbers: [], fontSizes: {}, schemaDiagnostics });
      } else {
        const current = renderRows[index]!;
        const evaluated = evaluatedRows?.[index];
        const money = tafqeet?.resolve(current, tafqeetRows?.[index]);
        const date = hijri?.resolve(money?.values ?? current, hijriRows?.[index]);
        const derivedDiagnostics = [...(money?.diagnostics ?? []), ...(date?.diagnostics ?? [])];
        const overrides = tafqeet?.overriddenTaxFields;
        const rules = overrides && evaluated
          ? { ...evaluated, ruleApplied: evaluated.ruleApplied.filter(({ field }) => !overrides.has(field)) }
          : evaluated;
        if (derivedDiagnostics.length) {
          const diagnostics = [...derivedDiagnostics, ...(rules?.diagnostics ?? [])];
          const pageNumbers = [...new Set(diagnostics.flatMap((issue) => issue.pageNumbers))].sort((a, b) => a - b);
          results.push({ status: 'flagged', diagnostics, pageNumbers, fontSizes: {}, ...(rules && { ruleApplied: rules.ruleApplied }) });
        } else {
          const values = date?.values ?? money?.values ?? current;
          renderRows[index] = values;
          results.push(await check(values, rules, renderOptions === options ? undefined : maskPolicies));
        }
      }
    }
    progress(results.length, rows.length);
    if (results.length < rows.length) await yieldEventLoop();
  }
  signal?.throwIfAborted();
  const spotlightRows = maskPolicies ? renderRows.map((row) => Object.fromEntries(Object.entries(row).map(([field, value]) =>
    [field, maskText(value, Object.hasOwn(maskPolicies, field) ? maskPolicies[field] : undefined)]))) : renderRows;
  return { rows: results, spotlight: selectBoundaryRows(spotlightRows, results, fields), renderRows, renderOptions };
}

async function selectPrintQr(qr: BatchQrPrintRequest | undefined, rowCount: number, custody: CustodySources, rowNumbers: readonly number[]) {
  if (qr === undefined) return {};
  const request = validateBatchQrPrintRequest(qr, rowCount);
  const qrRecords = 'custodyRecord' in request ? await createCustodyQrRecords(custody, rowNumbers) : undefined;
  const { placement, sizePt } = request;
  const qrStamp: QrPrintRequest = { placement, sizePt,
    payloads: 'payloads' in request ? rowNumbers.map((number) => request.payloads[number - 1]!) : qrRecords!.map(({ payload }) => payload) };
  return { qrStamp, qrRecords };
}

export function createBatchProcessor() {
  let preflightStarted = false;
  let retained: { input: RowInputs & { localDate: string }; checked: BatchPreflightResult } | undefined;
  let printSource: Awaited<ReturnType<typeof inspectImpositionCompatibility>> | undefined;
  let estimatePrint: ReturnType<typeof preparePrintJobEstimator> | undefined;
  let lastMergedReceipt: PrintPreflightReceipt | undefined;
  let pending: Promise<unknown> = Promise.resolve();

  async function handle(command: BatchCommand, notify: ProgressListener, signal?: AbortSignal): Promise<BatchResult> {
    const { phase } = command;
    const progress = (completed: number, total: number) => {
      signal?.throwIfAborted();
      if (phase !== 'preview' && phase !== 'estimate' && phase !== 'certificate') notify({ phase, completed, total });
    };
    if (phase === 'preflight') {
      if (preflightStarted) throw new Error('batch-already-started');
      preflightStarted = true;
      const { roster, sheetName, lookup, ...input } = command.input;
      if (lookup && lookup.unmatchedKeysCount > 0 && lookup.unmatchedPolicy !== 'allow-blank') throw new Error('unmatched-primary-key');
      const { renderRows, renderOptions, ...preflight } = await preflightBatch(input, progress, signal);
      const custody = await hashCustodySources(input.template, roster, sheetName, lookup);
      signal?.throwIfAborted();
      const checked = { ...preflight, custody, ...(custody.lookupJoin && { lookupJoin: custody.lookupJoin }) };
      retained = { input: { template: input.template, options: renderOptions, rows: renderRows,
        archiveProtectedColumns: input.archiveProtectedColumns,
        localDate: input.localDate ?? localVirtualDate(new Date()) }, checked };
      return checked;
    }
    if (!retained) throw new Error('batch-not-ready');
    if (phase === 'merged') lastMergedReceipt = undefined;
    const { input, checked: { rows: results, custody } } = retained;
    if (phase === 'certificate') {
      if (!lastMergedReceipt) throw new Error('print-certificate-unavailable');
      if (lastMergedReceipt.mergedPdfSha256 !== command.merged.mergedPdfSha256) throw new Error('print-certificate-output-mismatch');
      const { createPrintCertificate } = await import('../pdf/print-certificate');
      return createPrintCertificate(command.merged.bytes, lastMergedReceipt, command.names, input.options.fonts);
    }
    if (phase === 'estimate') {
      const { preparePrintJobEstimator } = await import('../export/print-estimator');
      printSource ??= await (await import('../pdf/imposition')).inspectImpositionCompatibility(input.template);
      estimatePrint ??= preparePrintJobEstimator(input.options);
      return estimatePrint({
        ...command, ...printSource, rows: results, custody, exportedAt: localVirtualDate(new Date()),
      });
    }
    const { colorMode = input.options.colorMode } = command;
    const getPdfBytes = async (index: number) => {
      if (signal) {
        // A direct caller on the UI thread needs an event-loop turn to handle Cancel.
        await yieldEventLoop();
        signal.throwIfAborted();
      }
      const { pdfBytes } = await preflightRow(input.template, input.rows[index]!, { ...input.options, colorMode });
      signal?.throwIfAborted();
      if (!pdfBytes) throw new Error('batch-render-failed');
      return pdfBytes;
    };
    const approvalSeal = command.approvalSeal === undefined ? undefined : { settings: command.approvalSeal, fonts: input.options.fonts,
      context: { date: input.localDate, batchId: custody.templateSha256.slice(0, 8) + '-' + custody.rosterSha256.slice(0, 8) } };
    const watermark = command.watermark && { settings: command.watermark, fonts: input.options.fonts };
    if (phase === 'preview') {
      if (results[command.rowIndex]?.status !== 'pass') return undefined;
      if (!approvalSeal && !watermark && !(colorMode === 'monochrome-print' && command.qrStamp)) return getPdfBytes(command.rowIndex);
      const { qrStamp } = await selectPrintQr(command.qrStamp, results.length, custody, [command.rowIndex + 1]);
      return createStampedPreview(await getPdfBytes(command.rowIndex), approvalSeal, qrStamp, colorMode, watermark);
    }

    const individualZip = phase === 'zip' || phase === 'dispatch';
    const coverSheet = individualZip ? undefined : command.coverSheet;
    const filenames = individualZip ? command.filenames : coverSheet?.filenames;
    if (filenames && filenames.length !== results.length) {
      throw new Error(individualZip ? 'batch-filename-count-mismatch' : 'cover-sheet-invalid-metadata');
    }
    const grouping = phase === 'merged' ? undefined : command.grouping;
    const archivePaths = individualZip ? command.archivePaths : undefined;
    if (archivePaths && grouping) throw new Error('archive-path-grouping-conflict');
    if (archivePaths) validateArchivePathPlan(archivePaths, results.length);
    const pathRows = archivePaths?.rows ?? grouping?.rows;
    const scope = resolveRowSelection(results, command.rowSelection);
    const { selectedRowNumbers } = scope;
    if (!selectedRowNumbers.length) throw new Error('empty-export');
    const fields = [...new Set(selectedRowNumbers.flatMap((number) => results[number - 1]!.redactedFields ?? []))];
    const redactedFields = fields.length ? fields : undefined;
    const dispatch = phase === 'dispatch' && await import('../dispatch/eml-pack');
    let prepared: ReturnType<typeof import('../dispatch/eml-pack')['prepareDispatchRows']> | undefined;
    if (phase === 'dispatch' && dispatch) {
      if (command.rows.length !== results.length) throw new Error('dispatch-row-count-mismatch');
      const unsafe = new Set(command.unsafeFilenameRows);
      const protectedColumns = new Set([...(input.archiveProtectedColumns ?? []), ...(command.protectedColumns ?? [])]);
      if (grouping && protectedColumns.has(grouping.groupByColumn)
        || archivePaths?.folderColumns.some((column) => protectedColumns.has(column))) return { status: 'blocked',
        issues: selectedRowNumbers.map((rowNumber) => ({ rowNumber, code: 'protected-column', field: 'attachment' })) };
      prepared = dispatch.prepareDispatchRows(command.settings, selectedRowNumbers.map((rowNumber) => ({
        rowNumber, values: command.rows[rowNumber - 1]!,
        filename: pathRows?.[rowNumber - 1]?.filename ?? command.filenames[rowNumber - 1]!,
        zipPath: pathRows?.[rowNumber - 1]?.zipPath, unsafeFilename: unsafe.has(rowNumber),
        archivePath: archivePaths !== undefined,
      })), protectedColumns);
      if (prepared.status === 'blocked') return prepared;
    }
    if (grouping) validateGroupingPlan(grouping, results.length);
    if (archivePaths?.folderColumns.some((column) => input.archiveProtectedColumns?.includes(column))) {
      throw new Error('redaction-protected-archive-folder');
    }
    const outputRows = (rowNumbers: readonly number[], names: readonly string[]) =>
      rowNumbers.map((number, index) => ({ filename: names[index]!, getPdfBytes: () => getPdfBytes(number - 1) }));
    const { qrStamp, qrRecords } = await selectPrintQr(!individualZip || command.flattenZip ? command.qrStamp : undefined,
      results.length, custody, selectedRowNumbers);
    if (individualZip) {
      const paths = pathRows && selectedRowNumbers.map((number) => pathRows[number - 1]!.zipPath);
      const ready = outputRows(selectedRowNumbers,
        selectedRowNumbers.map((number) => pathRows?.[number - 1]?.filename ?? command.filenames[number - 1] ?? ''));
      const archiveReport = archivePaths && archivePathReport(archivePaths, selectedRowNumbers);
      const zip = await createGeneratedZip(ready, progress, command.flattenZip, watermark, qrStamp, paths, approvalSeal, colorMode,
        archivePaths ? 'archive' : undefined);
      const pdfZip = { ...zip, ...(grouping && { groupByColumn: grouping.groupByColumn }), ...(qrRecords && { qrRecords }),
        ...(redactedFields && { redactedFields }), ...archiveReport };
      if (phase !== 'dispatch' || !dispatch || !prepared) return pdfZip;
      const custodyManifest = createCustodyManifest(custody, {
        ...(command.flattenZip ? { attachmentVariant: 'flattened', flattenedEntries: zip.entries }
          : { attachmentVariant: 'editable', entries: zip.entries }),
        groupByColumn: grouping?.groupByColumn, qrRecords, redactedFields,
        monochromeProof: zip.monochromeProof, colorSpace: zip.colorSpace, contrastRatios: zip.contrastRatios,
        ...archiveReport,
      }, scope);
      const pack = await dispatch.createDispatchPack(prepared, zip, { redactedFields, custodyManifest });
      return pack.status === 'ready' && command.includePdfZip ? { ...pack, pdfZip } : pack;
    }
    const context = { rows: results, rowNumbers: selectedRowNumbers, coverSheet, exportedAt: new Date(), preflight: input.options, custody };
    if (phase === 'split') {
      const groups = planSplitPrint(context, command.grouping).map(({ filenames, ...group }) => ({
        ...group, rows: outputRows(group.rowNumbers, filenames),
      }));
      return createSplitMergedZip(groups, custody, scope, command.grouping.groupByColumn, progress, watermark, qrStamp, command.imposition,
        qrRecords, approvalSeal, command.fourUp, redactedFields, colorMode);
    }
    const combined = planCombinedPrint(context);
    const imposition = command.imposition ?? '1-up';
    const { bytes, coverPages, pageCount, recordScales, ...proof } = await createMergedPrint(outputRows(combined.rowNumbers, combined.filenames),
      progress, combined.cover, watermark, qrStamp, imposition, approvalSeal, command.fourUp, colorMode);
    const mergedPdfSha256 = await sha256(bytes);
    signal?.throwIfAborted();
    let minimum = Infinity;
    let mappedInkOutsidePrint = false;
    for (const [index, rowNumber] of selectedRowNumbers.entries()) {
      const { smallestInkFontSizePt, mappedInkOutsidePrint: outside } = results[rowNumber - 1]!;
      if (smallestInkFontSizePt !== undefined) minimum = Math.min(minimum, smallestInkFontSizePt * (recordScales?.[index] ?? 1));
      if (outside) mappedInkOutsidePrint = true;
    }
    lastMergedReceipt = { sources: custody, mergedPdfSha256, readyCount: selectedRowNumbers.length, excludedCount: results.length - selectedRowNumbers.length,
      exportScope: scope.exportScope, imposition, pageCount, coverPages, mappedInkOutsidePrint, ...proof,
      ...(Number.isFinite(minimum) && { minimumMappedFontPt: minimum }) };
    return { bytes, mergedPdfSha256, ...proof, ...(qrRecords && { qrRecords }), ...(redactedFields && { redactedFields }) };
  }

  return (command: BatchCommand, notify: ProgressListener, signal?: AbortSignal) => {
    // Serialize requests so previews, estimates and exports share one prepared batch.
    const current = pending.then(async () => {
      signal?.throwIfAborted();
      const result = await handle(command, notify, signal);
      if (signal) await yieldEventLoop();
      signal?.throwIfAborted();
      return result;
    });
    pending = current.then(() => undefined, () => undefined);
    return current;
  };
}
