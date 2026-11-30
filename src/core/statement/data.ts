import type { RosterSheet } from '../roster';

export const STATEMENT_GROUP_KEY = 'Document ID';
export const STATEMENT_CURRENCY_COLUMN = 'Currency';
export const ITEM_CODE = 'Item Code';
export const DECIMAL_COLUMNS = ['Qty', 'Unit Price', 'VAT %'] as const;
const PARENT_COLUMNS = ['RecipientName', 'IssueDate'] as const;
const MAX_ITEMS = 40;

// ISO 4217 List One (SIX). This feature uses two-minor-unit currencies only.
export const STATEMENT_CURRENCIES = ['AED', 'EGP', 'EUR', 'GBP', 'MAD', 'QAR', 'SAR', 'USD'] as const;
type Currency = (typeof STATEMENT_CURRENCIES)[number];
const currencies: ReadonlySet<string> = new Set(STATEMENT_CURRENCIES);
const decimalSyntax = /^(\d{1,24})(?:\.(\d{1,6}))?$/;
const issueMessages = {
  'unsupported-roster': 'Choose a CSV or XLSX roster.',
  'invalid-roster': 'Check the roster format and headers.',
  'sheet-required': 'Choose an exact visible worksheet name.',
  'unknown-sheet': 'The selected worksheet is unavailable.',
  'missing-column': 'The roster is missing a required exact header.',
  'invalid-columns': 'Choose distinct grouping and currency columns outside the remaining statement fields.',
  'empty-roster': 'Add at least one statement line.',
  'missing-value': 'Enter the required value.',
  'metadata-conflict': 'Parent metadata differs from the first row for this document.',
  'unsupported-currency': 'Use one of the supported two-minor-unit currency codes.',
  'invalid-qty': 'Use a nonnegative decimal quantity with up to six fractional digits.',
  'invalid-unit-price': 'Use a nonnegative decimal unit price with up to two fractional digits.',
  'invalid-vat': 'Use a nonnegative decimal rate in percentage points with up to six fractional digits.',
  'spreadsheet-value': 'Use an exact literal spreadsheet value in this column.',
  'too-many-items': 'A statement can contain up to 40 items.',
  'unsupported-glyph': 'The bundled fonts cannot display this value.',
  'unsupported-bidi': 'Remove unsupported direction or joining controls.',
  'text-overflow': 'The value does not fit inside the print layout.',
  'pdf-render-failed': 'The local statement PDF could not be generated.',
} as const;

export type StatementIssueCode = keyof typeof issueMessages;
export interface StatementIssue {
  code: StatementIssueCode;
  message: string;
  column?: string;
  documentId?: string;
  sourceRowNumber?: number;
  relatedSourceRowNumber?: number;
}

export function statementIssue(code: StatementIssueCode, details?: Omit<StatementIssue, 'code' | 'message'>): StatementIssue {
  return { code, message: issueMessages[code], ...details };
}

export interface StatementItem {
  sourceRowNumber: number;
  description: string;
  itemCode: string;
  qty: string;
  unitPriceCents: bigint;
  vatPercent: string;
  lineNetCents: bigint;
  lineVatCents: bigint;
  lineGrossCents: bigint;
}

export interface StatementDocument {
  documentId: string;
  recipientName: string;
  currency: Currency;
  issueDate: string;
  items: StatementItem[];
  subtotalCents: bigint;
  vatTotalCents: bigint;
  grandTotalCents: bigint;
}

interface Decimal { numerator: bigint; divisor: bigint }

function readDecimal(value: string, scale: number): Decimal | undefined {
  const match = decimalSyntax.exec(value);
  if (!match || match[0] !== value) return undefined;
  const fractional = match[2] ?? '';
  if (fractional.length > scale) return undefined;
  return { numerator: BigInt(match[1]! + fractional), divisor: 10n ** BigInt(fractional.length) };
}

export function roundHalfUp(numerator: bigint, divisor: bigint): bigint {
  return (2n * numerator + divisor) / (2n * divisor);
}

export function formatCents(cents: bigint): string {
  return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
}

