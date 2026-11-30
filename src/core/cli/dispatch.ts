import Papa from 'papaparse';
import { escapeSpreadsheetCell } from '../roster/spreadsheet-csv';
import { archivePathReport, planArchivePaths, type ArchivePathSettings } from '../archive/path-planner';
import { archiveFolderColumns } from '../archive/path-settings';
import { GREGORIAN_DATE_COLUMN, hasHijriTarget, hijriSourceRow } from '../calculators/hijri-fields';
import { createCustodyManifest, MERGED_CUSTODY_FILENAME, type CustodyVariant } from '../audit/custody';
import { DISPATCH_CSV_FILENAME, DISPATCH_JSON_FILENAME, DISPATCH_ZIP_FILENAME, unsafeDispatchFilenameRows } from '../dispatch/eml-pack';
import { parseCustodyManifest, verifyCustodyPdf, verifyCustodyQr } from '../custody/verify';
import { consolidateCustodyLedgers, LEDGER_FILENAMES, LEDGER_NOTICE, type LedgerOptions, type LedgerSource } from '../custody/consolidator';
import { BATCH_DIFF_CSV_FILENAME, BATCH_DIFF_JSON_FILENAME, BatchDiffError, compareBatches, DELTA_ZIP_FILENAME } from '../diff/batch-diff';
import { buildBatchDiffSummary, DELTA_SUMMARY_FILENAME } from '../diff/summary';
import { isRecord, validateMappingPreset } from '../draft/mapping-preset';
import { planGroupedOutput } from '../export/grouping';
import { extractBatch, type ExtractInput } from '../extractor/extract';
import { createAudit, inspectTemplate } from '../pdf';
import { ApprovalSealError, type ApprovalSealProblem } from '../pdf/approval-seal-settings';
import { resolveQrPayload } from '../pdf/qr-encoder';
import { DEFAULT_QR_SIZE_PT, type BatchQrPrintRequest } from '../pdf/qr-settings';
import { BUILT_IN_SEAL_PRESETS, parseSealPreset } from '../pdf/seal-presets';
import type { FontBytes } from '../pdf/shaping';
import { PACKET_MANIFEST_FILENAME, PACKET_ZIP_FILENAME, preflightPacket, readPacketRoster, type PacketInput } from '../packet/assembler';
import { PdfIntakeError } from '../pdf/template';
import { autoMap, inspectRosterWorkbook, planFilenames, readRoster, type RosterSheet } from '../roster';
import { filenameKey, physicalFilenameColumns } from '../roster/filenames';
import { joinLookup, lookupJoinAudit, type LookupIssue, type LookupJoinAudit, type LookupRosterInput } from '../roster/lookup-join';
import type { CustodyLookupInput } from '../audit/custody';
import { resolveVirtualMapping } from '../roster/virtual-columns';
import { protectedTafqeetInputs, reviewFilenamePattern, reviewSourceColumns } from '../shaping/redaction';
import { generateStudioTemplate } from '../studio/templates';
import { hasTafqeetTarget, tafqeetSourceRow } from '../tafqeet/fields';
import { buildTemplateMigrationReport, inspectTemplateDiff, migrateTemplatePreset,
  MIGRATED_PRESET_FILENAME, serializeTemplateMigrationReportCsv, TEMPLATE_MIGRATION_CSV_FILENAME,
  TEMPLATE_MIGRATION_JSON_FILENAME, TemplateDiffIntakeError } from '../template/diff-migrator';
import { createBatchProcessor } from '../worker/batch';
import type { BatchDispatchResult, BatchMergedResult, BatchPreflightResult, BatchZipResult } from '../worker/protocol';
import { resolveRowSelection } from '../worker/row-selection';
import { cliWatermark, type BatchCommandLine, type CliCommand } from './arguments';

type BatchSources = {
  template: Uint8Array;
  roster: Uint8Array;
  templateName: string;
  rosterName: string;
  lookup?: Omit<LookupRosterInput, 'sheetName'>;
  presetJson?: string;
  sealPresetJson?: Uint8Array;
  fonts: FontBytes;
  date: string;
};

export type CliJob =
  | (({ mode: 'preflight' } | { mode: 'fill' }) & { command: BatchCommandLine; sources: BatchSources })
  | { mode: 'packet'; input: PacketInput; mappingsJson?: string }
  | { mode: 'statement-pack'; input: import('../statement/engine').StatementPackInput }
  | { mode: 'inspect-prepress'; templateBytes: Uint8Array; fonts: FontBytes; safeMarginMm: number; strictPrepress: boolean; cleanBidi: boolean;
    data?: { bytes: Uint8Array; name: string; sheet?: string } }
  | { mode: 'diff-template'; old: Uint8Array; new: Uint8Array; presetJson?: string; renameMapJson?: string }
  | { mode: 'diff-batch'; previous: Uint8Array; next: Uint8Array; fonts: FontBytes }
  | { mode: 'extract'; inputs: readonly ExtractInput[] }
  | { mode: 'merge-ledgers'; sources: readonly LedgerSource[]; options: LedgerOptions; loadFonts: () => Promise<FontBytes> }
  | { mode: 'verify'; manifestJson: string; source: { qrPayload: string } | {
    inputs: readonly (ExtractInput & { parentFolder?: string; logicalPath?: string })[];
    variant?: CustodyVariant;
  } }
  | ((Omit<Extract<CliCommand, { mode: 'studio'; template: unknown }>, 'outDir'>
    | Omit<Extract<CliCommand, { mode: 'studio'; starterTemplate: unknown }>, 'outDir'>) & { fonts: FontBytes })
  | Extract<CliCommand, { mode: 'tafqeet' | 'hijri-date' }>
  | { mode: 'saudi-eosb'; input: Extract<CliCommand, { mode: 'saudi-eosb' }>['input']; includeHandoff?: boolean }
  | { mode: 'saudi-nitaqat'; input: Extract<CliCommand, { mode: 'saudi-nitaqat' }>['input']; loadFonts?: () => Promise<FontBytes> };

