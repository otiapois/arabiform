import Papa from 'papaparse';
import { PDFArray, PDFDict, PDFHexString, PDFName, PDFString, type PDFPage } from 'pdf-lib';
import { sha256 } from '../audit/custody';
import type { ApprovalSealSettings } from '../pdf/approval-seal-settings';
import type { BundledFontKey, FontBytes } from '../pdf/shaping';
import { assertUnsignedAcroForm, collectPageWidgets, inspectAcroFormCatalog, key, loadPdf, PdfIntakeError, widgetFlags, type RectangleBounds } from '../pdf/template';
import type { RosterRow } from '../roster';
import { escapeSpreadsheetCell } from '../roster/spreadsheet-csv';
import { auditBidiRows, wording, type BidiFinding, type LocalizedSummary, type PrepressSeverity } from './bidi-preflight';
import {
  boxBounds, DEFAULT_SAFE_MARGIN_MM, inherited, isSafeMarginMm, overlayBounds, physicalBox, readPageBoxes, safeZoneDeficits,
  type EdgeDeficits, type FootprintKind, type PrepressBox, type PrepressFootprint, type PrepressQrStamp, type Rotation,
} from './geometry';
import { collectResourceFonts, type PrepressFont } from './pdf-font-resources';

export type { BidiCategory, FontIntegrity, PrepressSeverity } from './bidi-preflight';
export type { EdgeDeficits, FootprintKind, PrepressBox, PrepressFootprint, Rotation } from './geometry';
export type { FontEmbedding, PrepressFont } from './pdf-font-resources';

export interface PrepressInput {
  templateBytes: Uint8Array;
  dataBytes?: Uint8Array;
  rows?: readonly RosterRow[];
  safeMarginMm?: number;
  fonts?: FontBytes;
  customFont?: Uint8Array;
  preferredFont?: BundledFontKey | 'auto';
  approvalSeal?: ApprovalSealSettings;
  qrStamp?: PrepressQrStamp;
}

export interface PrepressPage {
  pageNumber: number;
  rotation: Rotation;
  userUnit: number;
  boxes: { media: PrepressBox; crop: PrepressBox; trim: PrepressBox; bleed: PrepressBox };
  safeZone?: PrepressBox;
  footprints: PrepressFootprint[];
  fonts: PrepressFont[];
}

interface PrintFinding {
  section: 'print';
  code: string;
  severity: PrepressSeverity;
  summary: LocalizedSummary;
  autoFixable: false;
  pageNumber?: number;
  fieldName?: string;
  widgetIndex?: number;
  footprintKind?: FootprintKind;
  deficitMm?: EdgeDeficits;
}

export type PrepressFinding = PrintFinding | BidiFinding;
export interface PrepressAudit {
  version: 1;
  kind: 'arabiform-prepress-audit';
  status: 'complete' | 'blocked';
  severity: PrepressSeverity;
  safeMarginMm: number;
  sources: { templateSha256: string; dataSha256?: string; effectiveRowsSha256?: string };
  pages: PrepressPage[];
  findings: PrepressFinding[];
}

