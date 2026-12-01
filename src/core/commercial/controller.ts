import { PDFDict, PDFDocument, PDFName, PDFOperator, PDFOperatorNames as Op, StandardFonts, rgb } from 'pdf-lib';
import { prepareHijriBatch } from '../calculators/hijri-batch-values';
import { GREGORIAN_DATE_COLUMN, isHijriTarget } from '../calculators/hijri-fields';
import { calculateSaudiEosb, createEosbSettlementHandoff } from '../calculators/saudi-eosb';
import { authorFlatPdf, inspectFlatPdf, type FieldDraftSpec } from '../designer/author';
import { inspectTemplate, preflightRow, prepareTemplatePreflight, type FieldDiagnostic, type PreflightOptions,
  type RowPreflightResult } from '../pdf';
import { appendPositionedText } from '../pdf/appearances';
import { copyBundledFont } from '../pdf/bundled-fonts';
import { matchChoice } from '../pdf/choice-match';
import { appendFlattenedForm, createMergedPdf, createZip } from '../pdf/exports';
import { createShaper, type FontBytes } from '../pdf/shaping';
import { key, loadPdf, number, PdfIntakeError, rotationOf, type FieldMetadata } from '../pdf/template';
import { isSafePathStem, makeFilenames } from '../roster/filenames';
import { prepareSalaryPayslip, type SaudiPayslipOptions } from '../saudi-payroll/gosi-wps';
import { renderStarterTemplate } from '../studio/templates';
import { defaultStampModeForTemplate, embedStamp, stampLabelForTemplate, visibleStampMode,
  type StampAnchor, type StampInput, type StampWarning } from '../stamp/embed-stamp';
import { prepareTafqeetBatch } from '../tafqeet/batch-values';
import { formatTafqeetAmount, parseTafqeetAmount, TafqeetError } from '../tafqeet/engine';
import { isTafqeetTarget, type TafqeetSourceRow } from '../tafqeet/fields';
import { generateMenaStarterTemplate, MENA_STARTER_IDS, type MenaStarterId } from '../templates/mena-starters';
import { estimatedSaudiPayslip } from '../templates/mena-procurement-payroll';
import { CommercialError } from './decimal';
import { buildBlankCustomPdf, buildCommercialPdf, type BlankCustomPdfInput, type CommercialFontOptions, type PdfDownload } from './render';
import { COMMERCIAL_TEMPLATE_IDS, COMMERCIAL_TEMPLATES, type CommercialPdfInput, type CommercialTemplateId } from './templates';

export const P2_MENA_TEMPLATE_IDS = ['eosb-settlement', 'salary-payslip', 'receipt-voucher', 'quotation'] as const;
export type P2MenaTemplateId = typeof P2_MENA_TEMPLATE_IDS[number];

const menaDefinitions = {
  'eosb-settlement': { title: 'مخالصة نهاية خدمة', titleEn: 'Final Settlement Voucher', requiredFields: ['EmployeeName', 'MonthlyWage'] },
  'salary-payslip': { title: 'كشف راتب', titleEn: 'Salary Payslip', requiredFields: ['EmployeeName', 'Basic'] },
  'receipt-voucher': { title: 'سند قبض', titleEn: 'Receipt Voucher', requiredFields: ['PartyName', 'Amount'] },
  quotation: { title: 'عرض سعر', titleEn: 'Quotation', requiredFields: ['Description', 'Amount'] },
} as const satisfies Record<P2MenaTemplateId, { title: string; titleEn: string; requiredFields: readonly string[] }>;

export const P2_TEMPLATES = [
  ...P2_MENA_TEMPLATE_IDS.map((id) => ({ id, language: 'ar' as const, ...menaDefinitions[id] })),
  ...COMMERCIAL_TEMPLATE_IDS.map((id) => COMMERCIAL_TEMPLATES[id]),
] as const;

export type P2ControllerOptions = CommercialFontOptions;

export interface PdfStampAnchor extends Pick<StampAnchor, 'x' | 'y'> { pageIndex: number }

