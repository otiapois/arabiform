import { formatCents } from '../statement/data';

export type CommercialErrorCode = 'invalid-template' | 'required-field' | 'invalid-text' | 'invalid-amount' |
  'invalid-currency' | 'amount-out-of-range' | 'invalid-quantity' | 'invalid-tax-rate' |
  'negative-net-pay' | 'invalid-certificate' | 'missing-cjk-font' | 'invalid-cjk-font' | 'missing-glyph' |
  'layout-overflow' | 'invalid-request' | 'fill-flagged' | 'unsupported-field' |
  'payroll-nationality' | 'payroll-currency' | 'wps-employee-id' | 'wps-national-id' |
  'wps-iban-format' | 'wps-iban-checksum' | 'wps-net-pay-mismatch';

export class CommercialError extends Error {
  constructor(readonly code: CommercialErrorCode, readonly field?: string, options?: ErrorOptions) {
    super(field ? `${code}: ${field}` : code, options);
    this.name = 'CommercialError';
  }
}

export const MAX_COMMERCIAL_CENTS = 99_999_999_999_999n;

export function decimalUnits(value: string | number, places: number, code: CommercialErrorCode, field?: string): bigint {
  if (typeof value !== 'string' && typeof value !== 'number') throw new CommercialError(code, field);
  const text = String(value).trim();
  const match = text.length <= 64 && /^([0-9]+)(?:\.([0-9]+))?$/u.exec(text);
  if (!match || (match[2]?.length ?? 0) > places) throw new CommercialError(code, field);
  return BigInt(match[1]! + (match[2] ?? '').padEnd(places, '0'));
}

export function assertCommercialCents(cents: bigint, field?: string): bigint {
  if (cents < 0n || cents > MAX_COMMERCIAL_CENTS) throw new CommercialError('amount-out-of-range', field);
  return cents;
}

export function parseCommercialCents(value: string, field?: string): bigint {
  if (typeof value !== 'string') throw new CommercialError('invalid-amount', field);
  return assertCommercialCents(decimalUnits(value, 2, 'invalid-amount', field), field);
}

export { formatCents as formatCommercialCents };
