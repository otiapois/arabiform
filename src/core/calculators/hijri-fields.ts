import type { FieldMetadata } from '../pdf/template';

type Field = Pick<FieldMetadata, 'kind' | 'name' | 'readOnly'>;

export const HIJRI_DATE_FIELD = '{{HijriDate}}';
export const GREGORIAN_DATE_COLUMN = 'GregorianDate';

export function isHijriTarget(field: Field): boolean {
  return field.kind === 'text' && !field.readOnly && field.name === HIJRI_DATE_FIELD;
}

export function hasHijriTarget(fields: readonly Field[]): boolean {
  return fields.some(isHijriTarget);
}

export type HijriSourceRow = { GregorianDate?: string };

export function hijriSourceRow(values: Readonly<Record<string, string>>): HijriSourceRow {
  return { GregorianDate: values[GREGORIAN_DATE_COLUMN] };
}
