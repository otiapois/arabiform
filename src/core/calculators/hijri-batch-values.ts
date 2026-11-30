import type { FieldDiagnostic, FieldMetadata } from '../pdf';
import type { MaskPolicy } from '../shaping/redaction';
import { gregorianToHijri, HijriDateError } from './hijri-converter';
import { GREGORIAN_DATE_COLUMN, type HijriSourceRow } from './hijri-fields';

export function prepareHijriBatch(target: FieldMetadata, masks?: Readonly<Record<string, MaskPolicy>>, protectedInput?: boolean) {
  const { name, widgets } = target;
  const hideDerived = protectedInput || (masks && Object.hasOwn(masks, GREGORIAN_DATE_COLUMN)
    && masks[GREGORIAN_DATE_COLUMN] !== 'none');
  const maskPolicies = hideDerived ? { ...masks, [name]: 'full-mask' as const } : masks;

  return {
    maskPolicies,
    resolve(row: Record<string, string>, source?: HijriSourceRow): { values: Record<string, string>; diagnostics: FieldDiagnostic[] } {
      if (Object.hasOwn(row, name)) return { values: row, diagnostics: [] };
      try {
        const date = (source ?? row)[GREGORIAN_DATE_COLUMN] ?? '';
        const { hijriArabic } = gregorianToHijri(date);
        // Arabic month names vary in length. Keep the same masked width for any protected date.
        return { values: { ...row, [name]: hideDerived ? '**********' : hijriArabic }, diagnostics: [] };
      } catch (error) {
        if (!(error instanceof HijriDateError)) throw error;
        return { values: row, diagnostics: [{ field: name, code: 'hijri-invalid-gregorian-date',
          pageNumbers: [...new Set(widgets.flatMap(({ pageIndex }) => pageIndex >= 0 ? [pageIndex + 1] : []))] }] };
      }
    },
  };
}
