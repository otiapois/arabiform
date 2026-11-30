import { HIJRI_DATE_FIELD, GREGORIAN_DATE_COLUMN } from '../calculators/hijri-fields';
import { calculateSaudiEosb, createEosbSettlementHandoff, EOSB_SETTLEMENT_HEADERS, type SaudiEosbInput } from '../calculators/saudi-eosb';
import type { StarterTemplate } from '../studio/templates';

const a4: [number, number] = [595.28, 841.89];
const text = (name: string, en: string, ar: string) => ({ name, kind: 'text', label: [en, ar] } as const);
const ltr = (name: string, en: string, ar: string) => ({ ...text(name, en, ar), alignment: 'ltr' } as const);
const multiline = (name: string, en: string, ar: string) => ({ ...text(name, en, ar), multiline: true } as const);
const deliveryHeaders = ['DeliveryNo', GREGORIAN_DATE_COLUMN, 'Warehouse', 'ReceivedBy', 'ItemCode', 'Quantity', 'Description'] as const;

function settlementSample(input: SaudiEosbInput, name: string, id: string) {
  const { headers, row } = createEosbSettlementHandoff(input, calculateSaudiEosb(input), { name, id });
  return headers.map((header) => row[header]);
}

export const menaCompanionStarters = {
  'eosb-settlement': {
    size: a4,
    title: ['Final Settlement Voucher', 'مخالصة نهاية خدمة'],
    introduction: ['Record an estimated Saudi end-of-service benefit.', 'سجّل المبلغ التقديري لمكافأة نهاية الخدمة في السعودية.'],
    footerNote: [
      'Estimate under Saudi Labor Law Articles 84–85. Confirm the payout via HRSD / Qiwa.',
      'تقدير وفق المادتين ٨٤ و٨٥ من نظام العمل السعودي. تحقّق من المبلغ الرسمي عبر الوزارة أو منصة قوى.',
    ],
    rows: [
      [text('EmployeeName', 'Employee name', 'اسم الموظف'), ltr('EmployeeID', 'Employee ID', 'الرقم الوظيفي')],
      [ltr('StartDate', 'Service start', 'بداية الخدمة'), ltr('EndDate', 'Service end', 'نهاية الخدمة')],
      [text('Reason', 'Reason for leaving', 'سبب انتهاء الخدمة'), ltr('MonthlyWage', 'Monthly wage (SAR)', 'الأجر الشهري (ر.س)')],
      [ltr('Amount', 'Estimated benefit', 'المكافأة التقديرية'), ltr('Currency', 'Currency', 'العملة')],
      [{ ...multiline('Tafqeet', 'Amount in words', 'المبلغ كتابةً'), alignment: 'rtl' }],
      [multiline('BoundaryNotice', 'Five-year resignation note', 'تنبيه الاستقالة بعد خمس سنوات')],
    ],
    sampleHeaders: EOSB_SETTLEMENT_HEADERS,
    sampleRows: [
      settlementSample({ monthlyWage: '5000.00', startDate: '2020-01-01', endDate: '2025-01-01', reason: 'resignation' },
        'سَلْمَى بِنْتُ يَاسِين', '00123'),
      settlementSample({ monthlyWage: '6000.01', startDate: '2023-07-01', endDate: '2025-07-01', reason: 'termination' },
        'Alex Taylor', '00007'),
    ],
  },
  'delivery-note': {
    size: a4,
    title: ['Warehouse Delivery Note', 'سند تسليم مخازن'],
    introduction: ['Record dispatch and receipt of goods from the warehouse.', 'سجّل صرف البضاعة من المخزن وتسليمها إلى المستلم.'],
    rows: [
      [ltr('DeliveryNo', 'Delivery number', 'رقم سند التسليم'), ltr(GREGORIAN_DATE_COLUMN, 'Gregorian date', 'التاريخ الميلادي')],
      [text('Warehouse', 'Warehouse', 'المخزن'), { ...text(HIJRI_DATE_FIELD, 'Tabular Hijri date', 'التاريخ الهجري الحسابي'), alignment: 'rtl' }],
      [text('ReceivedBy', 'Received by', 'اسم المستلم')],
      [ltr('ItemCode', 'Item code', 'رمز الصنف'), ltr('Quantity', 'Quantity', 'الكمية')],
      [multiline('Description', 'Goods and delivery notes', 'وصف البضاعة وملاحظات التسليم')],
    ],
    sampleHeaders: deliveryHeaders,
    sampleRows: [
      ['00123', '2024-03-11', 'الْمَخْزَنُ الرَّئِيسِيّ', 'مُحَمَّدٌ بْنُ سَالِم', '00007', '12', 'صَنَادِيقُ مُسْتَلْزَمَاتٍ مَكْتَبِيَّةٍ'],
      ['00007', '2024-04-10', 'Workshop depot', 'Alex Taylor', '00109', '8', 'Workshop Safety Kit'],
    ],
  },
} satisfies Record<'eosb-settlement' | 'delivery-note', StarterTemplate>;
