import fontkit from '@pdf-lib/fontkit';
import { grayscale, PDFDocument, PDFName, rgb, setFillingGrayscaleColor, setFillingRgbColor, type PDFOperator } from 'pdf-lib';
import { sha256 } from '../audit/custody';
import { appendPositionedText } from '../pdf/appearances';
import { createZip } from '../pdf/exports';
import { PRINT_GRAY } from '../pdf/monochrome';
import { prepareSealHarfBuzz } from '../pdf/seal-harfbuzz';
import { createShaper, type FontBytes } from '../pdf/shaping';
import { inspectRosterWorkbook, readRoster, type RosterSheet } from '../roster';
import { planFilenames } from '../roster/filenames';
import { DECIMAL_COLUMNS, ITEM_CODE, prepareStatements, STATEMENT_CURRENCY_COLUMN, STATEMENT_GROUP_KEY,
  statementIssue, type StatementIssue } from './data';
import { layoutStatement, STATEMENT_PAGE_SIZE, type StatementPage } from './layout';

export { STATEMENT_CURRENCIES, type StatementIssue, type StatementIssueCode } from './data';
export const STATEMENT_ZIP_FILENAME = 'arabiform-statements.zip';
export const STATEMENT_MERGED_FILENAME = 'arabiform-statements-merged.pdf';
export const STATEMENT_MANIFEST_FILENAME = 'statement-custody-manifest.json';

export interface StatementPackInput {
  roster: Uint8Array;
  rosterName: string;
  sheetName?: string;
  fonts: FontBytes;
  groupKey?: string;
  currencyColumn?: string;
  monochromePrint?: boolean;
}

interface StatementDocumentSummary {
  documentId: string;
  recipientName: string;
  currency: string;
  issueDate: string;
  pageCount: number;
  itemCount: number;
  filename: string;
  subtotalCents: string;
  vatTotalCents: string;
  grandTotalCents: string;
}

export interface StatementPdf extends StatementDocumentSummary { bytes: Uint8Array }

interface StatementDocumentCustody extends StatementDocumentSummary {
  bytes: number;
  sha256: string;
  sourceRowNumbers: number[];
  firstMergedPage: number;
  lastMergedPage: number;
}

export interface StatementManifest {
  version: 1;
  kind: 'arabiform-statement-pack';
  sources: { rosterName: string; rosterSha256: string; sheetName?: string };
  groupKey: string;
  currencyColumn: string;
  colorSpace: 'DeviceGray' | 'DeviceRGB';
  documents: StatementDocumentCustody[];
  mergedPdf: { filename: string; bytes: number; sha256: string; pageCount: number };
}

type StatementBlocked = { status: 'blocked'; issues: StatementIssue[] };
interface StatementReady {
  status: 'ready';
  documents: StatementPdf[];
  zipBytes: Uint8Array;
  mergedPdfBytes: Uint8Array;
  manifest: StatementManifest;
  manifestJson: string;
}

export type StatementPack = StatementReady | StatementBlocked;

async function render(pages: StatementPage[], fonts: FontBytes, monochrome: boolean | undefined) {
  const pdf = await PDFDocument.create({ updateMetadata: false });
  pdf.setTitle('ArabiForm Itemized Statement');
  pdf.registerFontkit(fontkit);
  const [arabic, latin] = await Promise.all([
    pdf.embedFont(fonts.arabic, { subset: false, customName: 'NotoNaskhArabic-Regular' }),
    pdf.embedFont(fonts.latin, { subset: false, customName: 'NotoSans-Regular' }),
  ]);
  const resources = { arabic: { name: 'StatementArabic', ref: arabic.ref }, latin: { name: 'StatementLatin', ref: latin.ref } };
  for (const { texts, rules } of pages) {
    const page = pdf.addPage([...STATEMENT_PAGE_SIZE]);
    for (const { name, ref } of Object.values(resources)) page.node.setFontDictionary(PDFName.of(name), ref);
    for (const { y, x, width, strong } of rules) {
      page.drawLine({ start: { x, y }, end: { x: x + width, y },
        thickness: strong ? 0.85 : 0.35,
        color: monochrome ? grayscale(PRINT_GRAY.text) : strong ? rgb(0.13, 0.35, 0.30) : rgb(0.68, 0.76, 0.73) });
    }
    const operators: PDFOperator[] = [monochrome ? setFillingGrayscaleColor(PRINT_GRAY.text) : setFillingRgbColor(0.09, 0.15, 0.14)];
    for (const { value, rect, placement } of texts) {
      const lines = placement.lines.map((line) => ({ ...line, origin: line.origin + rect.x, baseline: line.baseline + rect.y }));
      appendPositionedText(operators, value, lines, placement.size, (family) => resources[family === 'arabic' ? 'arabic' : 'latin']);
    }
    page.pushOperators(...operators);
  }
  return pdf;
}