export interface MenaPdfInput {
  /** Keys are the AcroForm names from the existing MENA templates. */
  values: Readonly<Record<string, string>>;
  stamp?: StampInput;
  stampAnchor?: PdfStampAnchor;
  /** When present, all dates and amounts are calculated by the existing Saudi calculator. */
  settlementReason?: 'termination' | 'resignation';
  /** Optional SAR deductions subtracted from the gross EOSB award (must not exceed gross). */
  eosbDeductions?: string;
  /** For the built-in SAR payslip only. WPS inputs are discarded after local validation. */
  saudiPayroll?: SaudiPayslipOptions;
}

export interface CustomPdfInput {
  bytes: Uint8Array | ArrayBuffer;
  fields?: readonly FieldDraftSpec[];
  values: Readonly<Record<string, string>>;
  filename?: string;
  preflight?: Omit<PreflightOptions, 'fonts'>;
  flatten?: boolean;
  stamp?: StampInput;
  stampAnchor?: PdfStampAnchor;
}

export type P2PdfRequest =
  { kind: 'commercial'; templateId: CommercialTemplateId; input: CommercialPdfInput } |
  { kind: 'mena'; templateId: MenaStarterId; input: MenaPdfInput } |
  { kind: 'custom'; input: CustomPdfInput } |
  { kind: 'blank'; input: BlankCustomPdfInput };

export interface P2ZipDownload {
  bytes: Uint8Array;
  filename: string;
  mimeType: 'application/zip';
  entries: readonly { filename: string; warnings: readonly StampWarning[] }[];
}

export class P2FillError extends CommercialError {
  constructor(readonly diagnostics: readonly FieldDiagnostic[]) {
    super('fill-flagged', diagnostics[0]?.field);
    this.name = 'P2FillError';
  }
}

type MenaBilingualDefinition = typeof menaDefinitions[P2MenaTemplateId];

async function requireFonts(options: P2ControllerOptions): Promise<FontBytes> {
  const fonts = options.fonts ?? await options.loadFonts?.();
  if (!fonts) throw new CommercialError('invalid-request', 'fonts');
  return fonts;
}

function requirePdf(result: RowPreflightResult): Uint8Array {
  if (result.status === 'flagged' || !result.pdfBytes) throw new P2FillError(result.diagnostics);
  return result.pdfBytes;
}

function validateFieldValues(values: Readonly<Record<string, string>>, names: ReadonlySet<string>): Record<string, string> {
  if (!values || typeof values !== 'object' || Array.isArray(values)) throw new CommercialError('invalid-request', 'values');
  return Object.fromEntries(Object.entries(values).map(([field, value]) => {
    if (!names.has(field)) throw new CommercialError('unsupported-field', field);
    if (typeof value !== 'string') throw new CommercialError('invalid-text', field);
    return [field, value];
  }));
}

export async function inspectCustomTemplate(bytes: Uint8Array | ArrayBuffer) {
  try {
    const metadata = await inspectTemplate(bytes);
    return { kind: 'editable' as const, metadata };
  } catch (error) {
    if (!(error instanceof PdfIntakeError) || error.code !== 'flat-scanned-no-fields') throw error;
    return { kind: 'flat' as const, metadata: await inspectFlatPdf(bytes) };
  }
}

