import { createShaper, fitText, textInputDiagnostic, type Placement } from '../pdf/shaping';
import { formatCents, ITEM_CODE, statementIssue, type StatementDocument, type StatementIssue, type StatementItem } from './data';

export const STATEMENT_PAGE_SIZE = [595.28, 841.89] as const;
const MARGIN = 36;
const TABLE_WIDTH = STATEMENT_PAGE_SIZE[0] - 2 * MARGIN;
const TABLE_TOP = 671;
const TABLE_BOTTOM = 127;
const DETAIL_HEIGHT = 26;
const FIELD_PADDING = 4;
const INK_INSET = 0.75;
const COLUMNS = [
  ['#', 'رقم', 24], ['Description', 'الوصف', TABLE_WIDTH - 321],
  ['Item Code', 'رمز الصنف', 52], ['Qty', 'الكمية', 55], ['Unit Price', 'سعر الوحدة', 65],
  ['VAT %', 'الضريبة %', 53], ['Line Total', 'إجمالي البند', 72],
] as const;
const COLUMN_LEFTS = COLUMNS.map((_, index) => MARGIN + COLUMNS.slice(0, index).reduce((left, column) => left + column[2], 0));
const ROW_FIELDS = ['Description', 'Description', ITEM_CODE, 'Qty', 'Unit Price', 'VAT %', 'Qty'] as const;

type Shaper = ReturnType<typeof createShaper>;
type Alignment = 'auto' | 'ltr' | 'rtl' | 'center';
type IssueDetails = Omit<StatementIssue, 'code' | 'message'>;
export interface StatementRect { x: number; y: number; width: number; height: number }
export interface StatementText { value: string; rect: StatementRect; placement: Placement }
interface StatementRowLayout {
  item: StatementItem;
  height: number;
  cells: { value: string; placement: Placement }[];
}
export interface StatementPage {
  texts: StatementText[];
  rules: { y: number; x: number; width: number; strong?: boolean }[];
  sourceRowNumbers: number[];
}

class StatementLayoutError extends Error {
  constructor(readonly issue: StatementIssue) { super(issue.message); }
}

function fit(shaper: Shaper, value: string, width: number, height: number, max: number, alignment: Alignment,
  details?: IssueDetails, multiline = false): Placement {
  if (value.length > 2048) throw new StatementLayoutError(statementIssue('text-overflow', details));
  const diagnostic = textInputDiagnostic(value);
  if (diagnostic) throw new StatementLayoutError(statementIssue(diagnostic, details));
  const result = fitText(shaper, value, multiline, {
    innerWidth: width - 2 * INK_INSET, innerHeight: height - 2 * INK_INSET, padding: INK_INSET,
    min: Math.min(max, 8), max, alignOverride: alignment,
  });
  if ('code' in result) throw new StatementLayoutError(statementIssue(
    result.code === 'unsupported-glyph' || result.code === 'missing-glyphs' ? 'unsupported-glyph' : 'text-overflow', details));
  return result;
}

function measuredInk(placement: Placement) {
  return placement.lines.reduce(({ top, bottom }, { line, baseline }) => ({
    top: Math.max(top, baseline + line.bounds.maxY * placement.size),
    bottom: Math.min(bottom, baseline + line.bounds.minY * placement.size),
  }), { top: -Infinity, bottom: Infinity });
}

function layoutRow(shaper: Shaper, item: StatementItem, index: number, documentId: string): StatementRowLayout {
  const values = [String(index + 1), item.description, item.itemCode, item.qty,
    formatCents(item.unitPriceCents), item.vatPercent + '%', formatCents(item.lineGrossCents)];
  const cells = values.map((value, column) => {
    const description = column === 1;
    const placement = fit(shaper, value, COLUMNS[column]![2] - 2 * FIELD_PADDING, description ? 96 : 22,
      10, description || column === 2 ? 'auto' : column === 0 ? 'center' : 'rtl',
      { column: ROW_FIELDS[column], documentId, sourceRowNumber: item.sourceRowNumber }, description);
    return { value, placement };
  });
  const { top, bottom } = measuredInk(cells[1]!.placement);
  return { item, height: Math.max(28, Math.ceil(top - bottom) + 2 * FIELD_PADDING + 2), cells };
}

export function paginateStatementRows<T extends { height: number }>(rows: readonly T[]): T[][] {
  const pages: T[][] = [];
  let page: T[] = [];
  let remaining = TABLE_TOP - TABLE_BOTTOM;
  for (const row of rows) {
    if (row.height > remaining) {
      pages.push(page);
      page = [];
      remaining = TABLE_TOP - TABLE_BOTTOM;
    }
    page.push(row);
    remaining -= row.height;
  }
  if (page.length) pages.push(page);
  return pages;
}