type CliArtifact = { name: string; data: string | Uint8Array };
type CliResult = { exitCode: 0 | 1 | 2; report: { status: string } & Record<string, unknown>; artifacts: CliArtifact[]; diagnostic?: boolean };

const idle = () => {};
const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n';
const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error);

async function runPrepress({ templateBytes, fonts, safeMarginMm, strictPrepress, cleanBidi, data }: Extract<CliJob, { mode: 'inspect-prepress' }>): Promise<CliResult> {
  const { inspectPrepress, prepressAuditCsv, PREFLIGHT_AUDIT_JSON, PREFLIGHT_AUDIT_CSV, PREFLIGHT_CLEANED_DATA } = await import('../prepress/inspector');
  const { cleanSafeBidiIssues } = await import('../prepress/bidi-preflight');
  let sheet: RosterSheet | undefined;
  if (data) {
    const options = { exactHeaders: true, preserveExplicitEmptyRows: true };
    if (/\.xlsx$/i.test(data.name)) {
      const workbook = inspectRosterWorkbook(data.bytes, options);
      const sheetName = data.sheet ?? workbook.sheetNames[0];
      if (sheetName === undefined) throw new Error('invalid-roster-sheet');
      sheet = workbook.readSheet(sheetName);
    } else sheet = (await readRoster(data.bytes, data.name, options)).sheets[0]!;
  }
  let changedCells = 0;
  const rows = sheet?.rows.map((row) => cleanBidi ? { ...row, values: Object.fromEntries(Object.entries(row.values).map(([field, original]) => {
    const cleaned = cleanSafeBidiIssues(original);
    if (cleaned !== original) changedCells++;
    return [field, cleaned];
  })) } : row);
  const audit = await inspectPrepress({ templateBytes, dataBytes: data?.bytes, rows, safeMarginMm, fonts });
  const blocked = audit.status === 'blocked';
  const report = { status: blocked ? 'blocked' : audit.severity === 'GREEN' ? 'clean' : 'flagged', severity: audit.severity, findings: audit.findings.length,
    ...(cleanBidi && !blocked && { changedCells }), ...(sheet && data && /\.xlsx$/i.test(data.name) && { sheetName: sheet.name }) };
  const artifacts: CliArtifact[] = [
    { name: PREFLIGHT_AUDIT_JSON, data: json(audit) },
    { name: PREFLIGHT_AUDIT_CSV, data: prepressAuditCsv(audit) },
  ];
  if (!blocked && cleanBidi && sheet && rows) {
    const records = [sheet.headers, ...rows.map(({ values }) => sheet!.headers.map((field) => values[field]!))];
    artifacts.push({ name: PREFLIGHT_CLEANED_DATA, data: '\uFEFF' + Papa.unparse(records.map((row) => row.map(escapeSpreadsheetCell)),
      { quotes: (value) => value === '' }) + '\r\n' });
  }
  return { exitCode: blocked || strictPrepress && audit.severity !== 'GREEN' ? 2 : 0, report, artifacts, diagnostic: blocked };
}

async function runBatchDiff({ previous, next, fonts }: Extract<CliJob, { mode: 'diff-batch' }>): Promise<CliResult> {
  try {
    const result = await compareBatches(previous, next);
    return { exitCode: 0, report: { status: 'clean', counts: result.counts, reprint: result.reprint, hashes: result.hashes }, artifacts: [
      { name: DELTA_ZIP_FILENAME, data: result.deltaZip },
      { name: BATCH_DIFF_CSV_FILENAME, data: result.auditCsv },
      { name: BATCH_DIFF_JSON_FILENAME, data: result.auditJson },
      { name: DELTA_SUMMARY_FILENAME, data: await buildBatchDiffSummary(result, fonts) },
    ] };
  } catch (error) {
    if (!(error instanceof BatchDiffError)) throw error;
    return { exitCode: 2, report: { status: 'blocked', issues: [{ batch: error.batch, code: error.code, path: error.path }] },
      artifacts: [], diagnostic: true };
  }
}