async function applyStamp(bytes: Uint8Array, stamp: StampInput, anchor: PdfStampAnchor | undefined, fonts: FontBytes,
  fields: readonly FieldMetadata[], menaId?: MenaStarterId): Promise<Pick<PdfDownload, 'bytes' | 'warnings'>> {
  const mode = visibleStampMode(stamp);
  if (mode === 'hidden') return { bytes, warnings: [] };
  // PDF bytes come from the guarded intake or from our own renderers.
  const doc = await loadPdf(bytes);
  if (!anchor && !menaId) throw new CommercialError('required-field', 'stampAnchor');
  const page = anchor ? doc.getPages()[anchor.pageIndex] : doc.addPage([595.28, 841.89]);
  if (!page || anchor && rotationOf(page.getRotation().angle) !== 0) throw new CommercialError('invalid-request', 'stampAnchor');
  const position = anchor ?? { x: 417, y: 679 };
  const avoidBounds = anchor ? fields.flatMap(({ widgets }) => widgets.filter(({ pageIndex }) => pageIndex === anchor.pageIndex)) : [];
  const label = stampLabelForTemplate(menaId ?? 'en-custom');
  let drawLabel: StampAnchor['drawLabel'];
  if (mode === 'blank-slot') {
    if (menaId) {
      const line = createShaper(fonts, 'auto').line(label, 'rtl');
      if (!line?.painted) throw new CommercialError('missing-glyph', 'stampLabel');
      const ref = await copyBundledFont(doc, fonts, 'arabic', 'NotoNaskhArabic-Regular');
      const font = { name: 'ArabiFormCommercialStampArabic', ref };
      page.node.setFontDictionary(key(font.name), ref);
      const size = 10;
      drawLabel = (text, x, y) => {
        const operators = [PDFOperator.of(Op.PushGraphicsState), PDFOperator.of(Op.NonStrokingColorRgb, [0.36, 0.40, 0.46].map(number))];
        const { minX, minY, maxX, maxY } = line.bounds;
        appendPositionedText(operators, text, [{ line, origin: x - (minX + maxX) * size / 2,
          baseline: y - (minY + maxY) * size / 2 }], size, () => font);
        page.pushOperators(...operators, PDFOperator.of(Op.PopGraphicsState));
      };
    } else {
      const font = doc.embedStandardFont(StandardFonts.Helvetica);
      drawLabel = (text, x, y) => page.drawText(text, {
        x: x - font.widthOfTextAtSize(text, 8) / 2, y: y - 2, font, size: 8, color: rgb(0.36, 0.40, 0.46),
      });
    }
  }
  const result = await embedStamp(doc, page, stamp, { ...position, label, drawLabel, avoidBounds });
  const warnings = result.mode === 'image' && result.warning ? [result.warning] : [];
  return { bytes: await doc.save({ updateFieldAppearances: false }), warnings };
}

