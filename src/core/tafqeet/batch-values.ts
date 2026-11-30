import type { FieldDiagnostic, FieldMetadata } from '../pdf';
import type { MaskPolicy } from '../shaping/redaction';
import { roundHalfUp } from '../statement/data';
import { convertTafqeet, formatTafqeetAmount, parseTafqeetAmount, spellTafqeetAmount, TafqeetError } from './engine';
import { MENA_SALARY_PAYSLIP_SUBJECT, MENA_TAX_INVOICE_SUBJECT, PAYROLL_COMPONENTS, TAFQEET_FIELD, type TafqeetSourceRow } from './fields';

type Row = Record<string, string>;

export function prepareTafqeetBatch(targets: readonly FieldMetadata[], subject?: string, masks?: Readonly<Record<string, MaskPolicy>>,
  protectedInputs: readonly (keyof TafqeetSourceRow)[] = []) {
  const taxInvoice = subject === MENA_TAX_INVOICE_SUBJECT;
  const payroll = subject === MENA_SALARY_PAYSLIP_SUBJECT && targets.some(({ name }) => name === TAFQEET_FIELD);
  const computedFields = taxInvoice ? ['Amount', 'VatAmount'] : payroll ? ['Amount'] : [];
  const protectedSources = ['Amount', 'Currency', ...(taxInvoice ? ['Subtotal', 'VatAmount'] : payroll ? PAYROLL_COMPONENTS : [])];
  const hideDerived = protectedSources.some((field) => protectedInputs.some((input) => field === input) ||
    masks && Object.hasOwn(masks, field) && masks[field] !== 'none');
  const maskPolicies = hideDerived ? {
    ...masks,
    ...Object.fromEntries([...targets.map(({ name }) => name), ...computedFields]
      .map((name) => [name, 'full-mask' as const])),
  } : masks;

  return {
    maskPolicies,
    overriddenFields: computedFields.length ? new Set([...computedFields, ...targets.map(({ name }) => name)]) : undefined,
    resolve(row: Row, source?: TafqeetSourceRow): { values: Row; diagnostics: FieldDiagnostic[] } {
      // Preserve deliberately mapped wording and conditional values on ordinary forms.
      const fields = computedFields.length ? targets : targets.filter(({ name }) => !Object.hasOwn(row, name));
      if (!fields.length) return { values: row, diagnostics: [] };
      try {
        const currencyCode = row.Currency ?? source?.Currency ?? '';
        if (taxInvoice) {
          const { currency, minorUnits } = parseTafqeetAmount(row.Subtotal ?? source?.Subtotal ?? '', currencyCode);
          const vat = roundHalfUp(minorUnits * 15n, 100n);
          const { text, formattedAmount } = spellTafqeetAmount({ currency, minorUnits: minorUnits + vat });
          return { values: { ...row, Amount: formattedAmount, VatAmount: formatTafqeetAmount(vat, currency),
            ...Object.fromEntries(fields.map(({ name }) => [name, text])) }, diagnostics: [] };
        }
        if (payroll) {
          const { currency, minorUnits: basic } = parseTafqeetAmount(row.Basic ?? source?.Basic ?? '', currencyCode);
          const minor = (component: typeof PAYROLL_COMPONENTS[number]) => parseTafqeetAmount(row[component] ?? source?.[component] ?? '', currency).minorUnits;
          const net = basic + minor('Housing') + minor('Transport') - minor('GOSI') - minor('Deductions');
          const { text, formattedAmount } = spellTafqeetAmount({ currency, minorUnits: net });
          return { values: { ...row, Amount: hideDerived ? '**********' : formattedAmount,
            ...Object.fromEntries(fields.map(({ name }) => [name, hideDerived ? '**********' : text])) }, diagnostics: [] };
        }
        const { text } = convertTafqeet(row.Amount ?? source?.Amount ?? '', currencyCode);
        return { values: { ...row, ...Object.fromEntries(fields.map(({ name }) => [name, text])) }, diagnostics: [] };
      } catch (error) {
        if (!(error instanceof TafqeetError)) throw error;
        const code = payroll && error.code === 'tafqeet-invalid-amount' ? 'payroll-invalid-amount' : error.code;
        return { values: row, diagnostics: fields.map(({ name, widgets }) => ({ field: name, code,
          pageNumbers: [...new Set(widgets.flatMap(({ pageIndex }) => pageIndex >= 0 ? [pageIndex + 1] : []))] })) };
      }
    },
  };
}
