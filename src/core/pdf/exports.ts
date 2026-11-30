import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFOperator, PDFOperatorNames as Op, PDFRef, PDFStream, PDFWidgetAnnotation } from 'pdf-lib';
import { Zip, ZipPassThrough } from 'fflate';
import Papa from 'papaparse';
import { areDistinctArchivePaths, isSafeArchivePdfPath, type ArchivePathSanitization } from '../archive/path-contract';
import { createCustodyManifest, sha256, type CustodyEntry, type CustodySources, type GroupedCustodyEntry } from '../audit/custody';
import type { CustodyQrRecord } from '../custody/records';
import { isSafeGroupedPdfPath, SPLIT_CUSTODY_PATH, type OutputGroup } from '../export/grouping';
import { escapeSpreadsheetCell } from '../roster/spreadsheet-csv';
import { filenameKey, isSafePdfFilename } from '../roster/filenames';
import type { LookupJoinAudit } from '../roster/lookup-join';
import type { RosterSchemaDiagnostic } from '../validation/roster-schema';
import type { ExportScope } from '../worker/row-selection';
import { ApprovalSealError, validateApprovalSealSettings, type ApprovalSealSettings } from './approval-seal-settings';
import type { prepareApprovalSeal, SealBatchContext } from './approval-seal';
import { prependMergeCover, type MergeCoverOptions } from './merge-cover';
import { createMonochromeProof, type ColorMode } from './monochrome';
import { hasUnsupportedPrintAnnotation, key, number, openTemplate, widgetFlags, type TemplateMetadata } from './template';
import type { FieldDiagnostic, RowPreflightResult } from './index';
import type { FontBytes } from './shaping';
import { fourUpOptionsFor, isImposition, type FourUpOptions, type Imposition } from './imposition-settings';
import type { QrPrintRequest } from './qr-settings';
import type { prepareQrStamp } from './qr-stamp';
import { validateWatermarkSettings, type WatermarkSettings } from './watermark-settings';

export interface PdfExportRow { filename: string; pdfBytes: Uint8Array }
export interface GeneratedPdfExportRow { filename: string; getPdfBytes: () => Promise<Uint8Array> }
export interface PrintWatermarkOptions { settings: WatermarkSettings; fonts: FontBytes }
export interface PrintApprovalSealOptions { settings: ApprovalSealSettings; fonts: FontBytes; context?: SealBatchContext }
export type { Imposition } from './imposition-settings';
type ExportRow = PdfExportRow | GeneratedPdfExportRow;
type PrintStamp = { opacity: number; paint: (doc: PDFDocument) => Promise<void> };
type QrStamp = ReturnType<typeof prepareQrStamp>;
type ApprovalSeal = ReturnType<typeof prepareApprovalSeal>;
export interface AuditRow {
  rowNumber: number;
  filename: string;
  status: RowPreflightResult['status'];
  diagnostics: FieldDiagnostic[];
  fontSizes: Record<string, number[]>;
  zipPath?: string;
  pathSanitizations?: readonly ArchivePathSanitization[];
  ruleApplied?: RowPreflightResult['ruleApplied'];
  schemaDiagnostics?: RosterSchemaDiagnostic[];
}

type ExportProgress = (completed: number, total: number) => void;

function openZip(paths: readonly string[], onProgress?: ExportProgress, copyOutput = false, mode: 'flat' | 'grouped' | 'split' | 'archive' = 'flat') {
  const members = [...paths];
  const filenames = new Set<string>();
  for (const path of members) {
    const normalized = filenameKey(path);
    const safe = mode === 'archive' ? isSafeArchivePdfPath(path) : mode === 'grouped' ? isSafeGroupedPdfPath(path)
      : isSafePdfFilename(path) || mode === 'split' && path === SPLIT_CUSTODY_PATH;
    if (!safe || filenames.has(normalized)) throw new Error('invalid-export-filename');
    filenames.add(normalized);
  }
  if (mode === 'archive' && !areDistinctArchivePaths(members)) throw new Error('invalid-export-filename');
  const chunks: Uint8Array[] = [];
  let size = 0;
  let index = 0;
  let block = new Uint8Array(0);
  let used = 0;
  const zip = new Zip((error, data) => {
    if (error) throw error;
    size += data.length;
    if (!copyOutput) {
      chunks.push(data);
      return;
    }
    // Assemble final archive bytes without retaining the on-demand member
    // buffers. PDF streams are already compressed and ZIP can store them.
    for (let offset = 0; offset < data.length;) {
      if (used === block.length) {
        block = new Uint8Array(1024 * 1024);
        chunks.push(block);
        used = 0;
      }
      const length = Math.min(data.length - offset, block.length - used);
      block.set(data.subarray(offset, offset + length), used);
      used += length;
      offset += length;
    }
  });
  onProgress?.(0, members.length);
  return {
    add(pdfBytes: Uint8Array) {
      const entry = new ZipPassThrough(members[index]!);
      entry.mtime = new Date(2000, 0, 1, 12);
      zip.add(entry);
      entry.push(pdfBytes, true);
      index++;
      onProgress?.(index, members.length);
    },
    finish() {
      zip.end();
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) {
        const length = Math.min(chunk.length, size - offset);
        bytes.set(chunk.subarray(0, length), offset);
        offset += length;
      }
      return bytes;
    },
  };
}