export async function buildMenaPdf(templateId: MenaStarterId, input: MenaPdfInput, options: P2ControllerOptions): Promise<PdfDownload> {
  if (!MENA_STARTER_IDS.includes(templateId)) throw new CommercialError('invalid-template');
  if (templateId !== 'salary-payslip' && input.saudiPayroll !== undefined) throw new CommercialError('invalid-request', 'saudiPayroll');
  const fonts = await requireFonts(options);
  const starter = templateId === 'salary-payslip' && input.saudiPayroll?.nationality
    ? await renderStarterTemplate(templateId, estimatedSaudiPayslip, fonts)
    : await generateMenaStarterTemplate(templateId, fonts);
  const { fields, subject } = await prepareTemplatePreflight(starter.pdfBytes, { fonts });
  const definition: MenaBilingualDefinition | undefined = Object.hasOwn(menaDefinitions, templateId)
    ? menaDefinitions[templateId as P2MenaTemplateId] : undefined;
  let values = validateFieldValues(input.values, new Set(fields.map(({ name }) => name)
    .filter((name) => name !== 'GosiWage' && name !== 'GosiEmployer')));
  for (const field of definition?.requiredFields ?? []) {
    if (!values[field]?.trim()) throw new CommercialError('required-field', field);
  }
  if (definition) values.Currency ||= 'SAR';
  if (templateId === 'salary-payslip') values = prepareSalaryPayslip(values, input.saudiPayroll).values;
  if (templateId === 'eosb-settlement') {
    parseTafqeetAmount(values.MonthlyWage!, 'SAR');
    if (input.settlementReason !== undefined) {
      const parameters = { monthlyWage: values.MonthlyWage!, startDate: values.StartDate ?? '',
        endDate: values.EndDate ?? '', reason: input.settlementReason };
      const estimate = calculateSaudiEosb(parameters);
      const { row } = createEosbSettlementHandoff(parameters, estimate);
      const { EmployeeName, EmployeeID, ...details } = row;
      const rawDeductions = input.eosbDeductions?.trim();
      if (rawDeductions) {
        let deductionsHalala: bigint;
        try {
          deductionsHalala = parseTafqeetAmount(rawDeductions, 'SAR').minorUnits;
        } catch (cause) {
          if (cause instanceof TafqeetError) throw new CommercialError('invalid-amount', 'deductions', { cause });
          throw cause;
        }
        if (deductionsHalala > estimate.amountHalala) throw new CommercialError('negative-net-pay', 'deductions');
        details.Amount = formatTafqeetAmount(estimate.amountHalala - deductionsHalala, 'SAR');
      }
      values = { ...values, ...details };
    } else if (input.eosbDeductions !== undefined) {
      throw new CommercialError('invalid-request', 'eosbDeductions');
    }
  } else if (input.settlementReason !== undefined) throw new CommercialError('invalid-request', 'settlementReason');
  else if (input.eosbDeductions !== undefined) throw new CommercialError('invalid-request', 'eosbDeductions');

  const tafqeet = fields.filter(isTafqeetTarget);
  if (tafqeet.length && (values.Amount || templateId === 'tax-invoice' || templateId === 'salary-payslip')) {
    const source: TafqeetSourceRow = templateId === 'salary-payslip'
      ? { Housing: '0', Transport: '0', GOSI: '0', Deductions: '0' } : {};
    const derived = prepareTafqeetBatch(tafqeet, subject).resolve(values, source);
    if (derived.diagnostics.length) throw new P2FillError(derived.diagnostics);
    values = derived.values;
  }
  const hijriField = fields.find(isHijriTarget);
  if (hijriField && values[GREGORIAN_DATE_COLUMN]) {
    const derived = prepareHijriBatch(hijriField).resolve(values);
    if (derived.diagnostics.length) throw new P2FillError(derived.diagnostics);
    values = derived.values;
  }

  const filled = requirePdf(await preflightRow(starter.pdfBytes, values, { fonts }));
  const identifier = values.VoucherNo || values.QuotationNo || values.PaySlipNo || values.IssueDate ||
    values[GREGORIAN_DATE_COLUMN] || new Date().toISOString().slice(0, 10);
  const [filename] = makeFilenames([{ title: definition?.titleEn.replaceAll(' ', '-') ?? templateId, identifier }], '{{title}}-{{identifier}}.pdf');
  const stamp = input.stamp ?? { mode: defaultStampModeForTemplate(templateId) };
  const prepared = visibleStampMode(stamp) === 'hidden' ? filled : await createMergedPdf([{ filename: filename!, pdfBytes: filled }]);
  return { ...(await applyStamp(prepared, stamp, input.stampAnchor, fonts, fields, templateId)), filename: filename!, mimeType: 'application/pdf' };
}

const cjkNeededPattern = /[\p{Script=Han}\u3000-\u303F\uFF00-\uFFEF]/u;

export async function buildCustomPdf(input: CustomPdfInput, options: P2ControllerOptions): Promise<PdfDownload> {
  const fonts = await requireFonts(options);
  const source = input.fields ? await authorFlatPdf(input.bytes, input.fields) : input.bytes;
  const { fields } = await inspectTemplate(source);
  const values = validateFieldValues(input.values, new Set(fields.map(({ name }) => name)));
  let cjkFallbackFont = input.preflight?.cjkFallbackFont;
  if (!input.preflight?.customFont && !cjkFallbackFont && fields.some(({ name, kind, choices }) => {
    if (!Object.hasOwn(values, name)) return false;
    const value = values[name]!;
    if (kind === 'dropdown' && choices) {
      const index = matchChoice(choices, value);
      return index !== undefined && cjkNeededPattern.test(choices[index]!.label);
    }
    return kind === 'text' && cjkNeededPattern.test(value);
  })) {
    cjkFallbackFont = options.cjkFont ?? await options.loadCjkFont?.();
  }
  const preflight: PreflightOptions = { ...input.preflight, fonts, ...(cjkFallbackFont ? { cjkFallbackFont } : {}) };
  const result = await preflightRow(source, values, preflight);
  const filled = requirePdf(result);
  const [filename] = makeFilenames([{ name: input.filename ?? 'Custom-form.pdf' }], '{{name}}');
  const ready = input.flatten ? await createMergedPdf([{ filename: filename!, pdfBytes: filled }]) : filled;
  const stamp = input.stamp ?? { mode: 'hidden' };
  return { ...(await applyStamp(ready, stamp, input.stampAnchor, fonts, fields)), filename: filename!, mimeType: 'application/pdf' };
}