async function runTemplateDiff(job: Extract<CliJob, { mode: 'diff-template' }>): Promise<CliResult> {
  let preset: unknown;
  let renameMap: unknown;
  try {
    if (job.presetJson !== undefined) preset = JSON.parse(job.presetJson);
    if (job.renameMapJson !== undefined) {
      renameMap = JSON.parse(job.renameMapJson);
      // JSON.parse keeps only the last duplicate key. Count separators outside quoted strings
      // in the flat map so duplicate source keys cannot silently replace an explicit choice.
      if (isRecord(renameMap) && Object.values(renameMap).every((value) => typeof value === 'string')) {
        const separators = [...job.renameMapJson.matchAll(/"(?:[^"\\]|\\[\s\S])*"|:/g)].filter(([token]) => token === ':');
        if (separators.length !== Object.keys(renameMap).length) renameMap = null;
      }
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return { exitCode: 1, report: { status: 'usage-error', message: 'Use valid JSON for --preset and --rename-map.' }, artifacts: [], diagnostic: true };
  }
  let diff: Awaited<ReturnType<typeof inspectTemplateDiff>>;
  try {
    diff = await inspectTemplateDiff(job.old, job.new);
  } catch (error) {
    if (!(error instanceof TemplateDiffIntakeError)) throw error;
    return { exitCode: 2, report: { status: 'blocked', issues: [{ side: error.side, code: error.code }] },
      artifacts: [], diagnostic: true };
  }
  const migration = job.presetJson === undefined ? undefined : migrateTemplatePreset(diff, preset, renameMap);
  const report = buildTemplateMigrationReport(diff, migration);
  const artifacts: CliArtifact[] = [
    { name: TEMPLATE_MIGRATION_CSV_FILENAME, data: serializeTemplateMigrationReportCsv(report) },
    { name: TEMPLATE_MIGRATION_JSON_FILENAME, data: json(report) },
  ];
  if (migration?.preset) artifacts.push({ name: MIGRATED_PRESET_FILENAME, data: json(migration.preset) });
  return { exitCode: report.status === 'clean' ? 0 : 2, report, artifacts };
}

async function runPacket(input: PacketInput, mappingsJson?: string): Promise<CliResult> {
  if (mappingsJson !== undefined) {
    let mappings: unknown;
    try {
      mappings = JSON.parse(mappingsJson);
    } catch {
      // Return the same usage error for invalid JSON and invalid mapping structure.
    }
    if (!Array.isArray(mappings) || mappings.length !== input.templates.length ||
      mappings.some((mapping) => mapping !== null && (typeof mapping !== 'object' || Array.isArray(mapping)
        || Object.entries(mapping).some(([field, header]) => !field.trim() || typeof header !== 'string' || !header.trim())))) {
      return { exitCode: 1, report: { status: 'usage-error', message: 'Use a JSON array with one field-to-header object or null per template.' },
        artifacts: [], diagnostic: true };
    }
    input = { ...input, templates: input.templates.map((template, index) => ({ ...template, mapping: mappings[index] ?? undefined })) };
  }
  const checked = await preflightPacket(input);
  if (checked.status === 'blocked') {
    return { exitCode: 2, report: { ...checked, ready: 0, flagged: 0 }, artifacts: [], diagnostic: true };
  }
  const { ready, flagged, rows, lookupJoin, lookupIssues, plannedArchivePaths, pathSanitizations } = checked;
  const report = { status: flagged ? 'flagged' : 'clean', ready, flagged,
    ...((flagged > 0 || lookupJoin && rows.some(({ sourceWarnings }) => sourceWarnings.length)) && { rows }),
    ...(lookupJoin && { lookupJoin, lookupIssues }), ...(plannedArchivePaths && { plannedArchivePaths, pathSanitizations }) };
  if (!ready) return { exitCode: 2, report, artifacts: [], diagnostic: true };
  const { zipBytes, manifestJson } = await checked.assemble();
  return { exitCode: flagged ? 2 : 0, report, artifacts: [
    { name: PACKET_ZIP_FILENAME, data: zipBytes }, { name: PACKET_MANIFEST_FILENAME, data: manifestJson },
  ] };
}

function blockedBatch(mode: BatchCommandLine['mode'], code: string, message: string, detail?: Omit<ApprovalSealProblem, 'code'>): CliResult {
  const report = { status: 'blocked', ready: 0, flagged: 0, issues: [{ code, message, ...detail }] };
  return { exitCode: 2, report, diagnostic: mode === 'fill', artifacts: mode === 'preflight' ? [
    { name: 'arabiform-preflight.csv', data: Papa.unparse([['status', 'code', 'message'], ['blocked', code, message]], { escapeFormulae: true }) + '\r\n' },
    { name: 'arabiform-preflight.json', data: json(report) },
  ] : [] };
}

function blockedArchive(code: string, message: string): CliResult {
  return { exitCode: 2, report: { status: 'blocked', ready: 0, flagged: 0, issues: [{ code, message }] },
    diagnostic: true, artifacts: [] };
}

async function runBatch(command: BatchCommandLine, sources: BatchSources): Promise<CliResult> {
  const { mode, files } = command;
  const sealOption = mode === 'fill' ? command.sealPreset : undefined;
  const selectedSeal = sealOption && ('id' in sealOption ? BUILT_IN_SEAL_PRESETS[sealOption.id]
    : sources.sealPresetJson && parseSealPreset(sources.sealPresetJson));
  if (sealOption && !selectedSeal) return blockedBatch(mode, 'approval-seal-invalid-settings', 'Use a valid v1 UTF-8 seal preset of at most 4096 bytes.');
  let preset: ReturnType<typeof validateMappingPreset>;
  if (sources.presetJson !== undefined) {
    try {
      preset = validateMappingPreset(JSON.parse(sources.presetJson));
    } catch {
      // Fall through to the same usage error for invalid JSON and invalid preset structure.
    }
    if (!preset) return { exitCode: 1, report: { status: 'usage-error', message: 'Invalid mapping preset. Export a mapping preset (v1–v16) from ArabiForm.' }, artifacts: [], diagnostic: true };
  }
  const groupBy = files.groupBy ?? (preset && 'groupByColumn' in preset ? preset.groupByColumn : null);
  const savedArchivePaths = preset?.version === 16 ? preset.archivePathSettings : undefined;
  const archivePathSettings: ArchivePathSettings | undefined = savedArchivePaths || files.archivePathSettings
    ? { folderPattern: '', filenameMode: 'preserve-arabic', ...savedArchivePaths, ...files.archivePathSettings } : undefined;
  let folderColumns: string[] = [];
  if (archivePathSettings) {
    if (groupBy != null) return blockedArchive('archive-path-grouping-conflict', 'Choose archive path settings or a grouping column.');
    try {
      folderColumns = archiveFolderColumns(archivePathSettings.folderPattern);
    } catch {
      return blockedArchive('invalid-archive-folder-pattern', 'Use a relative archive folder pattern with at most four folders.');
    }
  }

  let template: Awaited<ReturnType<typeof inspectTemplate>>;
  try {
    template = await inspectTemplate(sources.template);
  } catch (error) {
    if (!(error instanceof PdfIntakeError)) throw error;
    return blockedBatch(mode, error.code, 'Use an unsigned, unencrypted AcroForm PDF with supported editable fields.');
  }
  const xlsx = /\.xlsx$/i.test(sources.rosterName);
  let sheet: RosterSheet;
  try {
    if (xlsx) {
      const workbook = inspectRosterWorkbook(sources.roster);
      const name = files.sheet ?? workbook.sheetNames[0]!;
      if (!workbook.sheetNames.includes(name)) return blockedBatch(mode, 'unknown-sheet', 'Choose an exact visible worksheet name. Available sheets: ' + workbook.sheetNames.join(', '));
      if (/[\p{Cc}\p{Cs}]/u.test(name)) return blockedBatch(mode, 'invalid-sheet-name', 'The worksheet name contains unsupported characters.');
      sheet = workbook.readSheet(name);
    } else {
      sheet = (await readRoster(sources.roster, sources.rosterName, { preserveExplicitEmptyRows: Boolean(files.lookup) })).sheets[0]!;
    }
  } catch (error) {
    return blockedBatch(mode, errorMessage(error), 'Check the roster format, headers, and selected worksheet.');
  }
  let lookupProof: CustodyLookupInput | undefined;
  let lookupJoin: LookupJoinAudit | undefined;
  let lookupIssues: LookupIssue[] | undefined;
  if (files.lookup) {
    const source = sources.lookup;
    if (!source) return blockedBatch(mode, 'missing-lookup-source', 'Supply the selected lookup table file.');
    let lookupSheet: RosterSheet;
    try {
      lookupSheet = await readPacketRoster({ ...source, sheetName: files.lookup.sheetName }, true);
    } catch (error) {
      return blockedBatch(mode, errorMessage(error), 'Check the lookup table format, headers, and selected visible worksheet.');
    }
    const joined = joinLookup(sheet, lookupSheet, files.lookup);
    lookupJoin = lookupJoinAudit(files.lookup, joined.unmatchedKeysCount);
    lookupIssues = joined.issues;
    if (joined.status === 'blocked') {
      const report = { status: 'blocked', ready: 0, flagged: 0, lookupJoin, lookupIssues,
        issues: [{ code: 'lookup-join-blocked', message: 'Correct the lookup key and relationship issues before exporting PDFs.' }] };
      return { exitCode: 2, report, diagnostic: true, artifacts: mode === 'preflight' ? [
        { name: 'arabiform-preflight.csv', data: Papa.unparse([['status', 'code', 'detail', 'unmatchedKeysCount'],
          ...lookupIssues.map(({ code, ...detail }) => ['blocked', code, JSON.stringify(detail), joined.unmatchedKeysCount])], { escapeFormulae: true }) + '\r\n' },
        { name: 'arabiform-preflight.json', data: json(report) },
      ] : [] };
    }
    lookupProof = { bytes: source.bytes, ...lookupJoin, ...(/\.xlsx$/i.test(source.name) && { sheetName: lookupSheet.name }) };
    sheet = joined.sheet;
  }
  const { rows, headers } = sheet;
  if (!rows.length) return blockedBatch(mode, 'empty-roster', 'Add at least one data row to the selected roster.');
  const fields = new Map(template.fields.filter((field) =>
    !field.readOnly && (field.kind === 'text' || field.kind === 'checkbox' || Boolean(field.choices?.length)))
    .map((field) => [field.name, field]));
  const automaticFields = [...fields].flatMap(([name, { kind }]) => kind === 'text' || kind === 'checkbox' ? [name] : []);
  const autoTafqeet = hasTafqeetTarget(template.fields);
  const autoHijri = hasHijriTarget(template.fields);
  const actualMappings = Object.entries(preset?.mapping ?? autoMap(automaticFields, headers)).filter(([, column]) => column);
  const requireCurrency = command.mode === 'fill' ? command.requireCurrency : undefined;
  if (requireCurrency !== undefined) {
    const currencyColumn = actualMappings.find(([field]) => field === 'Currency')?.[1];
    if (!currencyColumn || rows.some(({ values }) => values[currencyColumn]?.trim().toUpperCase() !== requireCurrency)) {
      return blockedBatch(mode, 'recipe-currency-mismatch', `Every roster row must use ${requireCurrency} in the Currency column.`);
    }
  }
  const virtualMappings = Object.entries(preset && 'virtualMappings' in preset ? preset.virtualMappings : {});
  const alignOverrides = preset && 'alignOverrides' in preset ? preset.alignOverrides : undefined;
  const fieldTypography = preset && 'fieldTypography' in preset ? preset.fieldTypography : undefined;
  const conditionalRules = preset && 'conditionalRules' in preset && preset.conditionalRules.length ? preset.conditionalRules : undefined;
  const schemaRules = preset && 'schemaRules' in preset && preset.schemaRules.length ? preset.schemaRules : undefined;
  const mismatches = [
    ...actualMappings.filter(([field, column]) => !fields.has(field) || !headers.includes(column)).map(([field, column]) => JSON.stringify([field, column])),
    ...virtualMappings.filter(([field]) => fields.get(field)?.kind !== 'text').map(([field]) => JSON.stringify(field)),
    ...Object.keys(alignOverrides ?? {}).filter((field) => fields.get(field)?.kind !== 'text').map((field) => JSON.stringify(field)),
    ...Object.keys(fieldTypography ?? {}).filter((field) => fields.get(field)?.kind !== 'text').map((field) => JSON.stringify(field)),
  ];
  if (mismatches.length) return blockedBatch(mode, 'preset-source-mismatch', 'Update the preset mappings or choose matching files: ' + mismatches.join(', '));
  if (!actualMappings.length && !virtualMappings.length && !autoTafqeet && !autoHijri) {
    return blockedBatch(mode, 'no-mapping', 'Supply a preset or use matching template field names and roster headers.');
  }

  const { maskPolicies } = command;
  const mapped = new Set([...actualMappings, ...virtualMappings].map(([field]) => field));
  if (Object.keys(maskPolicies ?? {}).some((field) => fields.get(field)?.kind !== 'text' || !mapped.has(field))) {
    return blockedBatch(mode, 'invalid-redaction-field', 'Redaction requires an exact mapped editable text field.');
  }
  const protectedColumns = reviewSourceColumns(maskPolicies ?? {}, actualMappings, conditionalRules);
  if (folderColumns.some((column) => protectedColumns.has(column))) {
    return blockedArchive('redaction-protected-archive-folder', 'Choose archive folder columns outside the redacted fields.');
  }
  if (folderColumns.some((column) => !headers.includes(column))) {
    return blockedArchive('archive-unknown-folder-column', 'Use exact roster headers in the archive folder pattern.');
  }
  if (groupBy != null && !headers.includes(groupBy)) return blockedBatch(mode, 'invalid-grouping-column', 'Choose an exact roster header for grouping: ' + groupBy);
  if (groupBy != null && protectedColumns.has(groupBy)) {
    return blockedBatch(mode, 'redaction-protected-group', 'Choose a grouping column outside the redacted fields.');
  }
  const explicitPattern = command.mode === 'fill' ? command.filenamePattern : undefined;
  const selectedPattern = explicitPattern ?? preset?.filenamePattern;
  const missingFilenameColumns = selectedPattern === undefined
    ? [] : [...new Set(physicalFilenameColumns(selectedPattern))].filter((column) => !headers.includes(column));
  if (explicitPattern !== undefined && missingFilenameColumns.length) {
    return blockedBatch(mode, 'missing-filename-columns', 'Use exact roster headers in --filename-pattern: ' + missingFilenameColumns.join(', '));
  }
  const localDate = files.date ?? sources.date;
  const filenamePattern = reviewFilenamePattern(selectedPattern, protectedColumns);
  const grouping = groupBy == null ? undefined : planGroupedOutput(rows, groupBy, filenamePattern, { localDate });
  const archivePaths = archivePathSettings && planArchivePaths(rows, filenamePattern, archivePathSettings, { localDate });
  const pathRows = archivePaths?.rows ?? grouping?.rows;
  const filenamePlans = archivePaths?.rows ?? planFilenames(rows, filenamePattern, { localDate });
  const cells = rows.map(({ values }) => values);
  const run = createBatchProcessor();
  const checked = await run({ phase: 'preflight', input: {
    template: sources.template, roster: sources.roster, sheetName: xlsx && lookupProof ? sheet.name : files.sheet, localDate,
    ...(lookupProof && { lookup: lookupProof }),
    ...(autoTafqeet && { tafqeetRows: cells.map(tafqeetSourceRow),
      ...(protectedColumns.size && { tafqeetProtectedInputs: protectedTafqeetInputs(protectedColumns, Object.fromEntries(actualMappings), conditionalRules) }) }),
    ...(autoHijri && { hijriRows: cells.map(hijriSourceRow), hijriProtectedInput: protectedColumns.has(GREGORIAN_DATE_COLUMN) }),
    ...(archivePaths && protectedColumns.size && { archiveProtectedColumns: [...protectedColumns] }),
    rows: rows.map(({ values }, index) => Object.fromEntries([
      ...actualMappings.map(([field, column]) => [field, values[column]!]),
      ...virtualMappings.map(([field, binding]) => [field, resolveVirtualMapping(binding, index + 1, localDate)]),
    ])),
    ...(conditionalRules && { conditional: { rules: conditionalRules, columns: headers, rows: cells } }),
    ...(schemaRules && { schema: { rules: schemaRules, columns: headers, rows: cells } }),
    options: { fonts: sources.fonts, minFontSize: preset?.minFontSize, preferredFont: preset?.font, alignOverrides, fieldTypography, maskPolicies },
  } }, idle) as BatchPreflightResult;
  const scope = resolveRowSelection(checked.rows);
  const ready = scope.selectedRowNumbers.length;
  const flagged = rows.length - ready;
  const reportedRows = checked.rows.map((result, index) => ({
    ...result, rowNumber: index + 1, filename: (pathRows?.[index] ?? filenamePlans[index]!).filename,
    ...(pathRows && { zipPath: pathRows[index]!.zipPath }),
    ...(archivePaths && { pathSanitizations: archivePaths.rows[index]!.pathSanitizations }),
    sourceWarnings: rows[index]!.warnings,
    ...(schemaRules && { schemaDiagnostics: result.schemaDiagnostics ?? [] }),
  }));
  const report = {
    status: flagged ? 'flagged' : 'clean', ready, flagged, ...(xlsx && { sheet: sheet.name }),
    ...(lookupJoin && { lookupJoin, lookupIssues }),
    ...(missingFilenameColumns.length && { warnings: [{ code: 'missing-filename-columns', columns: missingFilenameColumns }] }),
    ...(archivePaths && archivePathReport(archivePaths)),
    ...(mode === 'preflight' || flagged > 0 || conditionalRules || schemaRules
      || lookupJoin && rows.some(({ warnings }) => warnings.length) ? { rows: reportedRows } : {}),
  };
  const exitCode = flagged ? 2 : 0;
  if (mode === 'preflight') {
    const { csv } = createAudit(reportedRows, undefined, { schemaEnabled: Boolean(schemaRules), lookupJoin });
    return { exitCode, report, artifacts: [
      { name: 'arabiform-preflight.csv', data: csv }, { name: 'arabiform-preflight.json', data: json(report) },
    ] };
  }
  if (!ready || command.strict && flagged) {
    return { exitCode: 2, report: { ...report, message: 'Correct the flagged rows and rerun preflight before exporting.' }, artifacts: [], diagnostic: true };
  }

  const imposition = command.imposition ?? (preset && 'imposition' in preset ? preset.imposition : '1-up');
  if (imposition !== '1-up') {
    const { inspectImpositionCompatibility } = await import('../pdf/imposition');
    const { twoUpUnavailableReason, fourUpUnavailableReason } = await inspectImpositionCompatibility(sources.template);
    const reason = imposition === '4-up' ? fourUpUnavailableReason : twoUpUnavailableReason;
    if (reason) return blockedBatch(mode, reason, imposition + ' requires a compatible single-page printable template. Choose --imposition 1-up.');
  }
  const fourUp = imposition === '4-up' && preset && 'fourUpOrder' in preset ? { fourUpOrder: preset.fourUpOrder, centerCutGuides: preset.centerCutGuides } : undefined;
  const colorMode = command.monochromePrint ? 'monochrome-print' : preset && 'colorMode' in preset ? preset.colorMode : undefined;
  const watermark = command.watermark === undefined ? (preset && 'watermark' in preset ? preset.watermark : undefined) : cliWatermark(command.watermark);
  const approvalSeal = selectedSeal ?? (preset && 'approvalSeal' in preset ? preset.approvalSeal ?? undefined : undefined);
  const qr = preset && 'qrStamp' in preset ? preset.qrStamp : undefined;
  const activeQr = qr?.placement === 'none' ? undefined : qr;
  let qrStamp: BatchQrPrintRequest | undefined;
  if (command.qr || activeQr?.custodyRecord) {
    qrStamp = { placement: activeQr?.placement ?? 'bottom-right', sizePt: activeQr?.sizePt ?? DEFAULT_QR_SIZE_PT, custodyRecord: true };
  } else if (activeQr) {
    if (physicalFilenameColumns(activeQr.pattern).some((column) => protectedColumns.has(column))) {
      return blockedBatch(mode, 'redaction-protected-qr', 'Choose a QR pattern outside the redacted fields or use --qr.');
    }
    const payloads: (string | null)[] = Array(rows.length).fill(null);
    for (const number of scope.selectedRowNumbers) {
      try {
        payloads[number - 1] = resolveQrPayload(activeQr.pattern, rows[number - 1]!.values, number, localDate);
      } catch (error) {
        return blockedBatch(mode, errorMessage(error), 'Check the preset QR payload on roster row ' + String(number) + '.');
      }
    }
    qrStamp = { placement: activeQr.placement, sizePt: activeQr.sizePt, payloads };
  }
  const filenames = filenamePlans.map(({ filename }) => filename);
  const coverSheet = command.cover || preset && 'includeCoverSheet' in preset && preset.includeCoverSheet ? {
    filenames, templateName: sources.templateName, locale: 'en' as const, exportedAt: localDate,
    coverLanguage: preset && 'coverLanguage' in preset ? preset.coverLanguage : 'auto' as const,
  } : undefined;
  try {
    let dispatch: BatchDispatchResult | undefined;
    let editable: BatchZipResult;
    if (command.dispatch) {
      dispatch = await run({ phase: 'dispatch', filenames, grouping, archivePaths, rows: cells, settings: command.dispatch, includePdfZip: true, colorMode,
        unsafeFilenameRows: unsafeDispatchFilenameRows(cells, selectedPattern, groupBy, archivePathSettings?.folderPattern),
        protectedColumns: [...protectedColumns] }, idle) as BatchDispatchResult;
      if (dispatch.status === 'blocked') {
        return { exitCode: 2, report: { status: 'blocked', issues: dispatch.issues }, artifacts: [], diagnostic: true };
      }
      editable = dispatch.pdfZip!;
    } else {
      editable = await run({ phase: 'zip', filenames, grouping, archivePaths, colorMode }, idle) as BatchZipResult;
    }
    const flattened = await run({ phase: 'zip', filenames, grouping, archivePaths, flattenZip: true, watermark, qrStamp, approvalSeal, colorMode }, idle) as BatchZipResult;
    const merged = await run({ phase: 'merged', coverSheet, imposition, watermark, qrStamp, approvalSeal, fourUp, colorMode }, idle) as BatchMergedResult;
    const manifest = createCustodyManifest(checked.custody, {
      entries: editable.entries, flattenedEntries: flattened.entries, mergedPdfSha256: merged.mergedPdfSha256,
      groupByColumn: grouping?.groupByColumn, qrRecords: merged.qrRecords, redactedFields: editable.redactedFields,
      monochromeProof: merged.monochromeProof, colorSpace: merged.colorSpace, contrastRatios: merged.contrastRatios,
      ...(archivePaths && { plannedArchivePaths: editable.plannedArchivePaths, pathSanitizations: editable.pathSanitizations }),
    }, scope);
    const artifacts: CliArtifact[] = [
      { name: 'arabiform-editable.zip', data: editable.bytes },
      { name: 'arabiform-flattened.zip', data: flattened.bytes },
      { name: MERGED_CUSTODY_FILENAME, data: merged.bytes },
      { name: 'custody-manifest.json', data: manifest },
    ];
    if (dispatch?.status === 'ready') artifacts.push(
      { name: DISPATCH_ZIP_FILENAME, data: dispatch.bytes },
      { name: DISPATCH_CSV_FILENAME, data: dispatch.ledgerCsv },
      { name: DISPATCH_JSON_FILENAME, data: dispatch.ledgerJson },
    );
    if (command.printCertificate) {
      const { PRINT_CERTIFICATE_FILENAME } = await import('../pdf/print-certificate');
      const { templateName, rosterName } = sources;
      const certificate = await run({ phase: 'certificate', merged, names: { templateName, rosterName, outputName: MERGED_CUSTODY_FILENAME,
        ...(lookupProof && sources.lookup && { lookupTableName: sources.lookup.name }) } }, idle) as Uint8Array;
      artifacts.push({ name: PRINT_CERTIFICATE_FILENAME, data: certificate });
    }
    return { exitCode, report, artifacts };
  } catch (error) {
    const code = errorMessage(error);
    if (error instanceof ApprovalSealError) return blockedBatch(mode, error.code,
      'Review the approval seal placement or labels and run fill again.', { pageNumber: error.pageNumber, fieldName: error.fieldName });
    if (!/^(?:watermark-[\w-]+|qr-stamp-[\w-]+|imposition-[\w-]+|unflattenable-widget|cover-sheet-[\w-]+|print-certificate-[\w-]+)$/.test(code)) throw error;
    return blockedBatch(mode, code, 'Review the reported PDF export restriction and adjust the template or selected print options.');
  }
}

export async function dispatchCli(job: CliJob): Promise<CliResult> {
  if (job.mode === 'saudi-eosb') {
    const { calculateSaudiEosb, createEosbSettlementHandoff, EOSB_SETTLEMENT_CSV_FILENAME, SaudiEosbError } =
      await import('../calculators/saudi-eosb');
    try {
      const result = calculateSaudiEosb(job.input);
      const artifacts = job.includeHandoff ? [{ name: EOSB_SETTLEMENT_CSV_FILENAME,
        data: createEosbSettlementHandoff({ ...job.input, reason: result.reason }, result).csv }] : [];
      return { exitCode: 0, report: { status: 'clean', ...result, amountHalala: String(result.amountHalala) }, artifacts };
    } catch (error) {
      if (!(error instanceof SaudiEosbError)) throw error;
      return { exitCode: 2, report: { status: 'blocked', code: error.code, message: error.message }, artifacts: [], diagnostic: true };
    }
  }
  if (job.mode === 'saudi-nitaqat') {
    const { calculateSaudiNitaqat, createNitaqatSummaryHandoff, SaudiNitaqatError, SAUDI_NITAQAT_DISCLAIMER }
      = await import('../calculators/saudi-nitaqat');
    try {
      const { saudiUnits, nonSaudiUnits, totalUnits, ...estimate } = calculateSaudiNitaqat(job.input);
      const report = { status: 'clean', ...estimate, saudiUnits: String(saudiUnits), nonSaudiUnits: String(nonSaudiUnits),
        totalUnits: String(totalUnits), disclaimer: SAUDI_NITAQAT_DISCLAIMER };
      const artifacts: CliArtifact[] = [];
      if (job.loadFonts) {
        const [{ generateNitaqatSummaryPdf }, fonts] = await Promise.all([import('../templates/saudi-nitaqat-summary'), job.loadFonts()]);
        const result = { ...estimate, saudiUnits, nonSaudiUnits, totalUnits };
        const { csv, csvFilename } = createNitaqatSummaryHandoff(job.input, result);
        const { pdfBytes, filename } = await generateNitaqatSummaryPdf(job.input, result, fonts);
        artifacts.push({ name: csvFilename, data: csv }, { name: filename, data: pdfBytes });
      }
      return { exitCode: 0, report, artifacts };
    } catch (error) {
      if (!(error instanceof SaudiNitaqatError)) throw error;
      return { exitCode: 2, report: { status: 'blocked', code: error.code, disclaimer: SAUDI_NITAQAT_DISCLAIMER }, artifacts: [], diagnostic: true };
    }
  }
  if (job.mode === 'hijri-date') {
    const { gregorianToHijri, hijriToGregorian, HijriDateError } = await import('../calculators/hijri-converter');
    try {
      const convert = job.calendar === 'gregorian' ? gregorianToHijri : hijriToGregorian;
      return { exitCode: 0, report: { status: 'clean', ...convert(job.date) }, artifacts: [] };
    } catch (error) {
      if (!(error instanceof HijriDateError)) throw error;
      return { exitCode: 2, report: { status: 'blocked', code: error.code, message: error.message }, artifacts: [], diagnostic: true };
    }
  }
  if (job.mode === 'tafqeet') {
    const { convertTafqeet, TafqeetError } = await import('../tafqeet/engine');
    try {
      const result = convertTafqeet(job.amount, job.currency, { framed: job.framed });
      return { exitCode: 0, report: { status: 'clean', ...result }, artifacts: [] };
    } catch (error) {
      if (!(error instanceof TafqeetError)) throw error;
      return { exitCode: 2, report: { status: 'blocked', code: error.code, message: error.message }, artifacts: [], diagnostic: true };
    }
  }
  if (job.mode === 'merge-ledgers') {
    const result = await consolidateCustodyLedgers(job.sources, job.options);
    const { status, batches, recordCount, issues, policy } = result;
    const report = { status, unsigned: true, notice: LEDGER_NOTICE, batches, recordCount, issues, policy };
    if (status === 'blocked') return { exitCode: 2, report, artifacts: [], diagnostic: true };
    const [{ buildLedgerArtifacts }, fonts] = await Promise.all([import('../custody/ledger-exports'), job.loadFonts()]);
    const artifacts = await buildLedgerArtifacts(result, fonts);
    return { exitCode: 0, report, artifacts: (['pdf', 'csv', 'xlsx', 'audit'] as const).map((kind) => ({
      name: LEDGER_FILENAMES[kind], data: artifacts[kind],
    })) };
  }
  if (job.mode === 'inspect-prepress') return runPrepress(job);
  if (job.mode === 'preflight' || job.mode === 'fill') return runBatch(job.command, job.sources);
  if (job.mode === 'packet') return runPacket(job.input, job.mappingsJson);
  if (job.mode === 'statement-pack') {
    const { createStatementPack, STATEMENT_ZIP_FILENAME, STATEMENT_MERGED_FILENAME, STATEMENT_MANIFEST_FILENAME } =
      await import('../statement/engine');
    const result = await createStatementPack(job.input);
    if (result.status === 'blocked') return { exitCode: 2, report: result, artifacts: [], diagnostic: true };
    return { exitCode: 0, report: { status: 'clean', documents: result.documents.length, pages: result.manifest.mergedPdf.pageCount },
      artifacts: [
        { name: STATEMENT_ZIP_FILENAME, data: result.zipBytes },
        { name: STATEMENT_MERGED_FILENAME, data: result.mergedPdfBytes },
        { name: STATEMENT_MANIFEST_FILENAME, data: result.manifestJson },
      ] };
  }
  if (job.mode === 'diff-template') return runTemplateDiff(job);
  if (job.mode === 'diff-batch') return runBatchDiff(job);
  if (job.mode === 'studio') {
    const starter = 'starterTemplate' in job
      ? await (await import('../templates/mena-starters')).generateMenaStarterTemplate(job.starterTemplate, job.fonts)
      : await generateStudioTemplate(job.template, {}, job.fonts);
    const { pdfBytes, csv, filename, csvFilename } = starter;
    return { exitCode: 0, report: { status: 'clean', template: 'starterTemplate' in job ? job.starterTemplate : job.template }, artifacts: [
      { name: filename, data: pdfBytes }, { name: csvFilename, data: csv },
    ] };
  }
  if (job.mode === 'extract') {
    const { rows, artifacts } = await extractBatch(job.inputs);
    const flagged = rows.filter(({ status }) => status !== 'extracted').length;
    return { exitCode: flagged ? 2 : 0, report: { status: flagged ? 'flagged' : 'clean', flagged, total: rows.length }, artifacts: [
      { name: 'arabiform-extracted.csv', data: artifacts.csv }, { name: 'arabiform-extracted.xlsx', data: artifacts.xlsx },
      { name: 'extraction-audit.json', data: artifacts.audit },
    ] };
  }
  // Parse through the same receipt reader and verifier as the offline UI.
  let receipt: Awaited<ReturnType<typeof parseCustodyManifest>>;
  try {
    receipt = await parseCustodyManifest(job.manifestJson);
  } catch (error) {
    if (errorMessage(error) !== 'custody-invalid-manifest') throw error;
    return { exitCode: 1, report: { status: 'usage-error', message: 'Invalid custody manifest.' }, artifacts: [], diagnostic: true };
  }
  const { source } = job;
  if ('qrPayload' in source) {
    const verdict = verifyCustodyQr(receipt, source.qrPayload);
    return { exitCode: verdict.status === 'VERIFIED_QR_RECORD' ? 0 : 2, report: { ...verdict }, artifacts: [] };
  }
  if (source.variant && !receipt.outputs.some(({ variant }) => variant)) {
    return { exitCode: 1, report: { status: 'usage-error', message: '--variant requires a custody manifest that records the PDF variant.' }, artifacts: [], diagnostic: true };
  }
  const nestedFolders = [...new Set(receipt.outputs.flatMap(({ variant, path }) =>
    (variant || receipt.plannedArchivePaths) && path?.includes('/') ? [path.slice(0, path.lastIndexOf('/'))] : []))]
    .sort((left, right) => right.length - left.length);
  const verdicts = await Promise.all(source.inputs.map(({ bytes, filename, parentFolder, logicalPath }) => {
    const parent = logicalPath ? filenameKey(logicalPath.slice(0, logicalPath.lastIndexOf('/'))) : parentFolder && filenameKey(parentFolder);
    const folder = parent && nestedFolders.find((name) => parent === filenameKey(name) || parent.endsWith('/' + filenameKey(name)));
    return verifyCustodyPdf(receipt, { bytes, variant: source.variant, filename: folder ? folder + '/' + filename : filename });
  }));
  const exitCode = verdicts.every(({ status }) => status === 'VERIFIED_EXACT_MATCH') ? 0 : 2;
  return { exitCode, report: { status: verdicts.length === 1 ? verdicts[0]!.status : exitCode ? 'flagged' : 'clean', verdicts }, artifacts: [] };
}
