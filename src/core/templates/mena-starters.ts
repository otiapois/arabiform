import type { FontBytes } from '../pdf/shaping';
import { renderStarterTemplate, type StarterTemplate } from '../studio/templates';
import { MENA_TAX_INVOICE_SUBJECT } from '../tafqeet/fields';
import { menaHrStarters } from './mena-hr-starters';
import { menaCompanionStarters } from './mena-companion-starters';
import { menaProcurementPayrollStarters } from './mena-procurement-payroll';
import { MENA_STARTER_IDS, type MenaStarterId } from './mena-starter-ids';

export { MENA_STARTER_IDS, type MenaStarterId } from './mena-starter-ids';

const a4: [number, number] = [595.28, 841.89];
const text = (name: string, en: string, ar: string) => ({ name, kind: 'text', label: [en, ar] } as const);
const amount = text('Amount', 'Amount', 'المبلغ');
const currency = text('Currency', 'Currency', 'العملة');
const tafqeet = { ...text('Tafqeet', 'Amount in words', 'المبلغ كتابةً'), multiline: true, alignment: 'rtl' } as const;
const issued = text('IssueDate', 'Issue date', 'تاريخ الإصدار');
const details = text('Description', 'Description', 'البيان');

const templates: Record<MenaStarterId, StarterTemplate> = {
  ...menaHrStarters,
  ...menaCompanionStarters,
  ...menaProcurementPayrollStarters,
  'receipt-voucher': {
    size: a4,
    title: ['Cash Receipt & Payment Voucher', 'سند قبض وصرف نقدي'],
    introduction: ['Record a cash receipt or payment and its purpose.', 'يُستخدم السند لإثبات قبض مبلغ نقدي أو صرفه وبيان سببه.'],
    rows: [
      [text('VoucherNo', 'Voucher number', 'رقم السند'), issued],
      [text('VoucherType', 'Receipt or payment', 'قبض أو صرف'), text('PaymentMethod', 'Payment method', 'طريقة الدفع')],
      [text('PartyName', 'Received from / paid to', 'استلمنا من / صرفنا إلى')],
      [details],
      [amount, currency],
      [tafqeet],
    ],
    sampleHeaders: ['VoucherNo', 'IssueDate', 'VoucherType', 'PaymentMethod', 'PartyName', 'Description', 'Amount', 'Currency'],
    sampleRows: [
      ['RC-001', '2026-11-30', 'Receipt / قبض', 'نقدًا', 'مَرْيَمُ بِنْتُ يَاسِين', 'دُفعة مقابل التدريب', '299.50', 'SAR'],
      ['PV-002', '2026-12-01', 'Payment / صرف', 'Cash', 'Alex Taylor', 'Workshop supplies', '2.015', 'KWD'],
    ],
  },
  'tax-invoice': {
    size: a4,
    title: ['Tax Invoice', 'فاتورة ضريبية'],
    subject: MENA_TAX_INVOICE_SUBJECT,
    introduction: ['The example applies a fixed 15% VAT to the subtotal.', 'يحتسب المثال ضريبة قيمة مضافة ثابتة بنسبة ١٥٪ من المبلغ قبل الضريبة.'],
    footerNote: [
      'Formatting sample only. No ZATCA Phase 2 cryptographic signature.',
      'نموذج للتنسيق فقط. لا يتضمن توقيعًا تشفيريًا للمرحلة الثانية من فوترة هيئة الزكاة والضريبة والجمارك.',
    ],
    rows: [
      [text('InvoiceNo', 'Invoice number', 'رقم الفاتورة'), issued],
      [text('SellerName', 'Seller', 'البائع'), text('TaxRegistrationNo', 'Tax registration no.', 'الرقم الضريبي')],
      [text('CustomerName', 'Customer', 'العميل'), details],
      [text('Subtotal', 'Subtotal before VAT', 'المبلغ قبل الضريبة'), currency],
      [text('VatAmount', 'VAT (15%)', 'ضريبة القيمة المضافة (١٥٪)'), text('Amount', 'Total including VAT', 'الإجمالي شامل الضريبة')],
      [tafqeet],
    ],
    sampleHeaders: ['InvoiceNo', 'IssueDate', 'SellerName', 'TaxRegistrationNo', 'CustomerName', 'Description', 'Subtotal', 'Currency'],
    sampleRows: [
      ['INV-001', '2026-11-30', 'مُؤَسَّسَةٌ نَمُوذَجِيَّةٌ', '000000000000001', 'يُوسُفُ بْنُ عُمَر', 'خدمات التصميم', '241.24', 'SAR'],
      ['INV-002', '2026-12-01', 'Example Studio', '000000000000002', 'Alex Taylor', 'Sample rounding case', '0.10', 'SAR'],
    ],
  },
  quotation: {
    size: a4,
    title: ['Price Quotation', 'عرض سعر'],
    introduction: ['Quote a price and specify how long it remains valid.', 'يبيّن العرض السعر المقترح ومدة سريانه.'],
    rows: [
      [text('QuotationNo', 'Quotation number', 'رقم عرض السعر'), issued],
      [text('SellerName', 'Seller', 'البائع'), text('ValidUntil', 'Valid until', 'صالح حتى')],
      [text('CustomerName', 'Customer', 'العميل')],
      [details],
      [amount, currency],
      [tafqeet],
    ],
    sampleHeaders: ['QuotationNo', 'IssueDate', 'SellerName', 'ValidUntil', 'CustomerName', 'Description', 'Amount', 'Currency'],
    sampleRows: [
      ['QT-001', '2026-11-30', 'مُؤَسَّسَةٌ نَمُوذَجِيَّةٌ', '2026-12-15', 'سَلْمَى بِنْتُ يَاسِين', 'تَصْمِيمُ الهُوِيَّةِ', '1500.125', 'OMR'],
      ['QT-002', '2026-12-01', 'Example Studio', '2026-12-16', 'Alex Taylor', 'Sample upper-bound quote', '999999999999.99', 'AED'],
    ],
  },
  'hr-certificate': {
    size: a4,
    title: ['Experience & Salary Certificate', 'شهادة خبرة وتعريف بالراتب'],
    introduction: ['Certify the employee’s role, service period and salary.', 'تُبيّن الشهادة الوظيفة ومدة الخدمة والراتب.'],
    rows: [
      [text('EmployeeName', 'Employee name', 'اسم الموظف')],
      [text('EmployeeID', 'Employee ID', 'الرقم الوظيفي'), text('Iqama Number', 'Iqama number', 'رقم الإقامة')],
      [text('JobTitle', 'Job title', 'المسمى الوظيفي'), text('EmployerName', 'Employer', 'جهة العمل')],
      [text('StartDate', 'Service start', 'بداية الخدمة'), text('EndDate', 'Service end', 'نهاية الخدمة')],
      [text('Salary', 'Monthly salary', 'الراتب الشهري'), currency],
      [issued],
    ],
    sampleRows: [
      ['سَلْمَى بِنْتُ يَاسِين', '00123', '0001234567', 'مُدِيرَةُ المَشَارِيع', 'مُؤَسَّسَةٌ نَمُوذَجِيَّةٌ', '2021-03-15', '2026-11-28', '9800.00', 'SAR', '2026-11-30'],
      ['Alex Taylor', '00007', '0007654321', 'Operations Coordinator', 'Example Studio', '2022-03-17', '2026-11-30', '11000.00', 'AED', '2026-12-01'],
    ],
  },
};

export async function generateMenaStarterTemplate(id: MenaStarterId, fonts: FontBytes) {
  if (!MENA_STARTER_IDS.includes(id)) throw new Error('mena-starter-invalid-id');
  return renderStarterTemplate(id, templates[id], fonts);
}