export function createZip(rows: readonly PdfExportRow[], onProgress?: ExportProgress): Uint8Array {
  const zip = openZip(rows.map(({ filename }) => filename), onProgress);
  for (const { pdfBytes } of rows) zip.add(pdfBytes);
  return zip.finish();
}

async function getPrintStamp(watermark: PrintWatermarkOptions | undefined, colorMode?: ColorMode): Promise<PrintStamp | undefined> {
  if (!watermark) return undefined;
  const settings = validateWatermarkSettings(watermark.settings);
  if (!settings) throw new Error('invalid-watermark');
  if (settings.kind === 'none') return undefined;
  const { preparePrintStamp } = await import('./watermark');
  return { opacity: settings.opacity, paint: preparePrintStamp(settings, watermark.fonts, colorMode) };
}

async function getQrStamp(request: QrPrintRequest | undefined, rowCount: number): Promise<QrStamp | undefined> {
  if (request === undefined) return undefined;
  const { validateQrPrintRequest } = await import('./qr-settings');
  const safeRequest = validateQrPrintRequest(request, rowCount);
  const { prepareQrStamp } = await import('./qr-stamp');
  return prepareQrStamp(safeRequest);
}

async function getApprovalSeal(options: PrintApprovalSealOptions | undefined, colorMode?: ColorMode): Promise<ApprovalSeal | undefined> {
  if (options === undefined) return undefined;
  const settings = validateApprovalSealSettings(options.settings);
  if (!settings) throw new ApprovalSealError({ code: 'approval-seal-invalid-settings' });
  const { prepareApprovalSeal } = await import('./approval-seal');
  const arabicLayout = 'version' in settings
    ? await (await import('./seal-harfbuzz')).prepareSealHarfBuzz(options.fonts) : undefined;
  return prepareApprovalSeal(settings, options.fonts, options.context, arabicLayout, colorMode);
}

export async function createStampedPreview(
  bytes: Uint8Array, options?: PrintApprovalSealOptions, qrRequest?: QrPrintRequest, colorMode?: ColorMode, watermark?: PrintWatermarkOptions,
): Promise<Uint8Array> {
  const { doc } = await openTemplate(bytes);
  const pages = doc.getPages();
  const qr = (await getQrStamp(qrRequest, 1))?.(pages, 0);
  const seal = await getApprovalSeal(options, colorMode);
  const matrices = seal?.layout(pages, qr?.footprints);
  await (await getPrintStamp(watermark, colorMode))?.paint(doc);
  if (seal && matrices) await seal.paint(doc, matrices);
  qr?.paint(pages);
  return doc.save({ updateFieldAppearances: false });
}

export async function createFlattenedZip(
  rows: readonly PdfExportRow[], onProgress?: ExportProgress, watermark?: PrintWatermarkOptions, qrStamp?: QrPrintRequest,
  approvalSeal?: PrintApprovalSealOptions, colorMode?: ColorMode,
): Promise<Uint8Array> {
  const zip = openZip(rows.map(({ filename }) => filename), onProgress);
  const stamp = await getPrintStamp(watermark, colorMode);
  const qr = await getQrStamp(qrStamp, rows.length);
  const seal = await getApprovalSeal(approvalSeal, colorMode);
  for (const [index, row] of rows.entries()) {
    zip.add((await buildMergedPdf([row], undefined, undefined, stamp, qr && ((pages) => qr(pages, index)), '1-up', seal)).bytes);
  }
  return zip.finish();
}