export function layoutStatement(
  shaper: Shaper, document: StatementDocument, groupKey: string, currencyColumn: string,
): { pages: StatementPage[] } | { issue: StatementIssue } {
  const { documentId, recipientName, currency, issueDate, items, subtotalCents, vatTotalCents, grandTotalCents } = document;
  const parent = { documentId, sourceRowNumber: items[0]!.sourceRowNumber };
  try {
    const rows = paginateStatementRows(items.map((item, index) => layoutRow(shaper, item, index, documentId)));
    const texts: StatementText[] = [];
    const add = (value: string, x: number, y: number, width: number, height: number, size: number, align: Alignment, details?: IssueDetails) => {
      texts.push({ value, rect: { x, y, width, height }, placement: fit(shaper, value, width, height, size, align, details) });
    };
    const paired = (en: string, ar: string, y: number, height: number, size: number) => {
      add(en, MARGIN, y, TABLE_WIDTH / 2 - 5, height, size, 'ltr');
      add(ar, MARGIN + TABLE_WIDTH / 2 + 5, y, TABLE_WIDTH / 2 - 5, height, size, 'rtl');
    };
    paired('Itemized Statement', 'كشف حساب مفصل', 774, 28, 23);
    let detailX = MARGIN;
    for (const [en, ar, value, width, column] of [
      ['Document ID', 'رقم المستند', documentId, 112, groupKey],
      ['Recipient', 'المستلم', recipientName, TABLE_WIDTH - 306, 'RecipientName'],
      ['Issue Date', 'تاريخ الإصدار', issueDate, 118, 'IssueDate'],
      ['Currency', 'العملة', currency, 76, currencyColumn],
    ] as const) {
      add(en, detailX, 750, width - 10, 13, 9, 'ltr');
      add(ar, detailX, 736, width - 10, 13, 11, 'ltr');
      add(value, detailX, 710, width - 10, DETAIL_HEIGHT, 12, 'auto', { ...parent, column });
      detailX += width;
    }
    for (const [index, [en, ar, width]] of COLUMNS.entries()) {
      const left = COLUMN_LEFTS[index]! + FIELD_PADDING;
      add(en, left, 687, width - 2 * FIELD_PADDING, 13, 9, 'center');
      add(ar, left, 674, width - 2 * FIELD_PADDING, 13, 11, 'center');
    }
    const common = [...texts];
    const pages = rows.map((pageRows, pageIndex) => {
      texts.length = 0;
      const rules: StatementPage['rules'] = [{ x: MARGIN, y: 704, width: TABLE_WIDTH, strong: true },
        { x: MARGIN, y: TABLE_TOP, width: TABLE_WIDTH, strong: true }, { x: MARGIN, y: 54, width: TABLE_WIDTH }];
      let top = TABLE_TOP;
      for (const { height, cells } of pageRows) {
        const bottom = top - height;
        for (const [index, { value, placement }] of cells.entries()) {
          if (!value) continue;
          const { top: inkTop, bottom: inkBottom } = measuredInk(placement);
          const rect = { x: COLUMN_LEFTS[index]! + FIELD_PADDING, y: bottom + FIELD_PADDING,
            width: COLUMNS[index]![2] - 2 * FIELD_PADDING, height: height - 2 * FIELD_PADDING };
          const centerOffset = (rect.height - inkTop - inkBottom) / 2;
          texts.push({ value, rect, placement: { size: placement.size,
            lines: placement.lines.map((line) => ({ ...line, baseline: line.baseline + centerOffset })) } });
        }
        rules.push({ x: MARGIN, y: bottom, width: TABLE_WIDTH });
        top = bottom;
      }
      if (pageIndex === rows.length - 1) {
        const totalsTop = Math.max(TABLE_BOTTOM, top);
        rules.push({ x: MARGIN, y: totalsTop - 5, width: TABLE_WIDTH, strong: true });
        for (const [index, [en, ar, cents]] of ([
          ['Subtotal', 'المجموع الفرعي', subtotalCents], ['VAT Total', 'إجمالي الضريبة', vatTotalCents],
          ['Grand Total', 'الإجمالي النهائي', grandTotalCents],
        ] as const).entries()) {
          const y = totalsTop - 25 - 18 * index;
          add(en, MARGIN + 4, y, 110, 15, 10, 'ltr');
          add(ar, MARGIN + 116, y, 110, 15, 12, 'rtl');
          add(currency + ' ' + formatCents(cents), MARGIN + 232, y, TABLE_WIDTH - 236, 15, 11, 'rtl', parent);
        }
      }
      paired(`Page ${pageIndex + 1} of ${rows.length}`, `صفحة ${pageIndex + 1} من ${rows.length}`, 33, 15, 10);
      return { texts: [...common, ...texts], rules, sourceRowNumbers: pageRows.map(({ item }) => item.sourceRowNumber) };
    });
    return { pages };
  } catch (error) {
    if (!(error instanceof StatementLayoutError)) throw error;
    return { issue: error.issue };
  }
}
