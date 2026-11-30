import type { BatchSettings } from './useBatchRenderWorker';
import type { BatchInput } from '../core/worker/protocol';
import { protectedTafqeetInputs, reviewSourceColumns } from '../core/shaping/redaction';
import { tafqeetSourceRow } from '../core/tafqeet/fields';
import { GREGORIAN_DATE_COLUMN, hijriSourceRow } from '../core/calculators/hijri-fields';

export { createBatchWorker } from './worker/client';

export function makeBatchInput(batch: BatchSettings, fonts: BatchInput['options']['fonts']): BatchInput {
  const { mapping, virtualMappings, localDate, resolveVirtualMapping } = batch;
  const mapped = Object.entries(mapping).filter(([, column]) => column);
  const virtual = Object.entries(virtualMappings);
  const sourceRows = batch.conditional || batch.schema ? batch.rows.map(({ values }) => values) : [];
  const first = batch.rows[0]?.values;
  const maskedColumns = batch.maskPolicies && reviewSourceColumns(batch.maskPolicies, mapped, batch.conditional?.rules);
  const rows = batch.rows.map(({ values }, index) => Object.fromEntries([
    ...mapped.map(([field, column]) => [field, Object.hasOwn(values, column) ? values[column]! : '']),
    ...virtual.map(([field, binding]) => [field, resolveVirtualMapping(binding, index + 1, localDate)]),
  ]));
  return {
    template: batch.template, roster: batch.roster, sheetName: batch.sheetName, rows, localDate,
    ...(first && ('Amount' in first || 'Currency' in first || 'Subtotal' in first) &&
      { tafqeetRows: batch.rows.map(({ values }) => tafqeetSourceRow(values)) }),
    ...(maskedColumns?.size && { tafqeetProtectedInputs: protectedTafqeetInputs(maskedColumns, mapping, batch.conditional?.rules) }),
    ...(batch.hasHijri && { hijriRows: batch.rows.map(({ values }) => hijriSourceRow(values)),
      hijriProtectedInput: maskedColumns?.has(GREGORIAN_DATE_COLUMN) }),
    ...(batch.lookup && { lookup: batch.lookup }),
    ...(batch.archiveProtectedColumns?.length && { archiveProtectedColumns: batch.archiveProtectedColumns }),
    ...(batch.conditional && { conditional: { ...batch.conditional, rows: sourceRows } }),
    ...(batch.schema && { schema: { ...batch.schema, rows: sourceRows } }),
    options: { fonts, minFontSize: batch.minFontSize, preferredFont: batch.font, customFont: batch.customFont, alignOverrides: batch.alignOverrides,
      fieldTypography: batch.fieldTypography, ...(batch.maskPolicies && { maskPolicies: batch.maskPolicies }) },
  };
}