export function createP2PdfDownload(request: P2PdfRequest, options: P2ControllerOptions = {}): Promise<PdfDownload> {
  switch (request.kind) {
    case 'commercial': return buildCommercialPdf(request.templateId, request.input, options);
    case 'mena': return buildMenaPdf(request.templateId, request.input, options);
    case 'custom': return buildCustomPdf(request.input, options);
    case 'blank': return buildBlankCustomPdf(request.input, options);
    default: throw new CommercialError('invalid-request');
  }
}

function pdfHasInteractiveWidgets(doc: PDFDocument): boolean {
  if (doc.catalog.has(key('AcroForm'))) return true;
  for (const page of doc.getPages()) {
    const annots = page.node.Annots();
    if (!annots) continue;
    for (let i = 0; i < annots.size(); i++) {
      const annot = annots.lookup(i, PDFDict);
      if (annot.lookupMaybe(key('Subtype'), PDFName) === key('Widget')) return true;
    }
  }
  return false;
}

export async function createP2MergedPdf(
  requests: readonly P2PdfRequest[],
  options: P2ControllerOptions = {},
  filename = 'ArabiForm-merged.pdf',
): Promise<PdfDownload> {
  if (!Array.isArray(requests) || !requests.length || requests.length > 100) throw new CommercialError('invalid-request', 'requests');
  if (!/\.pdf$/iu.test(filename) || !isSafePathStem(filename.slice(0, -4)) || new TextEncoder().encode(filename).byteLength > 255) {
    throw new CommercialError('invalid-request', 'filename');
  }
  const merged = await PDFDocument.create({ updateMetadata: false });
  const warnings: StampWarning[] = [];
  for (const request of requests) {
    const single = await createP2PdfDownload(request, options);
    warnings.push(...single.warnings);
    const inspected = await loadPdf(single.bytes);
    if (pdfHasInteractiveWidgets(inspected)) {
      await appendFlattenedForm(merged, single.bytes);
    } else {
      const copied = await merged.copyPages(inspected, inspected.getPageIndices());
      for (const page of copied) merged.addPage(page);
    }
  }
  return {
    bytes: await merged.save({ updateFieldAppearances: false }),
    filename,
    mimeType: 'application/pdf',
    warnings,
  };
}

export async function createP2ZipDownload(requests: readonly P2PdfRequest[], options: P2ControllerOptions = {},
  filename = 'ArabiForm-documents.zip'): Promise<P2ZipDownload> {
  if (!Array.isArray(requests) || !requests.length || requests.length > 100) throw new CommercialError('invalid-request', 'requests');
  if (!/\.zip$/iu.test(filename) || !isSafePathStem(filename.slice(0, -4)) || new TextEncoder().encode(filename).byteLength > 255) {
    throw new CommercialError('invalid-request', 'filename');
  }
  const downloads: PdfDownload[] = [];
  for (const request of requests) downloads.push(await createP2PdfDownload(request, options));
  const names = makeFilenames(downloads.map((download) => ({ name: download.filename })), '{{name}}');
  const entries = downloads.map(({ warnings }, index) => ({ filename: names[index]!, warnings }));
  return {
    bytes: createZip(entries.map(({ filename }, index) => ({ filename, pdfBytes: downloads[index]!.bytes }))),
    filename, mimeType: 'application/zip', entries,
  };
}
