import { useMemo, useRef, useState } from 'react';
import type { ArchivePathPlan, ArchivePathSettings } from '../core/archive/path-planner';
import type { BatchDraft } from '../core/draft/batch-draft';
import type { AlignOverride } from '../core/pdf/alignment';
import type { ApprovalSealSettings } from '../core/pdf/approval-seal-settings';
import type { Imposition } from '../core/pdf/exports';
import type { FourUpOptions } from '../core/pdf/imposition-settings';
import type { FieldTypography, FieldTypographyMap } from '../core/pdf/field-typography';
import type { ColorMode } from '../core/pdf/monochrome';
import { DEFAULT_QR_STAMP, DEFAULT_WATERMARK } from '../core/pdf/print-setting-defaults';
import type { CoverLanguage, QrStampSettings } from '../core/pdf/qr-settings';
import type { WatermarkSettings } from '../core/pdf/watermark-settings';
import type { FilenamePlan, RosterRow } from '../core/roster';
import type { HygieneOperation, HygienePreview } from '../core/roster/hygiene';
import type { VirtualColumnMapping } from '../core/roster/virtual-columns';
import type { ConditionalFieldRule } from '../core/rules/conditional-fields';
import type { MaskPolicy, reviewSourceColumns } from '../core/shaping/redaction';
import { hasTafqeetTarget } from '../core/tafqeet/fields';
import { hasHijriTarget } from '../core/calculators/hijri-fields';
import type { MenaStarterId } from '../core/templates/mena-starters';
import type { RosterSchemaRule } from '../core/validation/roster-schema';
import type { BatchRowResult, MergeCoverSheet } from '../core/worker/protocol';
import type { RowSelection } from '../core/worker/row-selection';
import type { BatchPublication } from './BatchSession';
import type { FillTemplate, FlatSource, MigratedTemplate } from './fill-template-source';
import type { FontMode, restorePresetSettings } from './presets';
import { errorCode, saveDownload } from './resources';
import type { CellCorrection, CellState, RosterSource } from './roster-source';
import type { LoadedLookup, LookupAttachment } from './lookup-source';
import type { planReviewOutput } from './RedactedReview';
import { deliveryDateId, eosbEstimateId, isMenaStarter, nitaqatEstimateId, type CalculatorStarterId, type MenaStarterLaunch } from './mena-routes';
import { DEFAULT_FILENAME, type SampleWorkflow } from './workbench-defaults';
import type { SamplePresentation } from './workflow-loader';

type PdfEngine = typeof import('../core/pdf');
export type TemplateInfo = Awaited<ReturnType<PdfEngine['inspectTemplate']>>;
export type RowResult = BatchRowResult & FilenamePlan;
export type SourceRow = RosterRow;
export type RowFilter = 'all' | 'ready' | 'flagged' | 'warnings';

const emptyRows: SourceRow[] = [];
const emptyFields: TemplateInfo['fields'] = [];
const emptyRules: ConditionalFieldRule[] = [];
const emptySchema: RosterSchemaRule[] = [];
const noop = () => undefined;
const idleRenderRecord = async () => undefined;
export type FillSample = SampleWorkflow | MenaStarterLaunch | 'conditional' | 'payroll' | 'lookup' | 'prepress';

const samplePatterns: Record<SampleWorkflow, string> = {
  workshop: DEFAULT_FILENAME,
  clinic: DEFAULT_FILENAME,
  hr: '{{Employee}}.pdf',
  badge: '{{Badge ID}}-{{Name}}.pdf',
};

const menaSamplePatterns: Record<MenaStarterId, string> = {
  'receipt-voucher': '{{VoucherNo}}.pdf',
  'tax-invoice': '{{InvoiceNo}}.pdf',
  quotation: '{{QuotationNo}}.pdf',
  'hr-certificate': '{{EmployeeID}}.pdf',
  'attendance-sheet': '{{EmployeeID}}.pdf',
  'leave-request': '{{EmployeeID}}.pdf',
  'eosb-settlement': '{{EmployeeID}}.pdf',
  'delivery-note': '{{DeliveryNo}}.pdf',
  'purchase-order': '{{OrderNo}}.pdf',
  'salary-payslip': '{{PaySlipNo}}.pdf',
};

type CustomFont = { status: 'loading' } | { status: 'invalid'; maxMiB?: number } | {
  status: 'ready'; family: string; bytes: Uint8Array;
};

type MappingSettings = {
  fromPreset: boolean;
  values: Record<string, string>;
  alignment?: Record<string, AlignOverride>;
  typography?: FieldTypographyMap;
  virtual?: Record<string, VirtualColumnMapping>;
};

type ReviewSettings = {
  policies: Record<string, MaskPolicy>;
  sourceColumns: typeof reviewSourceColumns;
  planOutput: typeof planReviewOutput;
};

type FieldSelection = { fieldName: string; widgetIndex?: number };
type ArchivePlanner = typeof import('../core/archive/path-planner');
export type ArchivePathProblem = 'loading' | 'unavailable' | 'invalid' | 'missing' | 'protected';