export function prepareStatements(
  sheet: RosterSheet, groupKey = STATEMENT_GROUP_KEY, currencyColumn = STATEMENT_CURRENCY_COLUMN,
): { status: 'ready'; documents: StatementDocument[] } | { status: 'blocked'; issues: StatementIssue[] } {
  const fields = [...PARENT_COLUMNS, 'Description', ...DECIMAL_COLUMNS];
  const required = [groupKey, currencyColumn, ...fields];
  if (new Set([...required, ITEM_CODE]).size !== required.length + 1) {
    return { status: 'blocked', issues: [statementIssue('invalid-columns')] };
  }
  const missing = required.filter((column) => !sheet.headers.includes(column));
  if (missing.length) return { status: 'blocked', issues: missing.map((column) => statementIssue('missing-column', { column })) };
  if (!sheet.rows.length) return { status: 'blocked', issues: [statementIssue('empty-roster')] };
  const recognized = new Set([...required, ITEM_CODE]);
  const groups = new Map<string, { document: StatementDocument; firstRow: number }>();
  const issues: StatementIssue[] = [];
  for (const [index, row] of sheet.rows.entries()) {
    const { values } = row;
    const sourceRowNumber = row.sourceRowNumber ?? index + 2;
    const documentId = values[groupKey]!;
    const currency = values[currencyColumn]!;
    const recipientName = values.RecipientName!;
    const issueDate = values.IssueDate!;
    const description = values.Description!;
    const qty = values.Qty!;
    const vatPercent = values['VAT %']!;
    const details = { sourceRowNumber, ...(documentId && { documentId }) };
    const before = issues.length;
    for (const warning of row.warnings) {
      if (recognized.has(warning.column)) issues.push(statementIssue('spreadsheet-value',
        { ...details, column: warning.column, sourceRowNumber: warning.source.row }));
    }
    if (issues.length > before) continue;
    for (const column of [groupKey, currencyColumn, ...PARENT_COLUMNS, 'Description']) {
      if (!values[column]!.trim()) issues.push(statementIssue('missing-value', { ...details, column }));
    }
    const quantity = readDecimal(qty, 6);
    const unitPrice = readDecimal(values['Unit Price']!, 2);
    const vat = readDecimal(vatPercent, 6);
    if (!quantity) issues.push(statementIssue('invalid-qty', { ...details, column: 'Qty' }));
    if (!unitPrice) issues.push(statementIssue('invalid-unit-price', { ...details, column: 'Unit Price' }));
    if (!vat) issues.push(statementIssue('invalid-vat', { ...details, column: 'VAT %' }));
    if (currency && !currencies.has(currency)) issues.push(statementIssue('unsupported-currency', { ...details, column: currencyColumn }));
    if (issues.length > before || !quantity || !unitPrice || !vat) continue;

    let group = groups.get(documentId);
    if (!group) {
      group = { firstRow: sourceRowNumber, document: { documentId, recipientName, currency: currency as Currency,
        issueDate, items: [], subtotalCents: 0n, vatTotalCents: 0n, grandTotalCents: 0n } };
      groups.set(documentId, group);
    }
    const { document, firstRow } = group;
    for (const [column, current, first] of [
      ['RecipientName', recipientName, document.recipientName], [currencyColumn, currency, document.currency], ['IssueDate', issueDate, document.issueDate],
    ] as const) {
      if (current !== first) issues.push(statementIssue('metadata-conflict', { ...details, column, relatedSourceRowNumber: firstRow }));
    }
    if (document.items.length >= MAX_ITEMS) issues.push(statementIssue('too-many-items', { ...details, column: groupKey }));
    if (issues.length > before) continue;

    const unitPriceCents = unitPrice.numerator * 100n / unitPrice.divisor;
    const lineNetCents = roundHalfUp(quantity.numerator * unitPriceCents, quantity.divisor);
    const lineVatCents = roundHalfUp(lineNetCents * vat.numerator, vat.divisor * 100n);
    const lineGrossCents = lineNetCents + lineVatCents;
    document.items.push({ sourceRowNumber, description, itemCode: values[ITEM_CODE] ?? '', qty, unitPriceCents, vatPercent,
      lineNetCents, lineVatCents, lineGrossCents });
    document.subtotalCents += lineNetCents;
    document.vatTotalCents += lineVatCents;
    document.grandTotalCents += lineGrossCents;
  }
  return issues.length ? { status: 'blocked', issues } : { status: 'ready', documents: [...groups.values()].map(({ document }) => document) };
}