export async function createStatementPack(input: StatementPackInput): Promise<StatementPack> {
  const { roster, rosterName, sheetName, fonts, groupKey = STATEMENT_GROUP_KEY, currencyColumn = STATEMENT_CURRENCY_COLUMN,
    monochromePrint } = input;
  const xlsx = /\.xlsx$/i.test(rosterName);
  if (!xlsx && !/\.csv$/i.test(rosterName)) return { status: 'blocked', issues: [statementIssue('unsupported-roster')] };
  let sheet: RosterSheet;
  try {
    if (xlsx) {
      const workbook = inspectRosterWorkbook(roster, { exactHeaders: true,
        identifierColumns: new Set([groupKey, ITEM_CODE]), decimalColumns: new Set(DECIMAL_COLUMNS) });
      if (sheetName === undefined && workbook.sheetNames.length > 1) return { status: 'blocked', issues: [statementIssue('sheet-required')] };
      if (sheetName !== undefined && !workbook.sheetNames.includes(sheetName)) return { status: 'blocked', issues: [statementIssue('unknown-sheet')] };
      sheet = workbook.readSheet(sheetName);
    } else {
      if (sheetName !== undefined) return { status: 'blocked', issues: [statementIssue('unknown-sheet')] };
      [sheet] = (await readRoster(roster, rosterName, { exactHeaders: true })).sheets as [RosterSheet];
    }
  } catch {
    return { status: 'blocked', issues: [statementIssue('invalid-roster')] };
  }
  const prepared = prepareStatements(sheet, groupKey, currencyColumn);
  if (prepared.status === 'blocked') return prepared;
  try {
    const shaper = createShaper(fonts, 'auto', undefined, await prepareSealHarfBuzz(fonts));
    const layouts = prepared.documents.map((document) => layoutStatement(shaper, document, groupKey, currencyColumn));
    const issues = layouts.flatMap((layout) => 'issue' in layout ? [layout.issue] : []);
    if (issues.length) return { status: 'blocked', issues };
    const filenames = planFilenames(prepared.documents.map(({ documentId }) => ({ id: documentId })), '{{id}}.pdf');
    const documents: StatementPdf[] = [];
    const custody: StatementDocumentCustody[] = [];
    const merged = await PDFDocument.create({ updateMetadata: false });
    merged.setTitle('ArabiForm Merged Itemized Statements');
    for (const [index, document] of prepared.documents.entries()) {
      const layout = layouts[index]!;
      if ('issue' in layout) return { status: 'blocked', issues: [layout.issue] };
      const { pages } = layout;
      const pdf = await render(pages, fonts, monochromePrint);
      const bytes = await pdf.save({ updateFieldAppearances: false });
      const { documentId, recipientName, currency, issueDate, items, subtotalCents, vatTotalCents, grandTotalCents } = document;
      const summary = { documentId, recipientName, currency, issueDate, itemCount: items.length, pageCount: pages.length,
        filename: filenames[index]!.filename, subtotalCents: String(subtotalCents), vatTotalCents: String(vatTotalCents), grandTotalCents: String(grandTotalCents) };
      const firstMergedPage = merged.getPageCount() + 1;
      for (const page of await merged.copyPages(pdf, pdf.getPageIndices())) merged.addPage(page);
      custody.push({ ...summary, bytes: bytes.length, sha256: await sha256(bytes),
        sourceRowNumbers: items.map(({ sourceRowNumber }) => sourceRowNumber),
        firstMergedPage, lastMergedPage: merged.getPageCount() });
      documents.push({ ...summary, bytes });
    }
    const mergedPdfBytes = await merged.save({ updateFieldAppearances: false });
    const zipBytes = createZip(documents.map(({ filename, bytes }) => ({ filename, pdfBytes: bytes })));
    const manifest: StatementManifest = {
      version: 1, kind: 'arabiform-statement-pack', groupKey, currencyColumn,
      colorSpace: monochromePrint ? 'DeviceGray' : 'DeviceRGB',
      sources: { rosterName, rosterSha256: await sha256(roster), ...(xlsx && { sheetName: sheet.name }) },
      documents: custody,
      mergedPdf: { filename: STATEMENT_MERGED_FILENAME, bytes: mergedPdfBytes.length,
        pageCount: merged.getPageCount(), sha256: await sha256(mergedPdfBytes) },
    };
    return { status: 'ready', documents, mergedPdfBytes, zipBytes, manifest, manifestJson: JSON.stringify(manifest, null, 2) + '\n' };
  } catch {
    return { status: 'blocked', issues: [statementIssue('pdf-render-failed')] };
  }
}