export function useWorkbench(locale: MergeCoverSheet['locale']) {
  const [template, setTemplate] = useState<FillTemplate>();
  const [flatSource, setFlatSource] = useState<FlatSource>();
  const [roster, setRoster] = useState<RosterSource>();
  const [lookup, setLookup] = useState<LookupAttachment>();
  const [sample, setSample] = useState<SamplePresentation & { workflow: FillSample }>();
  const [deferPrepressSamplePreview, setDeferPrepressSamplePreview] = useState(false);
  const [busy, setBusy] = useState({ pdf: false, roster: false });
  const [errors, setErrors] = useState<{ pdf?: string; roster?: string; calculatorSource?: CalculatorStarterId }>({});
  const request = useRef({ pdf: 0, roster: 0, lookup: 0, preset: 0, customFont: 0, draft: 0 });
  const [mappingSettings, setMappingSettings] = useState<MappingSettings>({
    fromPreset: false, values: {},
  });
  const [review, setReview] = useState<ReviewSettings>();
  const [conditionalRules, setConditionalRules] = useState(emptyRules);
  const [schemaRules, setSchemaRules] = useState(emptySchema);
  const [cellState, setCellState] = useState<CellState>({ edits: {}, hygiene: [], revision: 0 });
  const { edits: storedEdits, hygiene, undo, undoExpired, revision: cellRevision } = cellState;
  const [selected, setSelected] = useState(0);
  const [requestedPage, setRequestedPage] = useState<number>();
  const [fieldSelection, setFieldSelection] = useState<FieldSelection>();
  const [filter, setFilter] = useState<RowFilter>('all');
  const [rowSelection, setRowSelection] = useState<RowSelection>('all-ready');
  const [minFontSize, setMinFontSize] = useState(8);
  const [font, setFont] = useState<FontMode>('auto');
  const [customFont, setCustomFont] = useState<CustomFont>();
  const [pattern, setPattern] = useState(DEFAULT_FILENAME);
  const [flattenZip, setFlattenZip] = useState(false);
  const [colorMode, setColorMode] = useState<ColorMode>('color');
  const [groupByColumn, setGroupByColumn] = useState<string | null>(null);
  const [archivePathSettings, setArchivePathSettings] = useState<ArchivePathSettings>();
  const [archivePlanner, setArchivePlanner] = useState<ArchivePlanner | 'unavailable'>();
  const [includeCoverSheet, setIncludeCoverSheet] = useState(false);
  const [coverLanguage, setCoverLanguage] = useState<CoverLanguage>('auto');
  const [imposition, setImposition] = useState<Imposition>('1-up');
  const [fourUp, setFourUp] = useState<FourUpOptions>();
  const [includeCustody, setIncludeCustody] = useState(false);
  const [watermarkState, setWatermark] = useState({ value: DEFAULT_WATERMARK, valid: true });
  const [qrState, setQrStamp] = useState({ value: DEFAULT_QR_STAMP, valid: true });
  const [qrOpen, setQrOpen] = useState(false);
  const [sealState, setApprovalSeal] = useState<{ value: ApprovalSealSettings | null; valid: boolean }>({ value: null, valid: true });
  const [presetError, setPresetError] = useState(false);
  const [presetCodec, setPresetCodec] = useState<typeof import('./presets')>();
  const [publication, publishBatch] = useState<BatchPublication>();

  const primarySheet = lookup && roster?.lookupPrimary ? roster.lookupPrimary.sheet : roster?.sheet;
  const ordinaryPositions = lookup ? undefined : roster?.lookupPrimary?.ordinaryPositions;
  const edits = useMemo(() => ordinaryPositions ? roster!.views.projectEdits(storedEdits, ordinaryPositions) : storedEdits,
    [roster, storedEdits, ordinaryPositions]);
  const joined = useMemo(() => lookup?.status === 'loaded' ? lookup.source.evaluate(lookup, primarySheet, edits) : undefined,
    [lookup, primarySheet, edits]);
  const sheet = joined?.result.status === 'ready' ? joined.result.sheet : primarySheet;
  const lookupInput = joined?.input;
  const templateFields = template?.info.fields ?? emptyFields;
  const fields = useMemo(() => templateFields.filter((field) =>
    !field.readOnly && (field.kind === 'text' || field.kind === 'checkbox' || Boolean(field.choices?.length))),
  [templateFields]);
  const virtualMappings = useMemo(() => Object.fromEntries(fields.flatMap(({ kind, name }) => {
    const bindings = mappingSettings.virtual;
    return kind === 'text' && bindings && Object.hasOwn(bindings, name) ? [[name, bindings[name]!] as const] : [];
  })), [fields, mappingSettings.virtual]);
  const mapping = useMemo(() => roster?.views.fieldMapping(fields, sheet?.headers ?? [], mappingSettings.values, virtualMappings,
    mappingSettings.fromPreset, roster.remapMissing) ?? Object.fromEntries(fields.map(({ name }) => [name, ''])),
  [fields, sheet, roster, mappingSettings.values, mappingSettings.fromPreset, virtualMappings]);
  const alignOverrides = useMemo(() => Object.fromEntries(fields.flatMap(({ kind, name }) => {
    const alignment = mappingSettings.alignment;
    const value = alignment && Object.hasOwn(alignment, name) ? alignment[name] : undefined;
    return kind === 'text' && (mapping[name] || Object.hasOwn(virtualMappings, name)) && value && value !== 'auto' ? [[name, value]] : [];
  })), [fields, mapping, virtualMappings, mappingSettings.alignment]);
  const fieldTypography = useMemo(() => Object.fromEntries(fields.flatMap(({ kind, name }) => {
    const typography = mappingSettings.typography;
    return kind === 'text' && (mapping[name] || Object.hasOwn(virtualMappings, name)) && typography && Object.hasOwn(typography, name)
      ? [[name, typography[name]!]] : [];
  })), [fields, mapping, virtualMappings, mappingSettings.typography]);
  const maskPolicies = useMemo(() => {
    if (!review) return;
    const active = Object.entries(review.policies).filter(([name]) => mapping[name] || Object.hasOwn(virtualMappings, name));
    return active.length ? Object.fromEntries(active) : undefined;
  }, [review, mapping, virtualMappings]);
  const protectedColumns = useMemo(() => maskPolicies && review?.sourceColumns(maskPolicies,
    Object.entries(mapping), conditionalRules), [review, maskPolicies, mapping, conditionalRules]);
  const archiveProtectedColumns = archivePathSettings ? protectedColumns : undefined;
  const hasHijri = hasHijriTarget(fields);
  const rows = useMemo(() => sheet && roster ? roster.views.effectiveRows(sheet.rows, mapping, edits, conditionalRules, schemaRules,
    lookupInput?.primaryKeyColumn, hasHijri) : emptyRows, [sheet, roster, mapping, edits, conditionalRules, schemaRules, lookupInput, hasHijri]);
  const presetWarnings = useMemo(() => mappingSettings.fromPreset
    ? presetCodec?.presetMismatches(mappingSettings.values, pattern, template ? fields.map(({ name }) => name) : undefined,
      sheet?.headers, mappingSettings.virtual, template ? fields.filter(({ kind }) => kind === 'text').map(({ name }) => name) : undefined,
      mappingSettings.typography, conditionalRules, schemaRules)
    : undefined, [fields, mappingSettings, pattern, presetCodec, sheet, template, conditionalRules, schemaRules]);
  const { value: watermark, valid: validWatermark } = watermarkState;
  const { value: qrStamp, valid: validQrStamp } = qrState;
  const { value: approvalSeal, valid: validApprovalSeal } = sealState;
  const watermarkBlocked = !validWatermark;
  const qrSettingsBlocked = !validQrStamp;
  const sealSettingsBlocked = !validApprovalSeal;
  const validSeal = validApprovalSeal ? approvalSeal : null;

  const virtualTemplateBlocked = Boolean(roster && Object.values(virtualMappings).some(({ column, template }) =>
    template && !roster.virtual.validateVirtualTemplate(column, template)));
  const hasMapping = conditionalRules.length > 0 || Object.keys(virtualMappings).length > 0
    || fields.some(field => Boolean(mapping[field.name])) || hasTafqeetTarget(fields) || hasHijri;
  const fontBlocked = customFont?.status === 'loading' || customFont?.status === 'invalid';
  const batch = useMemo(() => template && roster && rows.length && (!lookup || lookupInput) && (hasMapping || schemaRules.length) && !fontBlocked && !virtualTemplateBlocked
    ? { template: template.bytes, templateName: template.name, roster: roster.bytes, rosterName: roster.name,
      sheetName: lookupInput || roster.explicitSheet ? roster.sheetName : undefined,
      ...(lookupInput && lookup?.status === 'loaded' && { lookup: lookupInput, lookupTableName: lookup.source.name }),
      rows, mapping, virtualMappings, localDate: roster.localDate, hasHijri,
      resolveVirtualMapping: roster.virtual.resolveVirtualMapping, alignOverrides, fieldTypography, maskPolicies, minFontSize, font,
      archiveProtectedColumns: archiveProtectedColumns && [...archiveProtectedColumns],
      customFont: customFont?.status === 'ready' ? customFont.bytes : undefined,
      conditional: conditionalRules.length ? { rules: conditionalRules, columns: sheet!.headers } : undefined,
      schema: schemaRules.length ? { rules: schemaRules, columns: sheet!.headers } : undefined }
    : null, [template, roster, lookup, lookupInput, rows, mapping, virtualMappings, alignOverrides, fieldTypography, maskPolicies, archiveProtectedColumns, minFontSize, font, customFont, hasMapping, hasHijri, fontBlocked, virtualTemplateBlocked, conditionalRules, schemaRules, sheet]);
  const reviewOutput = protectedColumns && review?.planOutput(protectedColumns, pattern, groupByColumn, qrStamp);
  const plannedPattern = reviewOutput?.pattern ?? pattern;
  const groupProtected = Boolean(reviewOutput?.groupProtected);
  const qrProtected = Boolean(reviewOutput?.qrProtected);
  const archive = useMemo<{ plan?: ArchivePathPlan; problem?: ArchivePathProblem }>(() => {
    if (!archivePathSettings) return {};
    if (!archivePlanner || archivePlanner === 'unavailable') return { problem: archivePlanner ?? 'loading' };
    try {
      const columns = archivePlanner.archiveFolderColumns(archivePathSettings.folderPattern);
      if (columns.some((column) => protectedColumns?.has(column))) return { problem: 'protected' };
      if (sheet && columns.some((column) => !sheet.headers.includes(column))) return { problem: 'missing' };
      return { plan: archivePlanner.planArchivePaths(rows, plannedPattern, archivePathSettings, roster && { localDate: roster.localDate }) };
    } catch {
      return { problem: 'invalid' };
    }
  }, [archivePathSettings, archivePlanner, protectedColumns, sheet, roster, rows, plannedPattern]);
  const { plan: archivePaths, problem: archivePathProblem } = archive;
  const archivePathBlocked = archivePathProblem !== undefined;
  const settingsSaveBlocked = watermarkBlocked || qrSettingsBlocked || sealSettingsBlocked || archivePathBlocked;
  const filenamePlans = useMemo(() => archivePaths?.rows ?? roster?.engine.planFilenames(rows, plannedPattern, { localDate: roster.localDate }) ?? [],
    [archivePaths, roster, rows, plannedPattern]);
  const grouping = useMemo(() => roster && !groupProtected && groupByColumn !== null && sheet?.headers.includes(groupByColumn)
    ? roster.views.planGroupedOutput(rows, groupByColumn, plannedPattern, { localDate: roster.localDate })
    : undefined, [roster, sheet, rows, plannedPattern, groupByColumn, groupProtected]);
  const groupingBlocked = groupByColumn !== null && !grouping;
  const templateName = template?.name;
  const activeCoverLanguage = includeCoverSheet ? coverLanguage : 'auto';
  const compatibility = template?.impositionCompatibility;
  const printLayout = (imposition === '2-up' && compatibility?.twoUpUnavailableReason)
    || (imposition === '4-up' && compatibility?.fourUpUnavailableReason) ? '1-up' : imposition;
  const output = useMemo(() => ({
    filenamePlans, flattenZip, colorMode, rowSelection, grouping, groupingBlocked, archivePaths, archivePathBlocked,
    cover: includeCoverSheet && templateName ? { locale, templateName, includeCustody, coverLanguage: activeCoverLanguage } : undefined,
    watermark: watermark.kind !== 'none' && validWatermark ? watermark : undefined,
    qrStamp: qrStamp.placement !== 'none' && validQrStamp && !qrProtected ? qrStamp : undefined,
    approvalSeal: validSeal ?? undefined,
    imposition: printLayout,
    fourUp: printLayout === '4-up' ? fourUp : undefined,
  }), [filenamePlans, flattenZip, colorMode, rowSelection, grouping, groupingBlocked, archivePaths, archivePathBlocked, includeCoverSheet, templateName, locale, includeCustody, watermark, validWatermark, qrStamp, validQrStamp, qrProtected, validSeal, activeCoverLanguage, printLayout, fourUp]);
  const sealPreviewBlocked = sealSettingsBlocked || Boolean(approvalSeal && qrSettingsBlocked);
  const batchSession = batch || publication ? { batch, selected, output, sealPreviewBlocked, publish: publishBatch } : undefined;
  const { invalidate = noop, clearExportError = noop, download, cancel = noop, exportLocked = noop } = publication?.job ?? {};
  const job = publication?.batch === batch ? publication?.job : undefined;
  const conditionalSaveBlocked = Boolean(conditionalRules.length && (!job?.results || job.results.some(({ diagnostics }) =>
    diagnostics.some(({ ruleIndex }) => ruleIndex !== undefined))));
  const printSettingsBlocked = settingsSaveBlocked || qrProtected || Boolean(job?.sealPrintBlocked);
  const results = useMemo(() => job?.results?.map((result, index): RowResult => ({
    ...result, ...(grouping?.rows[index] ?? filenamePlans[index]!),
  })), [job?.results, grouping, filenamePlans]);
  const ready = useMemo(() => job?.results?.filter(({ status }) => status === 'pass').length ?? 0, [job?.results]);
  const warningRows = useMemo(() => rows.filter((row) => row.warnings.length > 0).length, [rows]);
  const firstFlaggedPage = job?.results?.[selected]?.pageNumbers[0];
  const previewPage = requestedPage ?? firstFlaggedPage ?? 1;
  const draftRevision = request.current.draft;

  function focusMappingField(fieldName: string, page?: number) {
    setFieldSelection((current) => current?.fieldName === fieldName && current.widgetIndex === undefined ? current : { fieldName });
    if (page !== undefined) setRequestedPage(page);
  }

  function selectWidget(fieldName: string, widgetIndex: number) {
    setFieldSelection({ fieldName, widgetIndex });
  }

  function selectRow(index: number) {
    setSelected(index);
    setRequestedPage(results ? results[index]?.pageNumbers[0] ?? previewPage : undefined);
  }

  function retainPreviewPage() {
    if (requestedPage === undefined && firstFlaggedPage !== undefined) setRequestedPage(firstFlaggedPage);
  }

  function recheck() {
    request.current.draft++;
    retainPreviewPage();
    invalidate();
  }

  function resetRows(keepTemplateMapping = false) {
    request.current.draft++;
    setSelected(0);
    setRequestedPage(undefined);
    setFilter('all');
    setRowSelection('all-ready');
    if (!keepTemplateMapping) setMappingSettings((current) => current.fromPreset ? current : { fromPreset: false, values: {} });
    setCellState((current) => ({ edits: {}, hygiene: [], revision: current.revision + 1 }));
  }

  async function loadPdf(file: File, migration?: MigratedTemplate) {
    const id = ++request.current.pdf;
    const preset = migration?.preset;
    const presetId = preset ? ++request.current.preset : undefined;
    const customFontId = request.current.customFont;
    request.current.draft++;
    invalidate(true);
    setRowSelection('all-ready');
    setReview(undefined);
    setTemplate(undefined);
    setFlatSource(undefined);
    setRequestedPage(undefined);
    setFieldSelection(undefined);
    setSample(undefined);
    if (preset) setPresetError(false);
    setMappingSettings((current) => current.fromPreset ? current : { fromPreset: false, values: {} });
    setErrors((current) => ({ ...current, pdf: undefined }));
    setBusy((current) => ({ ...current, pdf: true }));
    try {
      const [result, codec] = await Promise.all([
        import('./fill-template-source').then(({ inspectFillSource }) => inspectFillSource(file)),
        preset && import('./presets'),
      ]);
      if (request.current.pdf !== id) return;
      if (result.template) {
        if (preset && codec && presetId === request.current.preset) {
          setPresetCodec(codec);
          if (customFontId === request.current.customFont) {
            request.current.customFont++;
            setCustomFont(undefined);
          }
          restoreSettings(codec.restorePresetSettings(preset));
        }
        setTemplate(migration?.synthetic ? { ...result.template, synthetic: true } : result.template);
      }
      else {
        setErrors((current) => ({ ...current, pdf: result.code }));
        setFlatSource(result.flatSource);
      }
    } catch (error) {
      if (request.current.pdf === id) setErrors((current) => ({ ...current, pdf: errorCode(error, 'loadError') }));
    } finally {
      if (request.current.pdf === id) setBusy((current) => ({ ...current, pdf: false }));
    }
  }

  async function loadRoster(file: File) {
    const id = ++request.current.roster;
    const openedAt = new Date();
    invalidate(true);
    setRoster(undefined);
    resetPrimaryKey();
    setSample(undefined);
    resetRows(!roster);
    setErrors((current) => ({ ...current, roster: undefined, calculatorSource: undefined }));
    setBusy((current) => ({ ...current, roster: true }));
    try {
      const { loadRosterSource } = await import('./roster-source');
      const source = await loadRosterSource(file, openedAt);
      if (request.current.roster === id) setRoster(source);
    } catch (error) {
      if (request.current.roster === id) setErrors((current) => ({ ...current, roster: errorCode(error, 'loadError') }));
    } finally {
      if (request.current.roster === id) setBusy((current) => ({ ...current, roster: false }));
    }
  }

  async function loadSample(workflow?: FillSample) {
    if (workflow === 'prepress' && (template || roster || flatSource || busy.pdf || busy.roster || request.current.draft !== draftRevision)) return;
    if (workflow === 'prepress') setDeferPrepressSamplePreview(true);
    const selectedSample = workflow ?? 'workshop';
    const pdfId = ++request.current.pdf;
    const rosterId = ++request.current.roster;
    const lookupId = ++request.current.lookup;
    const openedAt = new Date();
    const presetId = ++request.current.preset;
    invalidate(true);
    resetRows();
    setReview(undefined);
    setConditionalRules(emptyRules);
    setSchemaRules(emptySchema);
    setMappingSettings({ fromPreset: false, values: selectedSample === 'hr' ? { Clinic: 'Clinic', Contact: 'Contact' } : {} });
    if (workflow !== undefined) {
      request.current.customFont++;
      setCustomFont(undefined);
      setMinFontSize(8);
      setFont('auto');
      if (workflow !== 'payroll' && workflow !== 'lookup') {
        const key = workflow === 'conditional' ? 'clinic' : workflow;
        if (key === 'prepress') setPattern(DEFAULT_FILENAME);
        else if (key === eosbEstimateId) setPattern('eosb-settlement.pdf');
        else if (key === deliveryDateId) setPattern('delivery-note.pdf');
        else if (key === nitaqatEstimateId) setPattern(key + '.pdf');
        else if (isMenaStarter(key)) setPattern(menaSamplePatterns[key]);
        else setPattern(samplePatterns[key]);
      }
      setFlattenZip(false);
      setColorMode('color');
      setGroupByColumn(null);
      setArchivePathSettings(undefined);
      setIncludeCoverSheet(false);
      setCoverLanguage('auto');
      setImposition('1-up');
      setFourUp(undefined);
      setIncludeCustody(false);
      setWatermark({ value: DEFAULT_WATERMARK, valid: true });
      setQrStamp({ value: DEFAULT_QR_STAMP, valid: true });
      setQrOpen(false);
      setApprovalSeal({ value: null, valid: true });
    }
    setPresetError(false);
    setTemplate(undefined);
    setFlatSource(undefined);
    setFieldSelection(undefined);
    setRoster(undefined);
    setLookup(undefined);
    setSample(undefined);
    setErrors({});
    setBusy({ pdf: true, roster: true });
    try {
      const { loadSampleWorkflow } = await import('./workflow-loader');
      const { template, roster, notice, prefilled, rules, restoredSettings, lookup: sampleLookup } = await loadSampleWorkflow(selectedSample, openedAt, locale);
      if (request.current.pdf === pdfId) setTemplate(template);
      if (request.current.roster === rosterId) setRoster(roster);
      if (request.current.pdf === pdfId && request.current.roster === rosterId) {
        if (request.current.lookup === lookupId) setLookup(sampleLookup);
        if (prefilled) setSample({ workflow: selectedSample, notice, prefilled });
        else if (notice) setSample({ workflow: selectedSample, notice });
        if (request.current.preset === presetId) {
          if (rules) setConditionalRules(rules);
          if (restoredSettings) restoreSettings(restoredSettings);
        }
      }
    } catch (error) {
      const code = errorCode(error, 'loadError');
      if (code === 'calculator-handoff-unavailable') {
        const calculatorSource = selectedSample === eosbEstimateId || selectedSample === deliveryDateId || selectedSample === nitaqatEstimateId
          ? selectedSample : undefined;
        if (request.current.roster === rosterId) setErrors(current => ({ ...current, roster: code, calculatorSource }));
      } else if (request.current.pdf === pdfId) setErrors(current => ({ ...current, pdf: code }));
    } finally {
      setBusy((current) => ({
        pdf: request.current.pdf === pdfId ? false : current.pdf,
        roster: request.current.roster === rosterId ? false : current.roster,
      }));
    }
  }

  function changeSheet(name: string) {
    if (!roster?.workbook || name === roster.sheetName || !roster.workbook.sheetNames.includes(name)) return;
    invalidate(true);
    request.current.preset++;
    resetRows(true);
    resetPrimaryKey();
    setFieldSelection(undefined);
    setRoster({ ...roster, ...roster.workbook.select(name), explicitSheet: true, remapMissing: true });
  }

  function resetPrimaryKey() {
    setLookup((current) => current?.status === 'loaded'
      ? { ...current, primaryKeyColumn: '', unmatchedPolicy: 'block-unmatched' } : current);
  }

  function changeLookup(next: LookupAttachment | undefined) {
    request.current.draft++;
    invalidate(true);
    if (roster?.lookupPrimary && Boolean(lookup) !== Boolean(next)) {
      const projected = roster.views.projectSelection(roster.lookupPrimary.ordinaryPositions, Boolean(next), selected, rowSelection);
      setSelected(projected.selected);
      setRowSelection(projected.rowSelection);
    }
    setLookup(next);
  }

  function beginLookup(name: string) {
    const id = ++request.current.lookup;
    changeLookup({ status: 'loading', name });
    return (loaded: LookupAttachment) => { if (id === request.current.lookup) setLookup(loaded); };
  }

  function changeMapping(field: string, column: string) {
    recheck();
    setMappingSettings((current) => {
      const virtual = { ...current.virtual };
      delete virtual[field];
      return { ...current, virtual, values: { ...current.values, [field]: column } };
    });
  }

  function changeConditionalRules(rules: ConditionalFieldRule[]) {
    if (exportLocked()) return;
    recheck();
    setConditionalRules(rules);
  }

  function changeSchemaRules(rules: RosterSchemaRule[]) {
    if (exportLocked()) return;
    request.current.preset++;
    recheck();
    setSchemaRules(rules);
  }

  function changeVirtualMapping(field: string, binding: VirtualColumnMapping) {
    recheck();
    setMappingSettings((current) => ({
      ...current, values: { ...current.values, [field]: '' }, virtual: { ...current.virtual, [field]: binding },
    }));
  }

  function resetMapping() {
    recheck();
    setMappingSettings({ fromPreset: false, values: {} });
  }

  function changeAlignment(field: string, value: AlignOverride) {
    recheck();
    setMappingSettings((current) => ({ ...current, alignment: { ...current.alignment, [field]: value } }));
  }

  function changeFieldTypography(field: string, { numeralPolicy, lineHeightScale, paddingPt }: FieldTypography) {
    if (exportLocked()) return;
    recheck();
    setMappingSettings((current) => {
      if (numeralPolicy || lineHeightScale || paddingPt) return { ...current, typography: { ...current.typography, [field]: {
        ...(numeralPolicy && { numeralPolicy }), ...(lineHeightScale && { lineHeightScale }), ...(paddingPt && { paddingPt }),
      } } };
      const typography = { ...current.typography };
      delete typography[field];
      return { ...current, typography };
    });
  }

  function changeMaskPolicy(field: string, policy: MaskPolicy, sourceColumns: typeof reviewSourceColumns, planOutput: typeof planReviewOutput) {
    if (exportLocked()) return;
    recheck();
    setReview((current) => {
      const policies = { ...current?.policies };
      if (policy === 'none') delete policies[field];
      else policies[field] = policy;
      return Object.keys(policies).length ? { policies, sourceColumns, planOutput } : undefined;
    });
  }

  function editCell(row: number, column: string, value: string) {
    if (!roster?.sheet?.headers.includes(column)) return;
    recheck();
    setCellState((current) => roster.views.editCell(current, ordinaryPositions?.[row] ?? row, column, value));
  }

  function applyPrepressChanges(changes: readonly CellCorrection[]) {
    if (!roster || !changes.length || request.current.draft !== draftRevision || exportLocked()) return false;
    recheck();
    setCellState((current) => current === cellState ? roster.views.editCells(current, changes, ordinaryPositions) : current);
    return true;
  }

  function restoreRowEdit(row: number, original: Record<string, string> | undefined) {
    if (!roster || edits[row] === original) return;
    recheck();
    setCellState((current) => roster.views.restoreRowEdit(current, ordinaryPositions?.[row] ?? row, original));
  }

  function applyHygiene(operation: HygieneOperation, preview: HygienePreview) {
    if (!roster || !preview.affectedCells || exportLocked()) return;
    recheck();
    setCellState((current) => roster.views.applyHygiene(current, operation, preview, ordinaryPositions));
  }

  function undoHygiene() {
    if (!undo || exportLocked()) return;
    recheck();
    setCellState({ ...undo, revision: cellRevision + 1 });
  }

  function changeSize(size: number) {
    recheck();
    setMinFontSize(size);
  }

  function changeFont(value: FontMode) {
    recheck();
    setFont(value);
  }

  async function loadCustomFont(file: File) {
    const id = ++request.current.customFont;
    recheck();
    setCustomFont({ status: 'loading' });
    try {
      if (!/\.(?:ttf|otf)$/i.test(file.name)) throw new Error('invalid-custom-font');
      const { inspectCustomFont, MAX_CUSTOM_FONT_BYTES } = await import('../core/pdf');
      if (id !== request.current.customFont) return;
      if (file.size > MAX_CUSTOM_FONT_BYTES) {
        setCustomFont({ status: 'invalid', maxMiB: MAX_CUSTOM_FONT_BYTES / 1024 ** 2 });
        return;
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (id !== request.current.customFont) return;
      const { family } = inspectCustomFont(bytes);
      setCustomFont({ status: 'ready', family, bytes });
    } catch {
      if (id === request.current.customFont) setCustomFont({ status: 'invalid' });
    }
  }

  function clearCustomFont() {
    request.current.customFont++;
    recheck();
    setCustomFont(undefined);
  }

  function changeOutput<Args extends unknown[]>(apply: (...values: Args) => void, updateDraft = true) {
    return (...values: Args) => {
      if (exportLocked()) return false;
      clearExportError();
      if (updateDraft) request.current.draft++;
      apply(...values);
      return true;
    };
  }

  function applyArchivePathSettings(settings: ArchivePathSettings | undefined) {
    setArchivePathSettings(settings);
    if (settings && (!archivePlanner || archivePlanner === 'unavailable')) {
      setArchivePlanner(undefined);
      void import('../core/archive/path-planner').then(setArchivePlanner, () => setArchivePlanner('unavailable'));
    }
  }

  async function importPreset(file: File) {
    if (exportLocked()) return;
    request.current.draft++;
    const id = ++request.current.preset;
    const customFontId = request.current.customFont;
    setPresetError(false);
    try {
      const [codec, text] = await Promise.all([import('./presets'), file.text()]);
      if (id !== request.current.preset || exportLocked()) return;
      const preset = codec.parseMappingPreset(text);
      setPresetCodec(codec);
      if (customFontId === request.current.customFont) clearCustomFont();
      else recheck();
      restoreSettings(codec.restorePresetSettings(preset));
    } catch {
      if (id === request.current.preset) setPresetError(true);
    }
  }

  function restoreSettings(settings: ReturnType<typeof restorePresetSettings>) {
    setRoster((current) => current?.remapMissing ? { ...current, remapMissing: false } : current);
    setMappingSettings(settings.mappingSettings);
    setConditionalRules(settings.conditionalRules ?? emptyRules);
    setSchemaRules(settings.schemaRules ?? emptySchema);
    setPattern(settings.pattern);
    setMinFontSize(settings.minFontSize);
    setFont(settings.font);
    setFlattenZip(settings.flattenZip);
    setColorMode(settings.colorMode);
    setGroupByColumn(settings.group);
    applyArchivePathSettings(settings.archivePathSettings);
    setIncludeCoverSheet(settings.includeCover);
    setIncludeCustody(false);
    setWatermark({ value: settings.watermark, valid: true });
    setQrStamp({ value: settings.qrStamp, valid: true });
    setQrOpen(settings.qrStamp.placement !== 'none');
    setApprovalSeal({ value: settings.approvalSeal, valid: true });
    setCoverLanguage(settings.coverLanguage);
    setImposition(settings.imposition);
    setFourUp(settings.fourUp);
  }

  function presetInputs() {
    const included = Object.fromEntries(fields.flatMap(({ name, kind }) =>
      !Object.hasOwn(virtualMappings, name) && (kind === 'text' || kind === 'checkbox' || mapping[name]) ? [[name, mapping[name]!]] : []));
    return [included, pattern, minFontSize, font, flattenZip, includeCoverSheet, alignOverrides, watermark, virtualMappings, qrStamp, coverLanguage, imposition, groupByColumn, fieldTypography, validSeal ?? null, conditionalRules, fourUp, schemaRules, colorMode, archivePathSettings] as const;
  }

  async function exportPreset() {
    if (settingsSaveBlocked || virtualTemplateBlocked || conditionalSaveBlocked) return;
    const id = request.current.draft;
    const inputs = presetInputs();
    const { makeMappingPreset } = await import('./presets');
    if (id !== request.current.draft) return;
    const preset = makeMappingPreset(...inputs);
    saveDownload(JSON.stringify(preset, null, 2), 'arabiform-mapping-preset.json', 'application/json');
  }

  function beginDraft(loading: boolean) {
    if (loading) request.current.preset++;
    const id = ++request.current.draft;
    return () => id === request.current.draft && !exportLocked();
  }

  function restoreDraft(draft: BatchDraft, codec: typeof import('./presets')) {
    if (draft.customFontSha256 === null) clearCustomFont();
    else recheck();
    setPresetError(false);
    setPresetCodec(codec);
    restoreSettings(codec.restorePresetSettings(draft.settings));
    const draftEdits = ordinaryPositions ? roster!.views.projectEdits(draft.edits, ordinaryPositions, true) : draft.edits;
    setCellState((current) => ({ edits: draftEdits, hygiene: draft.hygiene, revision: current.revision + 1 }));
  }

  return {
    template, flatSource, roster, sample, busy, errors, sheet, rows, templateFields, fields, mapping, alignOverrides, changeAlignment,
    deferPrepressSamplePreview: deferPrepressSamplePreview && sample?.workflow === 'prepress',
    showPrepressSamplePreview: () => setDeferPrepressSamplePreview(false),
    primarySheet, lookup, lookupResult: joined?.result, beginLookup,
    changeLookupSettings: (settings: Partial<Omit<LoadedLookup, 'status'>>) => {
      if (lookup?.status === 'loaded') changeLookup({ ...lookup, ...settings });
    },
    removeLookup: () => { request.current.lookup++; changeLookup(undefined); },
    fieldTypography, changeFieldTypography, maskPolicies, changeMaskPolicy, protectedColumns,
    reviewFilenameFallback: plannedPattern !== pattern, groupProtected, qrProtected,
    approvalSeal, changeApprovalSeal: changeOutput((value: ApprovalSealSettings | null, valid: boolean) => setApprovalSeal({ value, valid })),
    sealSettingsBlocked, settingsSaveBlocked,
    conditionalRules, changeConditionalRules, conditionalSaveBlocked, schemaRules, changeSchemaRules,
    virtualMappings, virtualTemplateBlocked, changeVirtualMapping, fieldSelection, focusMappingField, selectWidget,
    sourceRevision: `${request.current.roster}:${roster?.sheetName ?? ''}`,
    cellRevision, edits, hygiene, canUndoHygiene: Boolean(undo), undoExpired, applyHygiene, undoHygiene, applyPrepressChanges,
    presetInputs, beginDraft, restoreDraft,
    hasMapping, selected, selectRow, previewPage, setPreviewPage: setRequestedPage, filter, setFilter,
    rowSelection, changeRowSelection: changeOutput(setRowSelection, false),
    minFontSize, font, customFont, fontBlocked, pattern, filenamePlans: grouping?.rows ?? filenamePlans,
    colorMode, changeColorMode: changeOutput(setColorMode),
    flattenZip, changeFlattenZip: changeOutput(setFlattenZip), includeCoverSheet, changeIncludeCoverSheet: changeOutput((enabled: boolean) => {
      setIncludeCoverSheet(enabled);
      if (!enabled) setIncludeCustody(false);
    }),
    groupByColumn, grouping, groupingBlocked, changeGrouping: changeOutput((column: string | null) => {
      if (!archivePathSettings) setGroupByColumn(column);
    }),
    archivePathSettings, archivePathProblem, archivePathBlocked,
    changeArchivePathSettings: changeOutput((settings: ArchivePathSettings | undefined) => {
      if (groupByColumn === null) applyArchivePathSettings(settings);
    }),
    output,
    includeCustody, changeIncludeCustody: changeOutput(setIncludeCustody, false), coverLanguage, changeCoverLanguage: changeOutput(setCoverLanguage),
    printLayout, changeImposition: changeOutput(setImposition),
    fourUp, changeFourUp: changeOutput(setFourUp),
    watermark, watermarkBlocked, changeWatermark: changeOutput((value: WatermarkSettings, valid: boolean) => setWatermark({ value, valid })),
    qrStamp, qrOpen, setQrOpen, qrSettingsBlocked, printSettingsBlocked,
    changeQrStamp: changeOutput((value: QrStampSettings, valid: boolean) => setQrStamp({ value, valid })),
    ...job, batchSession, results, ready, flagged: results ? results.length - ready : 0, warningRows,
    exportScope: (hasMapping && job?.exportScope) || { exportScope: rowSelection === 'all-ready' ? 'all-ready' as const : 'selected-subset' as const, selectedRowNumbers: [] },
    exportCount: hasMapping ? job?.exportCount ?? 0 : 0,
    exporting: job?.exporting ?? false,
    previewError: job?.previewError ?? sealPreviewBlocked,
    sealPreviewBlocked,
    renderRecord: job?.renderRecord ?? idleRenderRecord,
    loadPdf, loadRoster, loadSample, changeSheet, changeMapping, resetMapping, editCell,
    rowEdit: edits[selected], restoreRowEdit,
    changeSize, changeFont, loadCustomFont, clearCustomFont, changePattern: changeOutput(setPattern),
    presetError, presetWarnings, exportPreset, importPreset,
    cancel: () => { retainPreviewPage(); cancel(); },
    download: (kind: Parameters<NonNullable<typeof download>>[0]) => {
      if (archivePathBlocked || (!hasMapping && kind !== 'csv' && kind !== 'json')) return;
      const print = kind === 'merged' || kind === 'split' || kind === 'certificate' || (kind === 'zip' && flattenZip);
      if (print && printSettingsBlocked) return;
      return download?.(kind);
    },
  };
}