export async function createGeneratedZip(
  rows: readonly GeneratedPdfExportRow[], onProgress?: ExportProgress, flatten = false, watermark?: PrintWatermarkOptions, qrStamp?: QrPrintRequest,
  zipPaths?: readonly string[], approvalSeal?: PrintApprovalSealOptions, colorMode?: ColorMode, zipPathPolicy?: 'archive',
) {
  const paths = zipPaths ? [...zipPaths] : rows.map(({ filename }) => filename);
  if (zipPathPolicy && !zipPaths || zipPaths && (paths.length !== rows.length || paths.some((path, index) =>
    (zipPathPolicy ? path.slice(path.lastIndexOf('/') + 1) : path.split('/')[1]) !== rows[index]!.filename))) {
    throw new Error('invalid-export-filename');
  }
  const zip = openZip(paths, onProgress, true, zipPathPolicy ?? (zipPaths ? 'grouped' : 'flat'));
  const stamp = flatten ? await getPrintStamp(watermark, colorMode) : undefined;
  const qr = flatten ? await getQrStamp(qrStamp, rows.length) : undefined;
  const seal = flatten ? await getApprovalSeal(approvalSeal, colorMode) : undefined;
  const entries: CustodyEntry[] = [];
  for (const [index, row] of rows.entries()) {
    const bytes = await (flatten
      ? buildMergedPdf([row], undefined, undefined, stamp, qr && ((pages) => qr(pages, index)), '1-up', seal).then(({ bytes }) => bytes)
      : row.getPdfBytes());
    const zipPath = zipPaths && paths[index]!;
    entries.push({ filename: row.filename, sha256: await sha256(bytes), bytes: bytes.byteLength, ...(zipPath !== undefined && { zipPath }) });
    zip.add(bytes);
  }
  return { bytes: zip.finish(), entries, ...createMonochromeProof(colorMode, { qr: !!qr, seal: !!seal, watermark: stamp?.opacity }) };
}

function activeAppearance(widget: PDFDict, plannedState?: PDFName) {
  const appearances = widget.lookupMaybe(key('AP'), PDFDict);
  const normal = appearances?.lookup(key('N'));
  if (normal instanceof PDFStream) return { stream: normal, ref: appearances!.get(key('N')) };
  if (!(normal instanceof PDFDict)) return undefined;
  const state = plannedState ?? widget.lookupMaybe(key('AS'), PDFName);
  if (!state) return undefined;
  const stream = normal.lookup(state);
  return stream instanceof PDFStream ? { stream, ref: normal.get(state), stateful: true } : undefined;
}

function printWidgetPlacement(annot: PDFDict, plannedState?: PDFName) {
  const appearance = activeAppearance(annot, plannedState);
  // Viewers can synthesize appearances from /V or /MK. Dropping a visible
  // widget without a reusable active stream can remove printed content.
  if (!appearance) throw new Error('unflattenable-widget');
  const { stream, ref } = appearance;
  // Match the single-precision rectangle coordinates used by stateful annotation renderers.
  const round = 'stateful' in appearance ? Math.fround : (value: number) => value;
  const bbox = stream.dict.lookupMaybe(key('BBox'), PDFArray);
  const matrix = stream.dict.lookupMaybe(key('Matrix'), PDFArray);
  if (bbox?.size() !== 4 || (matrix && matrix.size() !== 6)) throw new Error('unflattenable-widget');
  const [left, bottom, right, top] = [0, 1, 2, 3].map((i) => bbox.lookup(i, PDFNumber).asNumber()) as [number, number, number, number];
  const [a, b, c, d, e, f] = matrix ? [0, 1, 2, 3, 4, 5].map((i) => matrix.lookup(i, PDFNumber).asNumber()) as [number, number, number, number, number, number] : [1, 0, 0, 1, 0, 0];
  const xs = [a * left + c * bottom + e, a * right + c * bottom + e, a * right + c * top + e, a * left + c * top + e];
  const ys = [b * left + d * bottom + f, b * right + d * bottom + f, b * right + d * top + f, b * left + d * top + f];
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const { x, y, width, height } = PDFWidgetAnnotation.fromDict(annot).getRectangle();
  const sx = round(round(round(x + width) - round(x)) / round(round(Math.max(...xs)) - round(minX)));
  const sy = round(round(round(y + height) - round(y)) / round(round(Math.max(...ys)) - round(minY)));
  if (!(sx > 0 && sy > 0 && Number.isFinite(sx) && Number.isFinite(sy))) throw new Error('unflattenable-widget');
  return { stream, ref, matrix: [sx, 0, 0, sy, round(round(x) - round(sx * minX)), round(round(y) - round(sy * minY))] };
}

