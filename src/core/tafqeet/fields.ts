import type { FieldMetadata } from '../pdf/template';

type Field = Pick<FieldMetadata, 'kind' | 'name' | 'readOnly'>;

export const MENA_TAX_INVOICE_SUBJECT = 'ArabiForm MENA Starter Tax Invoice (15% sample)';
export const MENA_SALARY_PAYSLIP_SUBJECT = 'ArabiForm MENA Starter Salary Payslip';
export const TAFQEET_FIELD = '{{Tafqeet}}';
export const PAYROLL_COMPONENTS = ['Basic', 'Housing', 'Transport', 'GOSI', 'Deductions'] as const;
export const TAFQEET_INPUT_COLUMNS = ['Amount', 'Currency', 'Subtotal', ...PAYROLL_COMPONENTS] as const;

export function isTafqeetTarget(field: Field): boolean {
  return field.kind === 'text' && !field.readOnly && (field.name === 'Tafqeet' || field.name === TAFQEET_FIELD);
}

export function hasTafqeetTarget(fields: readonly Field[]): boolean {
  return fields.some(isTafqeetTarget);
}

export type TafqeetSourceRow = Partial<Record<typeof TAFQEET_INPUT_COLUMNS[number], string>>;

export function tafqeetSourceRow(values: Readonly<Record<string, string>>): TafqeetSourceRow {
  const { Amount, Currency, Subtotal, Basic, Housing, Transport, GOSI, Deductions } = values;
  return { Amount, Currency, Subtotal, Basic, Housing, Transport, GOSI, Deductions };
}
