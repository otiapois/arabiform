import assert from 'node:assert/strict';
import fc from 'fast-check';
import { createShaper } from '../../src/core/pdf/shaping';
import type { RosterRow, RosterSheet } from '../../src/core/roster';
import { prepareStatements, STATEMENT_CURRENCY_COLUMN, STATEMENT_GROUP_KEY } from '../../src/core/statement/data';
import { layoutStatement } from '../../src/core/statement/layout';

const descriptions = [
  'Short Latin description', 'مُحَمَّد سَالِم — Part A 00123', 'Ledger B — دَفْتَر دِرَاسِيّ',
  'A deliberately longer bilingual entry with مُلْصَقَات and a batch code that wraps over multiple ink-safe lines',
  'فَاتُورَة مُفَصَّلَة \nMixed-script continuation B 00007',
];
const headers = ['Document ID', 'RecipientName', 'Currency', 'IssueDate', 'Description', 'Qty', 'Unit Price', 'VAT %', 'Item Code'];
const sheet = (rows: RosterRow[]): RosterSheet => ({ name: 'CSV', headers, rows });
const row = (sourceRowNumber: number, values: Record<string, string>): RosterRow => ({ warnings: [], sourceRowNumber, values: {
  'Document ID': '00123', RecipientName: 'لَيْلَى Salem', Currency: 'SAR', IssueDate: '2026-09-01',
  Description: descriptions[0]!, Qty: '1', 'Unit Price': '1.00', 'VAT %': '0', 'Item Code': '00007', ...values,
} });

function decimal(value: number, scale: number) {
  const digits = String(value).padStart(scale + 1, '0');
  return digits.slice(0, -scale) + '.' + digits.slice(-scale);
}

// Quotient and remainder oracle, independently evaluated at the caller's fixed input scales.
function rounded(whole: bigint, denominator: bigint) {
  return whole / denominator + (whole % denominator >= (denominator + 1n) / 2n ? 1n : 0n);
}

export const statementArithmeticProperty = (getShaper: () => ReturnType<typeof createShaper>) => fc.asyncProperty(
  fc.integer({ min: 1, max: 40 }).chain((length) => fc.array(fc.record({
    qty: fc.integer({ min: 0, max: 10_000 }), price: fc.integer({ min: 0, max: 99_999 }),
    vat: fc.integer({ min: 0, max: 40_000 }), description: fc.integer({ min: 0, max: descriptions.length - 1 }),
  }), { minLength: length, maxLength: length })),
  fc.integer({ min: 2, max: 70_000 }),
  async (amounts, start) => {
    const rows = amounts.map(({ qty, price, vat, description }, index) => row(start + 2 * index, {
      Qty: decimal(qty, 3), 'Unit Price': decimal(price, 2), 'VAT %': decimal(vat, 3),
      Description: descriptions[description]!, 'Item Code': String(index + 1).padStart(5, '0'),
    }));
    const prepared = prepareStatements(sheet(rows));
    assert(prepared.status === 'ready');
    const [statement] = prepared.documents;
    assert(statement);
    let totalNet = 0n;
    let totalVat = 0n;
    for (const [{ qty, price, vat }, item] of amounts.map((amount, index) => [amount, statement.items[index]!] as const)) {
      const net = rounded(BigInt(qty) * BigInt(price), 1_000n);
      const tax = rounded(net * BigInt(vat), 100_000n);
      assert.deepEqual([item.lineNetCents, item.lineVatCents, item.lineGrossCents], [net, tax, net + tax]);
      totalNet += net;
      totalVat += tax;
    }
    assert.deepEqual([statement.subtotalCents, statement.vatTotalCents, statement.grandTotalCents], [totalNet, totalVat, totalNet + totalVat]);
    const layout = layoutStatement(getShaper(), statement, STATEMENT_GROUP_KEY, STATEMENT_CURRENCY_COLUMN);
    assert('pages' in layout, JSON.stringify('issue' in layout ? layout.issue : null));
    assert.deepEqual(layout.pages.flatMap(({ sourceRowNumbers }) => sourceRowNumbers), rows.map(({ sourceRowNumber }) => sourceRowNumber));
    for (const [index, page] of layout.pages.entries()) {
      assert(page.sourceRowNumbers.length > 0);
      assert.deepEqual(page.texts.slice(-2).map(({ value }) => value),
        [`Page ${index + 1} of ${layout.pages.length}`, `صفحة ${index + 1} من ${layout.pages.length}`]);
      const epsilon = 1e-6;
      for (const { rect, placement: { size, lines } } of page.texts) {
        for (const { line, origin, baseline } of lines) {
          if (!line.painted) continue;
          assert(origin + line.inkX[0] * size > -epsilon && origin + line.inkX[1] * size < rect.width + epsilon);
          assert(baseline + line.bounds.minY * size > -epsilon && baseline + line.bounds.maxY * size < rect.height + epsilon);
        }
      }
    }
  },
);

export const statementConflictProperty = fc.asyncProperty(
  fc.integer({ min: 2, max: 90_000 }), fc.integer({ min: 0, max: 37 }),
  fc.constantFrom(['RecipientName', 'لَيْلَى Salem '] as const, ['IssueDate', '2026-09-02'] as const, ['Currency', 'USD'] as const),
  async (start, goodRows, [column, value]) => {
    const rows = [row(start, { 'Document ID': '00007' }), row(start + 1, {})];
    for (let index = 0; index < goodRows; index++) rows.push(row(start + 3 + 2 * index, {}));
    const last = start + 111;
    rows.push(row(last, { [column]: value }));
    const prepared = prepareStatements(sheet(rows));
    assert(prepared.status === 'blocked');
    assert.equal(prepared.issues.length, 1);
    assert.deepEqual([prepared.issues[0]?.code, prepared.issues[0]?.column, prepared.issues[0]?.sourceRowNumber,
      prepared.issues[0]?.relatedSourceRowNumber], ['metadata-conflict', column, last, start + 1]);
  },
);