export function preparePrintWidgetCheck(doc: PDFDocument) {
  const fields = new Map(doc.getForm().getFields().flatMap((field) => field.acroField.getWidgets()
    .map((widget) => [widget.dict, field.getName()] as const)));
  const targets = doc.getPages().flatMap((page, index) => {
    const widgets = page.node.Annots()?.asArray() ?? [];
    return widgets.flatMap((value) => {
      const annot = doc.context.lookup(value, PDFDict);
      if (annot.lookupMaybe(key('Subtype'), PDFName) !== key('Widget')) return [];
      const flags = widgetFlags(annot);
      if (flags & (1 | 2 | 32)) return [];
      return [{ annot, fieldName: fields.get(annot), pageNumber: index + 1, noRotate: Boolean(page.getRotation().angle && flags & 16) }];
    });
  });
  return (replaced: ReadonlySet<PDFDict>, states: ReadonlyMap<PDFDict, PDFName>) => targets.flatMap(({ annot, fieldName, pageNumber, noRotate }) => {
    try {
      if (noRotate) throw new Error('unflattenable-widget');
      // Text planning has already validated the rectangle that installAppearance uses for its new BBox.
      if (replaced.has(annot)) annot.lookupMaybe(key('AP'), PDFDict);
      else printWidgetPlacement(annot, states.get(annot));
      return [];
    } catch {
      return [{ fieldName, pageNumbers: [pageNumber] }];
    }
  });
}

function flattenWidgets(doc: PDFDocument) {
  for (const page of doc.getPages()) {
    const annots = page.node.Annots();
    if (!annots) continue;
    const paint: PDFOperator[] = [];
    const removed: number[] = [];
    for (let index = 0; index < annots.size(); index++) {
      const annot = annots.lookup(index, PDFDict);
      if (annot.lookupMaybe(key('Subtype'), PDFName) !== key('Widget')) continue;
      removed.push(index);
      const flags = widgetFlags(annot);
      if (flags & (1 | 2 | 32)) continue;
      if (page.getRotation().angle && flags & 16) throw new Error('unflattenable-widget');
      const { stream, ref, matrix } = printWidgetPlacement(annot);
      const resource = page.node.newXObject('ArabiFormWidget', ref instanceof PDFRef ? ref : doc.context.register(stream));
      paint.push(PDFOperator.of(Op.PushGraphicsState),
        PDFOperator.of(Op.ConcatTransformationMatrix, matrix.map(number)),
        PDFOperator.of(Op.DrawObject, [resource]), PDFOperator.of(Op.PopGraphicsState));
    }
    if (paint.length) page.node.addContentStream(doc.context.register(doc.context.contentStream(paint)));
    for (const index of removed.reverse()) annots.remove(index);
  }
  doc.catalog.delete(key('AcroForm'));
}

async function appendPages(target: PDFDocument, source: PDFDocument) {
  const pages = await target.copyPages(source, source.getPageIndices());
  for (const page of pages) target.addPage(page);
  return pages;
}

export async function appendFlattenedForm(target: PDFDocument, bytes: Uint8Array) {
  const { doc } = await openTemplate(bytes);
  flattenWidgets(doc);
  return (await appendPages(target, doc)).length;
}

export async function createMergedPdf(
  rows: readonly ExportRow[], onProgress?: ExportProgress, cover?: MergeCoverOptions, watermark?: PrintWatermarkOptions, qrStamp?: QrPrintRequest,
  imposition: Imposition = '1-up', approvalSeal?: PrintApprovalSealOptions, fourUp?: FourUpOptions, colorMode?: ColorMode,
): Promise<Uint8Array> {
  return (await createMergedPrint(rows, onProgress, cover, watermark, qrStamp, imposition, approvalSeal, fourUp, colorMode)).bytes;
}

export async function createMergedPrint(
  rows: readonly ExportRow[], onProgress?: ExportProgress, cover?: MergeCoverOptions, watermark?: PrintWatermarkOptions, qrStamp?: QrPrintRequest,
  imposition: Imposition = '1-up', approvalSeal?: PrintApprovalSealOptions, fourUp?: FourUpOptions, colorMode?: ColorMode,
) {
  if (!rows.length) throw new Error('empty-export');
  if (!isImposition(imposition)) throw new Error('invalid-imposition');
  const options = fourUpOptionsFor(imposition, fourUp);
  return buildMergedPdf(rows, onProgress, cover, await getPrintStamp(watermark, colorMode), await getQrStamp(qrStamp, rows.length),
    imposition, await getApprovalSeal(approvalSeal, colorMode), options, colorMode);
}