const printMessages = {
  'encrypted-pdf': wording('An encrypted PDF needs an unlocked source file.', 'يحتاج ملف PDF المشفّر إلى نسخة غير مقفلة.', '请提供解密后的 PDF 源文件。'),
  'xfa-unsupported': wording('This PDF uses an XFA form that cannot be checked here.', 'يستخدم هذا الملف نموذج XFA لا يمكن فحصه هنا.', '此 PDF 使用本工具无法检查的 XFA 表单。'),
  'signed-pdf-warning': wording('Use an unsigned copy of this PDF to check it.', 'استخدم نسخة غير موقّعة من هذا الملف لفحصه.', '请使用未签名的 PDF 副本进行检查。'),
  'invalid-pdf': wording('This PDF could not be checked safely.', 'تعذّر فحص ملف PDF بأمان.', '无法可靠检查此 PDF。'),
  'flat-scanned-no-fields': wording('This PDF does not contain editable fields.', 'لا يتضمّن ملف PDF حقولًا قابلة للتعديل.', '此 PDF 没有可编辑字段。'),
  SAFE_ZONE_VIOLATION: wording('This item needs more room inside the cut line.', 'يحتاج هذا العنصر إلى مسافة أكبر داخل خط القص.', '此项目距离裁切边缘过近。'),
  SAFE_ZONE_UNAVAILABLE: wording('The selected margin leaves no room inside the cut line.', 'الهامش المحدّد لا يترك مساحة داخل خط القص.', '所选边距过大，裁切线内没有剩余安全空间。'),
  PRINT_BOX_DEFAULTS: wording('This page uses the visible page edges for an unspecified cut or bleed edge.', 'تستخدم الصفحة حدودها الظاهرة عندما لا يحدّد الملف خط القص أو الامتداد.', '文件未指定裁切线或出血线，此页沿用可见页面边界。'),
  PRINT_BOX_CONFLICT: wording('Some page boundaries extend into an incompatible area.', 'تمتد بعض حدود الصفحة إلى منطقة غير متوافقة.', '此页的部分边界超出了相容区域。'),
  PAGE_BOXES_DIFFER: wording('This page has a different size or set of print edges from the first page.', 'يختلف حجم هذه الصفحة أو حدود طباعتها عن الصفحة الأولى.', '此页的尺寸或打印边界与第一页不同。'),
  CUSTOM_FONT_UNEMBEDDED: wording('This PDF refers to a custom font it does not contain.', 'يشير هذا الملف إلى خط مخصّص غير مضمّن فيه.', '此 PDF 引用了未嵌入文件的自定义字体。'),
  OVERLAY_UNMEASURABLE: wording('This placement cannot be measured on this page.', 'لا يمكن قياس موضع هذا العنصر على هذه الصفحة.', '无法测量此项目在本页的位置。'),
};

type PrintCode = keyof typeof printMessages;
type PrintLocation = Pick<PrintFinding, 'pageNumber' | 'fieldName' | 'widgetIndex' | 'footprintKind' | 'deficitMm'>;
const printFinding = (code: PrintCode, severity: PrepressSeverity, location?: PrintLocation): PrintFinding =>
  ({ section: 'print', code, severity, summary: printMessages[code], autoFixable: false, ...location });

function formString(dict: PDFDict, name: string): string | undefined {
  const value = dict.lookup(key(name));
  if (value instanceof PDFString || value instanceof PDFHexString) return value.decodeText();
}

function widgetName(widget: PDFDict) {
  const parts: string[] = [];
  const visited = new Set<PDFDict>();
  for (let node: PDFDict | undefined = widget; node; node = node.lookupMaybe(key('Parent'), PDFDict)) {
    if (visited.has(node)) throw new Error('cycle in widget parents');
    visited.add(node);
    const name = formString(node, 'T');
    if (name !== undefined) parts.unshift(name);
  }
  return parts.length ? parts.join('.') : undefined;
}

function readSavedFields(roots: PDFArray | undefined) {
  const saved: { fieldName: string; value: string }[] = [];
  const visited = new Set<PDFDict>();
  const pending: { node: PDFDict; name: string[]; type?: PDFName; value?: string }[] = [];
  for (let index = (roots?.size() ?? 0) - 1; index >= 0; index--) pending.push({ node: roots!.lookup(index, PDFDict), name: [] });
  while (pending.length) {
    const { node, name, type, value } = pending.pop()!;
    if (visited.has(node)) throw new Error('cycle or shared field');
    visited.add(node);
    const part = formString(node, 'T');
    const fieldName = part === undefined ? name : [...name, part];
    const fieldType = node.lookupMaybe(key('FT'), PDFName) ?? type;
    const fieldValue = node.has(key('V')) ? formString(node, 'V') : value;
    if (part !== undefined && fieldValue && (fieldType === key('Tx') || fieldType === key('Ch'))) saved.push({ fieldName: fieldName.join('.'), value: fieldValue });
    const children = node.lookupMaybe(key('Kids'), PDFArray);
    for (let index = (children?.size() ?? 0) - 1; index >= 0; index--) {
      pending.push({ node: children!.lookup(index, PDFDict), name: fieldName, type: fieldType, value: fieldValue });
    }
  }
  return saved;
}

function contains(outer: RectangleBounds, inner: RectangleBounds) {
  return outer[0] <= inner[0] && outer[1] <= inner[1] && outer[2] >= inner[2] && outer[3] >= inner[3];
}

