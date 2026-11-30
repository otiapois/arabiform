import { createNitaqatSummaryHandoff, NITAQAT_SUMMARY_HEADERS, NITAQAT_SUMMARY_ID, SAUDI_NITAQAT_DISCLAIMER,
  type SaudiNitaqatInput, type SaudiNitaqatResult } from '../calculators/saudi-nitaqat';
import { preflightRow } from '../pdf';
import type { FontBytes } from '../pdf/shaping';
import { renderStarterTemplate, type StarterTemplate } from '../studio/templates';

const text = <Name extends typeof NITAQAT_SUMMARY_HEADERS[number]>(name: Name, en: string, ar: string) => ({
  name, kind: 'text', label: [en, ar], alignment: 'ltr',
} as const);
const summary = {
  size: [595.28, 841.89],
  title: ['Saudization Planning Summary', 'ملخص التخطيط للتوطين'],
  introduction: ['Weighted headcounts and the planning target use the values you enter.', 'يستخدم الملخص الأعداد والأوزان وهدف التخطيط الذي تحدّده.'],
  footerNote: [SAUDI_NITAQAT_DISCLAIMER.en, SAUDI_NITAQAT_DISCLAIMER.ar],
  rows: [
    [text('SaudiCount', 'Full-weight Saudi', 'سعوديون بوزن كامل'), text('NonSaudiCount', 'Full-weight non-Saudi', 'غير سعوديين بوزن كامل')],
    [text('WeightedSaudiCount', 'Additional Saudi', 'سعوديون إضافيون'), text('WeightedNonSaudiCount', 'Additional non-Saudi', 'غير سعوديين إضافيون')],
    [text('SaudiWeight', 'Additional Saudi weight', 'وزن السعودي الإضافي'), text('NonSaudiWeight', 'Additional non-Saudi weight', 'وزن غير السعودي الإضافي')],
    [text('SaudiWeightedWorkers', 'Weighted Saudi total', 'إجمالي السعوديين الموزون'), text('NonSaudiWeightedWorkers', 'Weighted non-Saudi total', 'إجمالي غير السعوديين الموزون')],
    [text('SaudizationPercentage', 'Estimated Saudization', 'نسبة التوطين التقديرية'), text('PlanningTarget', 'Planning target', 'هدف التخطيط')],
    [{ ...text('PlanningBand', 'Planning result', 'نتيجة التخطيط'), alignment: 'auto' }],
  ],
  sampleRows: [],
} satisfies StarterTemplate;

export function generateNitaqatSummaryTemplate(fonts: FontBytes) {
  return renderStarterTemplate(NITAQAT_SUMMARY_ID, summary, fonts, { organizationName: 'ArabiForm' });
}

export async function generateNitaqatSummaryPdf(input: SaudiNitaqatInput, result: SaudiNitaqatResult, fonts: FontBytes) {
  const { row } = createNitaqatSummaryHandoff(input, result);
  const { pdfBytes: template, filename } = await generateNitaqatSummaryTemplate(fonts);
  const fields = Object.fromEntries(summary.rows.flat().map(({ name }) => [name, row[name]]));
  const { pdfBytes } = await preflightRow(template, fields, { fonts, minFontSize: 8 });
  if (!pdfBytes) throw new Error('nitaqat-summary-does-not-fit');
  return { pdfBytes, filename };
}