type SplitPrintGroup = OutputGroup & { rows: readonly GeneratedPdfExportRow[]; cover?: MergeCoverOptions };

export async function createSplitMergedZip(
  groups: readonly SplitPrintGroup[], sources: CustodySources, scope: ExportScope, groupByColumn: string, onProgress?: ExportProgress,
  watermark?: PrintWatermarkOptions, qrStamp?: QrPrintRequest, imposition: Imposition = '1-up', qrRecords?: readonly CustodyQrRecord[],
  approvalSeal?: PrintApprovalSealOptions, fourUp?: FourUpOptions, redactedFields?: string[], colorMode?: ColorMode,
) {
  if (!groups.length) throw new Error('empty-export');
  if (!isImposition(imposition)) throw new Error('invalid-imposition');
  const options = fourUpOptionsFor(imposition, fourUp);
  const paths = groups.map(({ folder }) => `${folder}-merged.pdf`);
  const zip = openZip([...paths, SPLIT_CUSTODY_PATH], undefined, true, 'split');
  const total = scope.selectedRowNumbers.length;
  if (qrRecords && (qrRecords.length !== total || qrRecords.some(({ rowNumber, payload }, index) =>
    rowNumber !== scope.selectedRowNumbers[index] || payload !== qrStamp?.payloads[index]))) {
    throw new Error('qr-stamp-invalid-settings');
  }
  const qr = await getQrStamp(qrStamp, total);
  const stamp = await getPrintStamp(watermark, colorMode);
  const seal = await getApprovalSeal(approvalSeal, colorMode);
  const qrIndices = new Map(scope.selectedRowNumbers.map((number, index) => [number, index]));
  const entries: GroupedCustodyEntry[] = [];
  let completed = 0;
  onProgress?.(completed, total);
  for (const [index, { groupValue, folder, rowNumbers, rows, cover }] of groups.entries()) {
    const filename = paths[index]!;
    const { bytes } = await buildMergedPdf(rows, (count) => { if (count) onProgress?.(completed + count, total); }, cover, stamp,
      qr && ((pages, ordinal) => qr(pages, qrIndices.get(rowNumbers[ordinal]!)!)), imposition, seal, options, colorMode);
    entries.push({ groupValue, folder, zipPath: filename, rowNumbers, filename, sha256: await sha256(bytes), bytes: bytes.byteLength });
    zip.add(bytes);
    completed += rows.length;
  }
  const proof = createMonochromeProof(colorMode, { qr: !!qr, seal: !!seal, watermark: stamp?.opacity, coverRule: groups.some(({ cover }) => !!cover),
    trimMarks: imposition !== '1-up', centerCutGuides: options?.centerCutGuides });
  const receipt = createCustodyManifest(sources, { groupByColumn, groups: entries, qrRecords, redactedFields, ...proof }, scope);
  zip.add(new TextEncoder().encode(receipt));
  return { bytes: zip.finish(), groupByColumn, groups: entries, ...proof, ...(qrRecords && { qrRecords }), ...(redactedFields && { redactedFields }) };
}