function printPage(page: PDFPage, pageNumber: number, widgets: readonly PDFDict[], rawForm: PDFDict | undefined,
  margin: number, inputs: PrepressInput, findings: PrintFinding[]): PrepressPage {
  const geometry = readPageBoxes(page, margin);
  const { rotation, userUnit, boxes: { media, crop, trim, bleed }, safeZone } = geometry;
  if (trim.source === 'default-crop' || bleed.source === 'default-crop') findings.push(printFinding('PRINT_BOX_DEFAULTS', 'YELLOW', { pageNumber }));
  if (!contains(media.pdf, crop.pdf) || !contains(media.pdf, bleed.pdf) || !contains(crop.pdf, trim.pdf) || !contains(bleed.pdf, trim.pdf)) {
    findings.push(printFinding('PRINT_BOX_CONFLICT', 'RED', { pageNumber }));
  }
  if (!safeZone) findings.push(printFinding('SAFE_ZONE_UNAVAILABLE', 'RED', { pageNumber }));

  const footprints: PrepressFootprint[] = [];
  const footprint = (kind: FootprintKind, bounds: RectangleBounds, location: Omit<PrintLocation, 'pageNumber' | 'footprintKind' | 'deficitMm'> = {}, printed = true) => {
    const deficitMm = safeZoneDeficits(trim.pdf, bounds, rotation, userUnit, margin);
    footprints.push({ kind, ...location, box: physicalBox(bounds, userUnit, 'explicit'), deficitMm });
    if (printed && Object.values(deficitMm).some((deficit) => deficit > 0)) {
      findings.push(printFinding('SAFE_ZONE_VIOLATION', 'RED', { pageNumber, footprintKind: kind, deficitMm, ...location }));
    }
  };
  for (const [index, widget] of widgets.entries()) {
    const fieldName = widgetName(widget);
    const location = { widgetIndex: index + 1, ...(fieldName !== undefined && { fieldName }) };
    const flags = widgetFlags(widget);
    const printed = !(flags & (1 | 2)) && (!(flags & 32) || Boolean(flags & 4));
    if (rotation && flags & 16 && printed) {
      findings.push(printFinding('OVERLAY_UNMEASURABLE', 'RED', { pageNumber, footprintKind: 'widget', ...location }));
      continue;
    }
    const rect = widget.lookup(key('Rect'));
    try {
      footprint('widget', boxBounds(rect), location, printed);
    } catch {
      findings.push(printFinding('OVERLAY_UNMEASURABLE', 'RED', { pageNumber, footprintKind: 'widget', ...location }));
    }
  }
  for (const { kind, bounds } of overlayBounds(geometry, inputs.approvalSeal, inputs.qrStamp)) {
    if (bounds) footprint(kind, bounds);
    else findings.push(printFinding('OVERLAY_UNMEASURABLE', 'RED', { pageNumber, footprintKind: kind }));
  }

  const resources = inherited(page.node, 'Resources')?.value;
  if (resources !== undefined && !(resources instanceof PDFDict)) throw new Error('invalid resources');
  const fonts = collectResourceFonts(resources, rawForm?.lookupMaybe(key('DR'), PDFDict), widgets);
  for (const font of fonts) {
    if (font.embedding === 'custom-unembedded') findings.push(printFinding('CUSTOM_FONT_UNEMBEDDED', 'RED', { pageNumber, fieldName: font.baseFont || font.resourceName }));
  }
  return { pageNumber, ...geometry, footprints, fonts };
}

function pageDimensions({ boxes: { media, crop, trim, bleed } }: PrepressPage) {
  const [left, bottom] = media.pt;
  return [media, crop, trim, bleed].flatMap(({ pt }) => [pt[0] - left, pt[1] - bottom, pt[2] - left, pt[3] - bottom]);
}

