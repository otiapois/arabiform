import type { FieldMetadata } from '../pdf/template';

type Field = Pick<FieldMetadata, 'kind' | 'name' | 'readOnly'>;

export const MENA_TAX_INVOICE_SUBJECT = 'ArabiForm MENA Starter Tax Invoice (15% sample)';

export function isTafqeetTarget(field: Field): boolean {
  return field.kind === 'text' && !field.readOnly && (field.name === 'Tafqeet' || field.name === '{{Tafqeet}}');
}

export function hasTafqeetTarget(fields: readonly Field[]): boolean {
  return fields.some(isTafqeetTarget);
}

export type TafqeetSourceRow = { Amount?: string; Currency?: string; Subtotal?: string };

export function tafqeetSourceRow(values: Readonly<Record<string, string>>): TafqeetSourceRow {
  return { Amount: values.Amount, Currency: values.Currency, Subtotal: values.Subtotal };
}