async function buildMergedPdf(
  rows: readonly ExportRow[], onProgress?: ExportProgress, cover?: MergeCoverOptions, stamp?: PrintStamp, qr?: QrStamp,
  imposition: Imposition = '1-up', seal?: ApprovalSeal, fourUp?: FourUpOptions, colorMode?: ColorMode,
) {
  let merged = await PDFDocument.create({ updateMetadata: false });
  const recordGeometry: TemplateMetadata['pages'] = [];
  const coverEntries: { filename: string; pageCount: number }[] = [];
  const stampQr: (() => void)[] = [];
  const sealMatrices: ReturnType<ApprovalSeal['layout']> = [];
  onProgress?.(0, rows.length);
  for (const [index, row] of rows.entries()) {
    const { doc: source, pages: geometry } = await openTemplate('pdfBytes' in row ? row.pdfBytes : await row.getPdfBytes());
    const sourcePages = source.getPages();
    if (imposition !== '1-up' && sourcePages.length !== 1) throw new Error('imposition-requires-single-page');
    const layoutQr = qr?.(sourcePages, index);
    if (seal) sealMatrices.push(...seal.layout(sourcePages, layoutQr?.footprints));
    flattenWidgets(source);
    if (imposition !== '1-up') {
      if (hasUnsupportedPrintAnnotation(sourcePages[0]!)) throw new Error('imposition-unsupported-print-annotation');
      recordGeometry.push(geometry[0]!);
    }
    const pages = await appendPages(merged, source);
    if (layoutQr) stampQr.push(() => layoutQr.paint(pages));
    if (cover) coverEntries.push({ filename: row.filename, pageCount: sourcePages.length });
    onProgress?.(index + 1, rows.length);
  }
  await stamp?.paint(merged);
  await seal?.paint(merged, sealMatrices);
  stampQr.forEach((paint) => paint());
  let recordScales: number[] | undefined;
  if (imposition !== '1-up') {
    const { imposeRecordPages } = await import('./imposition');
    const imposed = await imposeRecordPages(merged, recordGeometry, imposition, fourUp);
    merged = imposed.doc;
    recordScales = imposed.recordScales;
  }
  const coverPages = cover ? await prependMergeCover(merged, coverEntries, cover, imposition, fourUp, colorMode) : 0;
  const proof = createMonochromeProof(colorMode, { qr: !!qr, seal: !!seal, watermark: stamp?.opacity, coverRule: coverPages > 0,
    trimMarks: imposition !== '1-up', centerCutGuides: fourUp?.centerCutGuides });
  return { bytes: await merged.save({ updateFieldAppearances: false }), pageCount: merged.getPageCount(), coverPages, recordScales, ...proof };
}

export function createAudit(rows: readonly AuditRow[], scope?: ExportScope, options?: {
  schemaEnabled?: boolean; lookupJoin?: LookupJoinAudit;
}): { json: string; csv: string } {
  const lookupJoin = options?.lookupJoin;
  let included = rows;
  if (scope?.exportScope === 'selected-subset') {
    const selected = new Set(scope.selectedRowNumbers);
    included = rows.filter(({ rowNumber, status }) => status === 'pass' && selected.has(rowNumber));
    if (!included.length) throw new Error('empty-export');
  }
  const grouped = included.some(({ zipPath }) => zipPath !== undefined);
  const hasRules = included.some(({ ruleApplied }) => ruleApplied !== undefined);
  const hasSchema = options?.schemaEnabled || included.some(({ schemaDiagnostics }) => schemaDiagnostics?.length);
  const hasArchivePaths = included.some(({ pathSanitizations }) => pathSanitizations !== undefined);
  const ordered = included.map(({ rowNumber, filename, status, diagnostics, fontSizes, zipPath, ruleApplied, schemaDiagnostics, pathSanitizations }) => ({
    rowNumber, filename, status,
    diagnostics: diagnostics.map(({ pageNumbers, ...issue }) => issue.ruleIndex === undefined ? issue : { ...issue, pageNumbers }),
    fontSizes: Object.fromEntries(Object.keys(fontSizes).sort().map((field) => [field, fontSizes[field]])),
    ...(zipPath !== undefined && { zipPath }),
    ...(hasRules && { ruleApplied: ruleApplied ?? [] }),
    ...(hasSchema && { schemaDiagnostics: schemaDiagnostics ?? [] }),
    ...(hasArchivePaths && { pathSanitizations: pathSanitizations ?? [] }),
  }));
  const fields = ['rowNumber', 'filename', 'status', 'diagnostics', 'fontSizes'];
  if (grouped) fields.push('zipPath');
  if (hasRules) fields.push('ruleApplied');
  if (hasSchema) fields.push('schemaDiagnostics');
  if (hasArchivePaths) fields.push('pathSanitizations');
  if (lookupJoin) fields.push('unmatchedKeysCount');
  const data = ordered.map(({ rowNumber, filename, status, diagnostics, fontSizes, zipPath, ruleApplied, schemaDiagnostics, pathSanitizations }) => [rowNumber,
    ...[filename, status, JSON.stringify(diagnostics), JSON.stringify(fontSizes), ...(grouped ? [zipPath ?? ''] : []),
      ...(hasRules ? [JSON.stringify(ruleApplied)] : []), ...(hasSchema ? [JSON.stringify(schemaDiagnostics)] : []),
      ...(hasArchivePaths ? [JSON.stringify(pathSanitizations)] : [])].map(escapeSpreadsheetCell),
    ...(lookupJoin ? [lookupJoin.unmatchedKeysCount] : [])]);
  return { json: `${JSON.stringify(lookupJoin ? { lookupJoin, rows: ordered } : ordered, null, 2)}\n`, csv: `${Papa.unparse({ fields, data })}\r\n` };
}