export async function inspectPrepress(inputs: PrepressInput): Promise<PrepressAudit> {
  const { templateBytes, dataBytes, rows, fonts, customFont, safeMarginMm = DEFAULT_SAFE_MARGIN_MM, preferredFont = 'auto' } = inputs;
  if (!isSafeMarginMm(safeMarginMm)) throw new RangeError('invalid-safe-margin-mm');
  const effectiveRows = rows && new TextEncoder().encode(JSON.stringify(rows.map(({ sourceRowNumber, values }) =>
    [sourceRowNumber ?? null, Object.keys(values).sort().map((key) => [key, values[key]])])));
  const [templateSha256, dataSha256, effectiveRowsSha256] = await Promise.all([
    sha256(templateBytes), dataBytes && sha256(dataBytes), effectiveRows && sha256(effectiveRows),
  ]);
  const sources = { templateSha256, ...(dataSha256 && { dataSha256 }), ...(effectiveRowsSha256 && { effectiveRowsSha256 }) };
  const base = { version: 1, kind: 'arabiform-prepress-audit', safeMarginMm, sources } as const;
  const print: PrintFinding[] = [];
  let pages: PrepressPage[];
  let saved: ReturnType<typeof readSavedFields>;
  try {
    const doc = await loadPdf(templateBytes);
    const rawForm = inspectAcroFormCatalog(doc);
    const sourcePages = doc.getPages();
    if (!sourcePages.length) throw new PdfIntakeError('invalid-pdf');
    const widgets = collectPageWidgets(sourcePages);
    const roots = assertUnsignedAcroForm(doc, rawForm, widgets.keys());
    const widgetsOnPage: PDFDict[][] = sourcePages.map(() => []);
    for (const [widget, pageIndex] of widgets) widgetsOnPage[pageIndex]!.push(widget);
    pages = sourcePages.map((page, index) => printPage(page, index + 1, widgetsOnPage[index]!, rawForm, safeMarginMm, inputs, print));
    saved = readSavedFields(roots);
  } catch (cause) {
    const code = cause instanceof PdfIntakeError ? cause.code : 'invalid-pdf';
    return { ...base, status: 'blocked', severity: 'RED', pages: [], findings: [printFinding(code, 'RED')] };
  }
  const first = pageDimensions(pages[0]!);
  for (const page of pages.slice(1)) {
    if (pageDimensions(page).some((edge, index) => Math.abs(edge - first[index]!) >= 0.01)) {
      print.push(printFinding('PAGE_BOXES_DIFFER', 'YELLOW', { pageNumber: page.pageNumber }));
    }
  }
  let fontVerifier: Promise<ReturnType<typeof import('../pdf/tashkeel-integrity').createFontIntegrityVerifier>> | undefined;
  const verify = fonts ? async (value: string) => (await (fontVerifier ??= import('../pdf/tashkeel-integrity')
    .then(({ createFontIntegrityVerifier }) => createFontIntegrityVerifier(fonts, preferredFont, customFont))))(value) : undefined;
  const findings: PrepressFinding[] = [...print, ...await auditBidiRows(rows ?? [], saved, verify)];
  const severity = findings.some((finding) => finding.severity === 'RED') ? 'RED' : findings.some((finding) => finding.severity === 'YELLOW') ? 'YELLOW' : 'GREEN';
  return { ...base, status: 'complete', severity, pages, findings };
}

export const PREFLIGHT_AUDIT_JSON = 'preflight-audit.json';
export const PREFLIGHT_AUDIT_CSV = 'preflight-audit.csv';
export const PREFLIGHT_CLEANED_DATA = 'preflight-cleaned-data.csv';

export function prepressAuditCsv(audit: PrepressAudit): string {
  const headings = ['section', 'code', 'severity', 'pageNumber', 'rowIndex', 'sourceRowNumber', 'fieldName', 'category', 'autoFixable',
    'footprintKind', 'deficitLeftMm', 'deficitBottomMm', 'deficitRightMm', 'deficitTopMm', 'fontIntegrity', 'summaryEn', 'summaryAr', 'summaryZh',
    'templateSha256', 'dataSha256', 'effectiveRowsSha256'];
  const hashes = [audit.sources.templateSha256, audit.sources.dataSha256, audit.sources.effectiveRowsSha256];
  const rows = audit.findings.map((finding) => {
    const print = finding.section === 'print' ? finding : undefined;
    const bidi = finding.section === 'bidi' ? finding : undefined;
    const deficit = print?.deficitMm;
    return [finding.section, finding.code, finding.severity, print?.pageNumber, bidi?.rowIndex, bidi?.sourceRowNumber,
      finding.fieldName, bidi?.category, finding.autoFixable, print?.footprintKind, deficit?.left, deficit?.bottom, deficit?.right, deficit?.top,
      bidi?.fontIntegrity, finding.summary.en, finding.summary.ar, finding.summary.zh, ...hashes];
  });
  const records = rows.length ? rows : [['summary', 'AUDIT_COMPLETE', audit.severity, ...Array<string>(15).fill(''), ...hashes]];
  return '\uFEFF' + Papa.unparse([headings, ...records].map((row) => row.map((cell) => typeof cell === 'string' ? escapeSpreadsheetCell(cell) : cell ?? ''))) + '\r\n';
}
