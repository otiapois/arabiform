import type { AppreciationCertificateId } from '../../core/commercial/certificate-templates';
import type {
  CommercialPdfInput,
  CommercialTemplateId,
  EnglishCurrency,
  FieldDraftSpec,
  MenaPdfInput,
  P2MenaTemplateId,
  P2PdfRequest,
  StampInput,
} from '../../core/commercial/index';
import { daysInGregorianMonth, gregorianDayNumber, parseGregorianDate } from '../../core/roster/iso-date';
import type { MenaStarterId } from '../../core/templates/mena-starter-ids';
import type { LoadedCustomTemplate } from './custom-template-library';
import type { DocLanguage, SimpleLocale } from './simple-i18n';

export function isAppreciationCertificate(id: string): id is AppreciationCertificateId {
  return id === 'ar-certificate-appreciation' || id === 'en-certificate' || id === 'zh-appreciation';
}

export type BuiltinTemplateId = P2MenaTemplateId | CommercialTemplateId;
export type ActiveTemplateId = BuiltinTemplateId | `custom:${string}`;

export interface SimpleFieldSpec {
  readonly key: string;
  readonly labelKey: string;
  readonly required?: boolean;
  readonly layer: 1 | 2;
  readonly kind?: 'text' | 'number' | 'date' | 'select';
  readonly dir?: 'ltr' | 'rtl' | 'auto';
  readonly options?: readonly { value: string; labelKey: string }[];
  readonly placeholder?: string;
}

export interface SimpleTemplateSpec {
  readonly id: BuiltinTemplateId;
  readonly docLang: DocLanguage;
  readonly badge: Readonly<Record<SimpleLocale, string>>;
  readonly title: Readonly<Record<SimpleLocale, string>>;
  readonly subtitle: Readonly<Record<SimpleLocale, string>>;
  readonly defaultStamp: 'hidden' | 'blank-slot';
  readonly hasMoneyTotal: boolean;
  readonly defaultCurrency?: string;
  readonly fields: readonly SimpleFieldSpec[];
  readonly defaults: Readonly<Record<string, string>>;
}

export interface CustomUserTemplate {
  readonly id: `custom:${string}`;
  readonly name: string;
  readonly kind: 'acroform' | 'flat' | 'blank';
  readonly docLang: DocLanguage;
  readonly pdfBytes?: Uint8Array;
  readonly draftSpecs?: readonly FieldDraftSpec[];
  readonly fields: readonly { key: string; label: string; required?: boolean; kind?: 'text' | 'number' | 'date' }[];
  readonly blankSections?: {
    header: boolean;
    party: boolean;
    items: boolean;
    totals: boolean;
    stamp: boolean;
  };
  readonly defaults: Record<string, string>;
}

export function buildP2RequestForCustom(
  template: LoadedCustomTemplate, values: Record<string, string>, stamp: StampInput,
): P2PdfRequest {
  if (template.kind === 'blank') {
    return { kind: 'blank', input: {
      title: template.name, docLang: template.docLang,
      sections: template.blankSections ?? { header: true, party: false, items: false, totals: false, stamp: false },
      fields: template.fields, values, stamp,
    } };
  }
  const entries = template.fields.flatMap(({ key }) => {
    if (!Object.hasOwn(values, key)) return [];
    const value = values[key]!.trim();
    return value || template.kind === 'acroform' ? [[key, value] as const] : [];
  });
  const stem = template.name.replace(/[^\w\u0600-\u06ff\u4e00-\u9fff-]+/g, '-') || 'custom-form';
  return { kind: 'custom', input: {
    bytes: template.pdfBytes!,
    values: Object.fromEntries(entries),
    fields: template.kind === 'flat' ? template.draftSpecs : undefined,
    stamp,
    stampAnchor: template.stampAnchor,
    filename: `${stem}.pdf`,
  } };
}

export const ALL_MENA_STARTER_CATALOG: readonly {
  id: MenaStarterId;
  title: Readonly<Record<SimpleLocale, string>>;
  desc: Readonly<Record<SimpleLocale, string>>;
  inDefaultFour?: boolean;
}[] = [
  { id: 'eosb-settlement', inDefaultFour: true, title: { ar: 'مخالصة نهاية خدمة', en: 'Final Settlement (EOSB)', 'zh-CN': '沙特离职结算单' }, desc: { ar: 'المادة 84 و85 · تفقيط عربي', en: 'Saudi Labor Law Art. 84/85', 'zh-CN': '劳动法第 84/85 条 · 阿语大写' } },
  { id: 'salary-payslip', inDefaultFour: true, title: { ar: 'كشف راتب', en: 'Salary Payslip', 'zh-CN': '双语工资单' }, desc: { ar: 'الأساسي والبدلات وGOSI', en: 'Basic, allowances & GOSI', 'zh-CN': '基本工资、津贴与 GOSI' } },
  { id: 'receipt-voucher', inDefaultFour: true, title: { ar: 'سند قبض وصرف', en: 'Cash Receipt Voucher', 'zh-CN': '收付款凭单' }, desc: { ar: 'مبلغ وتفقيط عربي جاهز', en: 'Signed amount & Tafqeet', 'zh-CN': '金额与阿语大写' } },
  { id: 'quotation', inDefaultFour: true, title: { ar: 'عرض سعر', en: 'Price Quotation', 'zh-CN': '阿英双语报价单' }, desc: { ar: 'عرض تجاري ثنائي اللغة', en: 'Bilingual commercial quote', 'zh-CN': '阿英双语商业报价' } },
  { id: 'tax-invoice', title: { ar: 'فاتورة ضريبية (نموذج)', en: 'Tax Invoice (Sample)', 'zh-CN': '阿英税务发票（样表）' }, desc: { ar: 'نموذج تنسيق 15% VAT فقط', en: '15% VAT layout sample (non-ZATCA)', 'zh-CN': '15% VAT 排版样表（非 ZATCA）' } },
  { id: 'hr-certificate', title: { ar: 'شهادة خبرة وتعريف راتب', en: 'Experience & Salary Letter', 'zh-CN': '在职与薪资证明' }, desc: { ar: 'المسمى الوظيفي ومدة الخدمة', en: 'Role, service period & salary', 'zh-CN': '职位、工龄与月薪证明' } },
  { id: 'delivery-note', title: { ar: 'سند تسليم مخازن', en: 'Warehouse Delivery Note', 'zh-CN': '仓库发货签收单' }, desc: { ar: 'ميلادي وهجري ورمز الصنف', en: 'Gregorian/Hijri & item code', 'zh-CN': '公历/回历日期与货号' } },
  { id: 'purchase-order', title: { ar: 'أمر شراء', en: 'Purchase Order', 'zh-CN': '双语采购订单' }, desc: { ar: 'المورّد والأصناف والإجمالي', en: 'Supplier, items & total', 'zh-CN': '供应商、货品与总价' } },
  { id: 'attendance-sheet', title: { ar: 'كشف حضور وانصراف', en: 'Attendance Sheet', 'zh-CN': '月度考勤表' }, desc: { ar: 'سجل شهري للموظف', en: 'Monthly employee log', 'zh-CN': '员工月度考勤记录' } },
  { id: 'leave-request', title: { ar: 'طلب إجازة', en: 'Leave Request Form', 'zh-CN': '双语请假申请表' }, desc: { ar: 'نوع الإجازة والأيام والتواريخ', en: 'Leave type, days & dates', 'zh-CN': '假别、天数与起止日期' } },
];

const appreciationFields = [
  { key: 'clientOrEmployee', labelKey: 'certificateRecipient', layer: 1, required: true },
  { key: 'companyName', labelKey: 'certificateIssuer', layer: 1, required: true },
  { key: 'description', labelKey: 'certificateReason', layer: 1, required: true },
  { key: 'date', labelKey: 'certificateDate', layer: 1, required: true, kind: 'date', dir: 'ltr' },
  { key: 'hours', labelKey: 'certificateHours', layer: 2, kind: 'number', dir: 'ltr' },
  { key: 'docNo', labelKey: 'certificateSerial', layer: 2, dir: 'auto' },
  { key: 'signerRight', labelKey: 'certificateSignatory', layer: 2 },
] as const satisfies readonly (SimpleFieldSpec & { key: keyof CommercialPdfInput })[];
const appreciationSubtitle = { ar: 'للتقدير وإتمام الدورات', en: 'For recognition and course completion', 'zh-CN': '适用于表彰与培训结业' };

export const BUILTIN_TEMPLATES: readonly SimpleTemplateSpec[] = [
  // ========= ARABIC / BILINGUAL MENA (4) =========
  {
    id: 'eosb-settlement',
    docLang: 'ar',
    badge: { ar: 'المادة 84 / 85', en: 'Art. 84 / 85', 'zh-CN': '第 84 / 85 条' },
    title: { ar: 'مخالصة نهاية خدمة', en: 'Final Settlement (EOSB)', 'zh-CN': '沙特离职结算单' },
    subtitle: { ar: 'حساب فوري + تفقيط عربي', en: 'Live Art. 84/85 + Tafqeet', 'zh-CN': '实时估算 + 阿语大写' },
    defaultStamp: 'blank-slot',
    hasMoneyTotal: true,
    defaultCurrency: 'SAR',
    fields: [
      { key: 'employeeName', labelKey: 'employeeName', required: true, layer: 1 },
      { key: 'monthlyWage', labelKey: 'monthlyWage', required: true, layer: 1, kind: 'number', dir: 'ltr' },
      {
        key: 'settlementReason', labelKey: 'settlementReason', layer: 1, kind: 'select',
        options: [
          { value: 'termination', labelKey: 'eosbReasonTermination' },
          { value: 'resignation', labelKey: 'eosbReasonResignation' },
        ],
      },
      { key: 'startDate', labelKey: 'startDate', layer: 1, kind: 'date', dir: 'ltr' },
      { key: 'endDate', labelKey: 'endDate', layer: 1, kind: 'date', dir: 'ltr' },
      { key: 'companyName', labelKey: 'companyName', layer: 1 },
      { key: 'taxId', labelKey: 'taxId', layer: 2, dir: 'ltr' },
      { key: 'docNo', labelKey: 'docNo', layer: 2, dir: 'ltr' },
      { key: 'employeeId', labelKey: 'employeeId', layer: 2, dir: 'ltr' },
      { key: 'iqama', labelKey: 'iqama', layer: 2, dir: 'ltr' },
      { key: 'department', labelKey: 'department', layer: 2 },
      { key: 'position', labelKey: 'position', layer: 2 },
      { key: 'deductions', labelKey: 'deductions', layer: 2, kind: 'number', dir: 'ltr' },
      { key: 'signerRight', labelKey: 'signerRight', layer: 2 },
    ],
    defaults: {
      companyName: 'شركة النور للتجارة والخدمات',
      employeeName: 'سلمى بنت ياسين العتيبي',
      monthlyWage: '12000.00',
      settlementReason: 'termination',
      startDate: '2021-01-01',
      endDate: '2026-01-01',
      taxId: 'CR 1010458921 · VAT 310248910200003',
      docNo: 'FS-00123',
      employeeId: '00123',
      iqama: '2401982341',
      department: 'العمليات والمشاريع',
      position: 'مديرة عمليات',
      deductions: '0',
      signerRight: 'خالد المنصور — مدير الموارد البشرية',
    },
  },
  {
    id: 'salary-payslip',
    docLang: 'ar',
    badge: { ar: 'SAR · كشف شهري', en: 'SAR · Monthly', 'zh-CN': 'SAR · 月薪' },
    title: { ar: 'كشف راتب', en: 'Salary Payslip', 'zh-CN': '阿英工资单' },
    subtitle: { ar: 'الأساسي والبدلات وخصم GOSI', en: 'Basic, allowances & GOSI', 'zh-CN': '基本工资、津贴与 GOSI' },
    defaultStamp: 'blank-slot',
    hasMoneyTotal: true,
    defaultCurrency: 'SAR',
    fields: [
      { key: 'employeeName', labelKey: 'employeeName', required: true, layer: 1 },
      { key: 'baseSalary', labelKey: 'baseSalary', required: true, layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'housing', labelKey: 'housing', layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'transport', labelKey: 'transport', layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'gosi', labelKey: 'gosi', layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'companyName', labelKey: 'companyName', layer: 1 },
      { key: 'docNo', labelKey: 'docNo', layer: 2, dir: 'ltr' },
      { key: 'employeeId', labelKey: 'employeeId', layer: 2, dir: 'ltr' },
      { key: 'date', labelKey: 'date', layer: 2, kind: 'date', dir: 'ltr' },
      { key: 'department', labelKey: 'department', layer: 2 },
      { key: 'position', labelKey: 'position', layer: 2 },
      { key: 'deductions', labelKey: 'deductions', layer: 2, kind: 'number', dir: 'ltr' },
      { key: 'payrollNationality', labelKey: 'payrollNationality', layer: 2, kind: 'select', options: [
        { value: '', labelKey: 'payrollUseEnteredGosi' },
        { value: 'saudi', labelKey: 'payrollSaudi' },
        { value: 'non-saudi', labelKey: 'payrollNonSaudi' },
      ] },
      { key: 'payrollNationalId', labelKey: 'payrollNationalId', layer: 2, dir: 'ltr' },
      { key: 'payrollIban', labelKey: 'payrollIban', layer: 2, dir: 'ltr' },
      { key: 'payrollNetPay', labelKey: 'payrollNetPay', layer: 2, kind: 'number', dir: 'ltr' },
      { key: 'signerRight', labelKey: 'signerRight', layer: 2 },
    ],
    defaults: {
      companyName: 'شركة النور للتجارة والخدمات',
      employeeName: 'مريم بنت ياسين القحطاني',
      baseSalary: '6000.00',
      housing: '1500.00',
      transport: '500.00',
      gosi: '585.25',
      docNo: 'PS-00123',
      employeeId: '00123',
      date: '2026-11-30',
      department: 'المالية',
      position: 'محاسبة أولى',
      deductions: '0',
      signerRight: 'خالد المنصور — مدير الموارد البشرية',
    },
  },
  {
    id: 'receipt-voucher',
    docLang: 'ar',
    badge: { ar: 'SAR · تفقيط', en: 'SAR · Tafqeet', 'zh-CN': 'SAR · 大写' },
    title: { ar: 'سند قبض', en: 'Receipt Voucher', 'zh-CN': '阿英收款凭单' },
    subtitle: { ar: 'إثبات استلام + المبلغ كتابةً', en: 'Cash / transfer receipt', 'zh-CN': '收款凭证与阿语大写' },
    defaultStamp: 'blank-slot',
    hasMoneyTotal: true,
    defaultCurrency: 'SAR',
    fields: [
      { key: 'payer', labelKey: 'payer', required: true, layer: 1 },
      { key: 'amount', labelKey: 'amount', required: true, layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'paymentMethod', labelKey: 'paymentMethod', layer: 1 },
      { key: 'description', labelKey: 'description', layer: 1 },
      { key: 'companyName', labelKey: 'companyName', layer: 1 },
      { key: 'docNo', labelKey: 'docNo', layer: 1, dir: 'ltr' },
      { key: 'date', labelKey: 'date', layer: 2, kind: 'date', dir: 'ltr' },
      { key: 'taxId', labelKey: 'taxId', layer: 2, dir: 'ltr' },
      { key: 'signerLeft', labelKey: 'signerLeft', layer: 2 },
      { key: 'signerRight', labelKey: 'signerRight', layer: 2 },
    ],
    defaults: {
      companyName: 'شركة النور للتجارة والخدمات',
      payer: 'مؤسسة الأفق للتموين',
      amount: '4850.00',
      paymentMethod: 'تحويل بنكي',
      description: 'دفعة مقابل توريد مستلزمات مكتبية',
      docNo: 'RC-00123',
      date: '2026-11-30',
      taxId: 'CR 1010458921',
      signerLeft: 'توقيع المستلم',
      signerRight: 'أمين الصندوق',
    },
  },
  {
    id: 'quotation',
    docLang: 'ar',
    badge: { ar: 'SAR · عرض تجاري', en: 'SAR · Quote', 'zh-CN': 'SAR · 报价' },
    title: { ar: 'عرض سعر', en: 'Quotation', 'zh-CN': '阿英报价单' },
    subtitle: { ar: 'سعر وصلاحية + تفقيط عربي', en: 'Bilingual quote + Tafqeet', 'zh-CN': '阿英双语报价与有效期' },
    defaultStamp: 'blank-slot',
    hasMoneyTotal: true,
    defaultCurrency: 'SAR',
    fields: [
      { key: 'itemDescription', labelKey: 'itemDescription', required: true, layer: 1 },
      { key: 'unitPrice', labelKey: 'unitPrice', required: true, layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'quantity', labelKey: 'quantity', layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'clientOrEmployee', labelKey: 'clientOrEmployee', layer: 1 },
      { key: 'companyName', labelKey: 'companyName', layer: 1 },
      { key: 'validUntil', labelKey: 'validUntil', layer: 1, kind: 'date', dir: 'ltr' },
      { key: 'docNo', labelKey: 'docNo', layer: 2, dir: 'ltr' },
      { key: 'date', labelKey: 'date', layer: 2, kind: 'date', dir: 'ltr' },
      {
        key: 'taxRatePct', labelKey: 'taxRatePct', layer: 2, kind: 'select',
        options: [
          { value: '15', labelKey: 'taxOption15' },
          { value: '0', labelKey: 'taxOptionNone' },
        ],
      },
      { key: 'taxId', labelKey: 'taxId', layer: 2, dir: 'ltr' },
      { key: 'signerRight', labelKey: 'signerRight', layer: 2 },
    ],
    defaults: {
      companyName: 'شركة النور للتجارة والخدمات',
      clientOrEmployee: 'شركة الرواد للتقنية',
      itemDescription: 'تصميم وتجهيز هوية تجارية متكاملة',
      quantity: '1',
      unitPrice: '8500.00',
      validUntil: '2026-12-30',
      docNo: 'QT-00123',
      date: '2026-11-30',
      taxRatePct: '15',
      taxId: 'VAT 310248910200003',
      signerRight: 'إدارة المبيعات',
    },
  },

  // ========= PURE ENGLISH COMMERCIAL (4) =========
  {
    id: 'en-invoice',
    docLang: 'en',
    badge: { en: 'USD · Pure EN', ar: 'USD · إنجليزي', 'zh-CN': 'USD · 纯英文' },
    title: { en: 'Invoice', ar: 'Invoice', 'zh-CN': '英文发票 (Invoice)' },
    subtitle: { en: 'Line items, optional tax & words', ar: 'بنود وضريبة اختيارية بالإنجليزية', 'zh-CN': '明细、可选税率与英文大写' },
    defaultStamp: 'hidden',
    hasMoneyTotal: true,
    defaultCurrency: 'USD',
    fields: [
      { key: 'itemDescription', labelKey: 'itemDescription', required: true, layer: 1 },
      { key: 'unitPrice', labelKey: 'unitPrice', required: true, layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'quantity', labelKey: 'quantity', layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'clientOrEmployee', labelKey: 'clientOrEmployee', layer: 1 },
      { key: 'companyName', labelKey: 'companyName', layer: 1 },
      {
        key: 'currency', labelKey: 'currency', layer: 1, kind: 'select', dir: 'ltr',
        options: [
          { value: 'USD', labelKey: 'USD' }, { value: 'GBP', labelKey: 'GBP' },
          { value: 'EUR', labelKey: 'EUR' }, { value: 'CAD', labelKey: 'CAD' },
          { value: 'AUD', labelKey: 'AUD' }, { value: 'SAR', labelKey: 'SAR' },
          { value: 'AED', labelKey: 'AED' },
        ],
      },
      { key: 'docNo', labelKey: 'docNo', layer: 2, dir: 'ltr' },
      { key: 'date', labelKey: 'date', layer: 2, kind: 'date', dir: 'ltr' },
      { key: 'dueDate', labelKey: 'dueDate', layer: 2, kind: 'date', dir: 'ltr' },
      { key: 'taxId', labelKey: 'taxId', layer: 2, dir: 'ltr' },
      { key: 'address', labelKey: 'address', layer: 2 },
      { key: 'taxRatePct', labelKey: 'taxRatePct', layer: 2, kind: 'number', dir: 'ltr' },
      { key: 'paymentTerms', labelKey: 'paymentTerms', layer: 2 },
      { key: 'notes', labelKey: 'notes', layer: 2 },
      { key: 'signerRight', labelKey: 'signerRight', layer: 2 },
    ],
    defaults: {
      companyName: 'Northstar Studio LLC',
      clientOrEmployee: 'Harbor Retail Group',
      itemDescription: 'Catalog data audit & import preparation',
      quantity: '1',
      unitPrice: '2450.00',
      currency: 'USD',
      docNo: 'INV-00123',
      date: '2026-11-30',
      dueDate: '2026-12-15',
      taxId: 'EIN 84-3910421',
      address: '410 Market Street, Suite 300, Austin, TX',
      taxRatePct: '0',
      paymentTerms: 'Net 15',
      notes: 'Wire details provided on remittance sheet.',
      signerRight: 'Hannah Miller, Operations Director',
    },
  },
  {
    id: 'en-receipt',
    docLang: 'en',
    badge: { en: 'USD · Receipt', ar: 'USD · إيصال', 'zh-CN': 'USD · 英文收据' },
    title: { en: 'Receipt', ar: 'Receipt', 'zh-CN': '英文收据 (Receipt)' },
    subtitle: { en: 'Payment proof & amount in words', ar: 'إيصال استلام بالإنجليزية', 'zh-CN': '收款凭据与英文大写' },
    defaultStamp: 'blank-slot',
    hasMoneyTotal: true,
    defaultCurrency: 'USD',
    fields: [
      { key: 'payer', labelKey: 'payer', required: true, layer: 1 },
      { key: 'amount', labelKey: 'amount', required: true, layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'paymentMethod', labelKey: 'paymentMethod', layer: 1 },
      { key: 'description', labelKey: 'description', layer: 1 },
      { key: 'companyName', labelKey: 'companyName', layer: 1 },
      {
        key: 'currency', labelKey: 'currency', layer: 1, kind: 'select', dir: 'ltr',
        options: [
          { value: 'USD', labelKey: 'USD' }, { value: 'GBP', labelKey: 'GBP' },
          { value: 'EUR', labelKey: 'EUR' }, { value: 'CAD', labelKey: 'CAD' },
          { value: 'AUD', labelKey: 'AUD' }, { value: 'SAR', labelKey: 'SAR' },
          { value: 'AED', labelKey: 'AED' },
        ],
      },
      { key: 'docNo', labelKey: 'docNo', layer: 2, dir: 'ltr' },
      { key: 'date', labelKey: 'date', layer: 2, kind: 'date', dir: 'ltr' },
      { key: 'taxId', labelKey: 'taxId', layer: 2, dir: 'ltr' },
      { key: 'address', labelKey: 'address', layer: 2 },
      { key: 'signerLeft', labelKey: 'signerLeft', layer: 2 },
      { key: 'signerRight', labelKey: 'signerRight', layer: 2 },
    ],
    defaults: {
      companyName: 'Northstar Studio LLC',
      payer: 'Claire Bennett',
      amount: '1280.50',
      paymentMethod: 'Bank transfer',
      description: 'Retainer deposit for Q4 product photography',
      currency: 'USD',
      docNo: 'RCP-00123',
      date: '2026-11-30',
      taxId: 'EIN 84-3910421',
      address: '410 Market Street, Austin, TX',
      signerLeft: 'Claire Bennett',
      signerRight: 'Hannah Miller',
    },
  },
  {
    id: 'en-quotation',
    docLang: 'en',
    badge: { en: 'USD · Quote', ar: 'USD · عرض سعر', 'zh-CN': 'USD · 英文报价' },
    title: { en: 'Quotation', ar: 'Quotation', 'zh-CN': '英文报价单 (Quotation)' },
    subtitle: { en: 'Clean price quote & validity', ar: 'عرض سعر بالإنجليزية', 'zh-CN': '纯英报价与有效期' },
    defaultStamp: 'hidden',
    hasMoneyTotal: true,
    defaultCurrency: 'USD',
    fields: [
      { key: 'itemDescription', labelKey: 'itemDescription', required: true, layer: 1 },
      { key: 'unitPrice', labelKey: 'unitPrice', required: true, layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'quantity', labelKey: 'quantity', layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'clientOrEmployee', labelKey: 'clientOrEmployee', layer: 1 },
      { key: 'companyName', labelKey: 'companyName', layer: 1 },
      {
        key: 'currency', labelKey: 'currency', layer: 1, kind: 'select', dir: 'ltr',
        options: [
          { value: 'USD', labelKey: 'USD' }, { value: 'GBP', labelKey: 'GBP' },
          { value: 'EUR', labelKey: 'EUR' }, { value: 'CAD', labelKey: 'CAD' },
          { value: 'AUD', labelKey: 'AUD' }, { value: 'SAR', labelKey: 'SAR' },
          { value: 'AED', labelKey: 'AED' },
        ],
      },
      { key: 'docNo', labelKey: 'docNo', layer: 2, dir: 'ltr' },
      { key: 'date', labelKey: 'date', layer: 2, kind: 'date', dir: 'ltr' },
      { key: 'dueDate', labelKey: 'validUntil', layer: 2, kind: 'date', dir: 'ltr' },
      { key: 'taxRatePct', labelKey: 'taxRatePct', layer: 2, kind: 'number', dir: 'ltr' },
      { key: 'paymentTerms', labelKey: 'paymentTerms', layer: 2 },
      { key: 'signerRight', labelKey: 'signerRight', layer: 2 },
    ],
    defaults: {
      companyName: 'Northstar Studio LLC',
      clientOrEmployee: 'Atlas Supply Co.',
      itemDescription: 'Multi-store product feed migration',
      quantity: '2',
      unitPrice: '950.00',
      currency: 'USD',
      docNo: 'QT-00123',
      date: '2026-11-30',
      dueDate: '2026-12-30',
      taxRatePct: '0',
      paymentTerms: '50% upon approval',
      signerRight: 'Hannah Miller',
    },
  },
  {
    id: 'en-payslip',
    docLang: 'en',
    badge: { en: 'USD · Payroll', ar: 'USD · رواتب', 'zh-CN': 'USD · 英文工资单' },
    title: { en: 'Payslip', ar: 'Payslip', 'zh-CN': '英文工资单 (Payslip)' },
    subtitle: { en: 'Base pay, allowances & net pay', ar: 'كشف راتب بالإنجليزية', 'zh-CN': '基本薪资、津贴与实发净额' },
    defaultStamp: 'hidden',
    hasMoneyTotal: true,
    defaultCurrency: 'USD',
    fields: [
      { key: 'employeeName', labelKey: 'employeeName', required: true, layer: 1 },
      { key: 'baseSalary', labelKey: 'baseSalary', required: true, layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'allowance', labelKey: 'allowance', layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'deductions', labelKey: 'deductions', layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'companyName', labelKey: 'companyName', layer: 1 },
      {
        key: 'currency', labelKey: 'currency', layer: 1, kind: 'select', dir: 'ltr',
        options: [
          { value: 'USD', labelKey: 'USD' }, { value: 'GBP', labelKey: 'GBP' },
          { value: 'EUR', labelKey: 'EUR' }, { value: 'CAD', labelKey: 'CAD' },
          { value: 'AUD', labelKey: 'AUD' }, { value: 'SAR', labelKey: 'SAR' },
          { value: 'AED', labelKey: 'AED' },
        ],
      },
      { key: 'payPeriod', labelKey: 'payPeriod', layer: 2 },
      { key: 'employeeId', labelKey: 'employeeId', layer: 2, dir: 'ltr' },
      { key: 'department', labelKey: 'department', layer: 2 },
      { key: 'position', labelKey: 'position', layer: 2 },
      { key: 'date', labelKey: 'date', layer: 2, kind: 'date', dir: 'ltr' },
      { key: 'signerRight', labelKey: 'signerRight', layer: 2 },
    ],
    defaults: {
      companyName: 'Northstar Studio LLC',
      employeeName: 'Daniel Brooks',
      baseSalary: '4800.00',
      allowance: '350.00',
      deductions: '620.00',
      currency: 'USD',
      payPeriod: 'November 2026',
      employeeId: '00123',
      department: 'Product Operations',
      position: 'Catalog Specialist',
      date: '2026-11-30',
      signerRight: 'Payroll Department',
    },
  },

  // ========= PURE SIMPLIFIED CHINESE COMMERCIAL (4) =========
  {
    id: 'zh-quotation',
    docLang: 'zh',
    badge: { 'zh-CN': 'CNY · 报价', en: 'CNY · Quote', ar: 'CNY · عرض سعر' },
    title: { 'zh-CN': '报价单', en: 'Quotation (CN)', ar: 'عرض سعر (صيني)' },
    subtitle: { 'zh-CN': '人民币大写 + 可选税率', en: 'CNY capitals + optional tax', ar: 'يوان صيني + ضريبة اختيارية' },
    defaultStamp: 'hidden',
    hasMoneyTotal: true,
    defaultCurrency: 'CNY',
    fields: [
      { key: 'itemDescription', labelKey: 'itemDescription', required: true, layer: 1 },
      { key: 'unitPrice', labelKey: 'unitPrice', required: true, layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'quantity', labelKey: 'quantity', layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'clientOrEmployee', labelKey: 'clientOrEmployee', layer: 1 },
      { key: 'companyName', labelKey: 'companyName', layer: 1 },
      { key: 'dueDate', labelKey: 'validUntil', layer: 1, kind: 'date', dir: 'ltr' },
      { key: 'docNo', labelKey: 'docNo', layer: 2, dir: 'ltr' },
      { key: 'date', labelKey: 'date', layer: 2, kind: 'date', dir: 'ltr' },
      { key: 'taxId', labelKey: 'taxId', layer: 2, dir: 'ltr' },
      { key: 'address', labelKey: 'address', layer: 2 },
      {
        key: 'taxRatePct', labelKey: 'taxRatePct', layer: 2, kind: 'select',
        options: [
          { value: '0', labelKey: 'taxOptionNone' },
          { value: '6', labelKey: 'taxOption6' },
          { value: '13', labelKey: 'taxOption13' },
        ],
      },
      { key: 'paymentTerms', labelKey: 'paymentTerms', layer: 2 },
      { key: 'notes', labelKey: 'notes', layer: 2 },
      { key: 'signerRight', labelKey: 'signerRight', layer: 2 },
    ],
    defaults: {
      companyName: '华星贸易有限公司',
      clientOrEmployee: '杭州云杉服饰有限公司',
      itemDescription: '真丝连衣裙春季打样与质检服务',
      quantity: '4',
      unitPrice: '3200.00',
      dueDate: '2026-12-30',
      docNo: 'QT-20261130',
      date: '2026-11-30',
      taxId: '91330100MA2K88412X',
      address: '浙江省杭州市滨江区江南大道 368 号',
      taxRatePct: '0',
      paymentTerms: '签约付 50%，验收付清余款',
      notes: '本报价含包装与国内运费。',
      signerRight: '陈明 — 销售经理',
    },
  },
  {
    id: 'zh-receipt',
    docLang: 'zh',
    badge: { 'zh-CN': 'CNY · 收据', en: 'CNY · Receipt', ar: 'CNY · إيصال' },
    title: { 'zh-CN': '收款收据', en: 'Receipt (CN)', ar: 'إيصال قبض (صيني)' },
    subtitle: { 'zh-CN': '自动转人民币财务大写', en: 'Auto RMB financial capitals', ar: 'تفقيط مالي صيني تلقائي' },
    defaultStamp: 'blank-slot',
    hasMoneyTotal: true,
    defaultCurrency: 'CNY',
    fields: [
      { key: 'payer', labelKey: 'payer', required: true, layer: 1 },
      { key: 'amount', labelKey: 'amount', required: true, layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'paymentMethod', labelKey: 'paymentMethod', layer: 1 },
      { key: 'description', labelKey: 'description', layer: 1 },
      { key: 'companyName', labelKey: 'companyName', layer: 1 },
      { key: 'docNo', labelKey: 'docNo', layer: 1, dir: 'ltr' },
      { key: 'date', labelKey: 'date', layer: 2, kind: 'date', dir: 'ltr' },
      { key: 'taxId', labelKey: 'taxId', layer: 2, dir: 'ltr' },
      { key: 'address', labelKey: 'address', layer: 2 },
      { key: 'signerLeft', labelKey: 'signerLeft', layer: 2 },
      { key: 'signerRight', labelKey: 'signerRight', layer: 2 },
    ],
    defaults: {
      companyName: '华星贸易有限公司',
      payer: '林晓梅',
      amount: '14464.00',
      paymentMethod: '对公银行转账',
      description: '2026 年第四季度商品供应货款',
      docNo: 'SJ-00123',
      date: '2026-11-30',
      taxId: '91330100MA2K88412X',
      address: '浙江省杭州市滨江区江南大道 368 号',
      signerLeft: '林晓梅',
      signerRight: '王芳（财务）',
    },
  },
  {
    id: 'zh-payslip',
    docLang: 'zh',
    badge: { 'zh-CN': 'CNY · 薪资', en: 'CNY · Payslip', ar: 'CNY · كشف راتب' },
    title: { 'zh-CN': '工资单', en: 'Payslip (CN)', ar: 'كشف راتب (صيني)' },
    subtitle: { 'zh-CN': '基本工资、津贴与实发净额', en: 'Base, allowances & net pay', ar: 'الأساسي والبدلات والصافي' },
    defaultStamp: 'hidden',
    hasMoneyTotal: true,
    defaultCurrency: 'CNY',
    fields: [
      { key: 'employeeName', labelKey: 'employeeName', required: true, layer: 1 },
      { key: 'baseSalary', labelKey: 'baseSalary', required: true, layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'allowance', labelKey: 'allowance', layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'deductions', labelKey: 'deductions', layer: 1, kind: 'number', dir: 'ltr' },
      { key: 'companyName', labelKey: 'companyName', layer: 1 },
      { key: 'payPeriod', labelKey: 'payPeriod', layer: 1 },
      { key: 'employeeId', labelKey: 'employeeId', layer: 2, dir: 'ltr' },
      { key: 'department', labelKey: 'department', layer: 2 },
      { key: 'position', labelKey: 'position', layer: 2 },
      { key: 'date', labelKey: 'date', layer: 2, kind: 'date', dir: 'ltr' },
      { key: 'signerRight', labelKey: 'signerRight', layer: 2 },
    ],
    defaults: {
      companyName: '华星贸易有限公司',
      employeeName: '周子昂',
      baseSalary: '12000.00',
      allowance: '1500.00',
      deductions: '1850.00',
      payPeriod: '2026 年 11 月',
      employeeId: '00123',
      department: '跨境电商部',
      position: '运营主管',
      date: '2026-11-30',
      signerRight: '人力资源部',
    },
  },
  {
    id: 'zh-certificate',
    docLang: 'zh',
    badge: { 'zh-CN': '公文证明', en: 'Letter (CN)', ar: 'شهادة (صينية)' },
    title: { 'zh-CN': '离职 / 在职证明', en: 'Employment Letter (CN)', ar: 'شهادة عمل / نهاية خدمة' },
    subtitle: { 'zh-CN': '标准正文格式 + 留空盖章位', en: 'Formal Chinese prose letter', ar: 'خطاب رسمي بالصينية' },
    defaultStamp: 'blank-slot',
    hasMoneyTotal: false,
    fields: [
      { key: 'employeeName', labelKey: 'employeeName', required: true, layer: 1 },
      { key: 'position', labelKey: 'position', required: true, layer: 1 },
      {
        key: 'certificateType', labelKey: 'certificateType', layer: 1, kind: 'select',
        options: [
          { value: 'employment', labelKey: 'certTypeEmployment' },
          { value: 'departure', labelKey: 'certTypeDeparture' },
        ],
      },
      { key: 'companyName', labelKey: 'companyName', layer: 1 },
      { key: 'startDate', labelKey: 'startDate', layer: 1, kind: 'date', dir: 'ltr' },
      { key: 'endDate', labelKey: 'endDate', layer: 1, kind: 'date', dir: 'ltr' },
      { key: 'employeeId', labelKey: 'employeeId', layer: 2, dir: 'ltr' },
      { key: 'department', labelKey: 'department', layer: 2 },
      { key: 'docNo', labelKey: 'docNo', layer: 2, dir: 'ltr' },
      { key: 'date', labelKey: 'date', layer: 2, kind: 'date', dir: 'ltr' },
      { key: 'address', labelKey: 'address', layer: 2 },
      { key: 'signerRight', labelKey: 'signerRight', layer: 2 },
    ],
    defaults: {
      companyName: '华星贸易有限公司',
      employeeName: '周子昂',
      position: '运营主管',
      certificateType: 'employment',
      startDate: '2023-03-01',
      endDate: '',
      employeeId: '00123',
      department: '跨境电商部',
      docNo: 'ZM-00123',
      date: '2026-11-30',
      address: '浙江省杭州市滨江区江南大道 368 号',
      signerRight: '华星贸易有限公司 人力资源部',
    },
  },
  {
    id: 'ar-certificate-appreciation',
    docLang: 'ar',
    badge: { ar: 'هجري وميلادي', en: 'Hijri and Gregorian', 'zh-CN': '回历与公历' },
    title: { ar: 'شهادة شكر وتقدير', en: 'Certificate of Appreciation (Arabic)', 'zh-CN': '阿语感谢与表彰证书' },
    subtitle: appreciationSubtitle,
    defaultStamp: 'blank-slot',
    hasMoneyTotal: false,
    fields: appreciationFields,
    defaults: {
      clientOrEmployee: 'سَلْمَى بِنْتُ يَاسِين',
      companyName: 'مركز النور للتدريب',
      description: 'تقديرًا لجهودها في إتمام دورة إدارة المشاريع',
      date: '2026-11-30',
      hours: '12',
      docNo: '00123',
      signerRight: 'مدير التدريب',
    },
  },
  {
    id: 'en-certificate',
    docLang: 'en',
    badge: { ar: 'بالإنجليزية', en: 'English', 'zh-CN': '英文' },
    title: { ar: 'شهادة تقدير بالإنجليزية', en: 'Certificate of Appreciation', 'zh-CN': '英文表彰证书' },
    subtitle: appreciationSubtitle,
    defaultStamp: 'blank-slot',
    hasMoneyTotal: false,
    fields: appreciationFields,
    defaults: {
      clientOrEmployee: 'Avery Morgan',
      companyName: 'Northfield Training Center',
      description: 'For completing the Project Management Foundations course.',
      date: '2026-11-30',
      hours: '12',
      docNo: '00123',
      signerRight: 'Training Director',
    },
  },
  {
    id: 'zh-appreciation',
    docLang: 'zh',
    badge: { ar: 'بالصينية المبسطة', en: 'Simplified Chinese', 'zh-CN': '简体中文' },
    title: { ar: 'شهادة تقدير بالصينية', en: 'Certificate of Honor (Chinese)', 'zh-CN': '荣誉证书' },
    subtitle: appreciationSubtitle,
    defaultStamp: 'blank-slot',
    hasMoneyTotal: false,
    fields: appreciationFields,
    defaults: {
      clientOrEmployee: '周子昂',
      companyName: '华星培训中心',
      description: '圆满完成项目管理课程，特颁此证。',
      date: '2026-11-30',
      hours: '12',
      docNo: '00123',
      signerRight: '培训主管',
    },
  },
];

export function templatesForDocLang(docLang: DocLanguage): readonly SimpleTemplateSpec[] {
  return BUILTIN_TEMPLATES.filter((t) => t.docLang === docLang);
}

export function findBuiltinTemplate(id: string): SimpleTemplateSpec | undefined {
  return BUILTIN_TEMPLATES.find((t) => t.id === id);
}

export function parseDecimal(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/,/g, '').trim();
  if (!cleaned) return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

const MAX_PREVIEW_CENTS = 99_999_999_999_999n;

function normalizeArabicDigits(raw: string): string {
  return raw
    .replace(/[\u0660-\u0669]/gu, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/gu, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٫/gu, '.');
}

export function parseDecimalUnitsBigInt(raw: string | undefined, maxPlaces: number, allowArabicDigits = false): bigint | null {
  if (raw === undefined) return null;
  const trimmed = (allowArabicDigits ? normalizeArabicDigits(raw) : raw).trim();
  if (!trimmed || trimmed.length > 64) return null;
  const match = /^([0-9]+)(?:\.([0-9]+))?$/u.exec(trimmed);
  if (!match) return null;
  const frac = match[2] ?? '';
  if (frac.length > maxPlaces) return null;
  return BigInt(match[1]! + frac.padEnd(maxPlaces, '0'));
}

function roundHalfUpBigInt(numerator: bigint, denominator: bigint): bigint {
  return (numerator * 2n + denominator) / (denominator * 2n);
}

function centsToNumber(cents: bigint): number {
  return Number(cents) / 100;
}

function formatCentsPlain(cents: bigint): string {
  const whole = cents / 100n;
  const frac = cents % 100n;
  return `${whole}.${String(frac).padStart(2, '0')}`;
}

export function formatMoney(n: number): string {
  return (Number.isFinite(n) ? n : 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function isNonEmpty(v: string | undefined): boolean {
  return Boolean(v && v.trim().length > 0);
}

/** Exact rational Saudi EOSB Art. 84/85 calculation matching src/core/calculators/saudi-eosb.ts (including 5-year = 1/3 and net deductions). */
export function computeLiveEosb(values: Record<string, string>) {
  const wageHalala = parseDecimalUnitsBigInt(values.monthlyWage, 2, true);
  const reason: 'termination' | 'resignation' = values.settlementReason === 'resignation' ? 'resignation' : 'termination';
  const start = parseGregorianDate(values.startDate?.trim() ?? '');
  const end = parseGregorianDate(values.endDate?.trim() ?? '');
  const invalidWage = wageHalala === null || wageHalala <= 0n || wageHalala > MAX_PREVIEW_CENTS;
  if (invalidWage || !start || !end || end.dayNumber < start.dayNumber) {
    return {
      amount: 0,
      gross: 0,
      deductions: 0,
      completedYears: 0,
      partialDays: 0,
      fiveYearBoundary: false,
      reason,
      invalidWage,
      invalidDates: !start || !end || end.dayNumber < start.dayNumber,
      invalidDateField: !start ? 'startDate' : 'endDate',
      invalidDeductions: undefined as 'invalid-amount' | 'negative-net-pay' | undefined,
    };
  }
  const anniversary = (year: number) => gregorianDayNumber(year, start.month, Math.min(start.day, daysInGregorianMonth(year, start.month)));
  const lastYear = anniversary(end.year) <= end.dayNumber ? end.year : end.year - 1;
  const completedYears = lastYear - start.year;
  const lastAnn = anniversary(lastYear);
  const partialDays = end.dayNumber - lastAnn;
  const daysInYear = anniversary(lastYear + 1) - lastAnn;
  const wholeUnits = Math.min(completedYears, 5) + 2 * Math.max(completedYears - 5, 0);
  const doubledUnits = BigInt(wholeUnits * daysInYear + partialDays * (completedYears < 5 ? 1 : 2));
  const exactlyFive = completedYears === 5 && partialDays === 0;
  const upToFive = completedYears < 5 || exactlyFive;
  const share = completedYears < 2 ? 0n : upToFive ? 1n : completedYears < 10 ? 2n : 3n;
  const numerator = wageHalala * doubledUnits * (reason === 'resignation' ? share : 3n);
  const grossHalala = roundHalfUpBigInt(numerator, 6n * BigInt(daysInYear));
  const rawDeductions = values.deductions?.trim() ?? '';
  let deductionsHalala = 0n;
  let invalidDeductions: 'invalid-amount' | 'negative-net-pay' | undefined;
  if (rawDeductions) {
    const parsedDed = parseDecimalUnitsBigInt(rawDeductions, 2, true);
    if (parsedDed === null || parsedDed > MAX_PREVIEW_CENTS) {
      invalidDeductions = 'invalid-amount';
    } else if (parsedDed > grossHalala) {
      invalidDeductions = 'negative-net-pay';
    } else {
      deductionsHalala = parsedDed;
    }
  }
  const netHalala = invalidDeductions ? 0n : grossHalala - deductionsHalala;
  return {
    amount: centsToNumber(netHalala),
    gross: centsToNumber(grossHalala),
    deductions: centsToNumber(deductionsHalala),
    completedYears,
    partialDays,
    fiveYearBoundary: reason === 'resignation' && exactlyFive,
    reason,
    invalidWage: grossHalala > MAX_PREVIEW_CENTS,
    invalidDates: false,
    invalidDeductions,
  };
}

/** Lightweight RMB financial uppercase preview matching People's Bank of China rules. */
export function previewChineseRmb(amount: number): string {
  const digits = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];
  const units = ['', '拾', '佰', '仟'];
  const big = ['', '万', '亿', '万亿'];
  const centsTotal = Math.round(Math.max(0, amount) * 100);
  if (centsTotal === 0) return '人民币零元整';
  const yuan = Math.floor(centsTotal / 100);
  const jiao = Math.floor((centsTotal % 100) / 10);
  const fen = centsTotal % 10;
  let intText = '';
  if (yuan > 0) {
    const groups: number[] = [];
    let rem = yuan;
    while (rem > 0) {
      groups.push(rem % 10000);
      rem = Math.floor(rem / 10000);
    }
    let needZero = false;
    for (let g = groups.length - 1; g >= 0; g--) {
      const val = groups[g]!;
      if (val === 0) {
        needZero = true;
        continue;
      }
      if (needZero && intText) intText += '零';
      if (intText && val < 1000 && !needZero) intText += '零';
      needZero = false;
      let part = '';
      let zeroInside = false;
      for (let p = 3; p >= 0; p--) {
        const d = Math.floor(val / 10 ** p) % 10;
        if (d === 0) {
          if (part) zeroInside = true;
        } else {
          if (zeroInside) part += '零';
          zeroInside = false;
          part += digits[d]! + units[p]!;
        }
      }
      intText += part + big[g]!;
    }
    intText += '元';
  }
  if (jiao === 0 && fen === 0) return `人民币${intText}整`;
  let frac = '';
  if (jiao > 0) frac += `${digits[jiao]}角`;
  else if (yuan > 0) frac += '零';
  if (fen > 0) frac += `${digits[fen]}分`;
  else frac += '整';
  return `人民币${intText}${frac}`;
}

/** Lightweight English amount-in-words preview for live sticky A4 rendering. */
export function previewEnglishWords(amount: number, currency = 'USD'): string {
  const ones = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
    'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const scales = ['', 'thousand', 'million', 'billion'];
  const names: Record<string, [string, string]> = {
    USD: ['US dollar', 'US dollars'], GBP: ['pound sterling', 'pounds sterling'],
    EUR: ['euro', 'euros'], CAD: ['Canadian dollar', 'Canadian dollars'],
    AUD: ['Australian dollar', 'Australian dollars'], SAR: ['Saudi riyal', 'Saudi riyals'],
    AED: ['UAE dirham', 'UAE dirhams'],
  };
  const under1000 = (n: number): string => {
    const h = Math.floor(n / 100), r = n % 100;
    const hp = h ? `${ones[h]} hundred` : '';
    const rp = r < 20 ? ones[r] : `${tens[Math.floor(r / 10)]}${r % 10 ? '-' + ones[r % 10] : ''}`;
    return [hp, rp].filter(Boolean).join(' ');
  };
  const totalCents = Math.round(Math.max(0, amount) * 100);
  const whole = Math.floor(totalCents / 100);
  const cents = totalCents % 100;
  let words = 'zero';
  if (whole > 0) {
    const parts: string[] = [];
    let rem = whole, idx = 0;
    while (rem > 0) {
      const chunk = rem % 1000;
      if (chunk) parts.unshift([under1000(chunk), scales[idx]].filter(Boolean).join(' '));
      rem = Math.floor(rem / 1000);
      idx++;
    }
    words = parts.join(' ');
  }
  const [sing, plur] = names[currency] ?? [currency, currency];
  const label = whole === 1 ? sing : plur;
  const suffix = cents > 0 ? ` and ${String(cents).padStart(2, '0')}/100` : ' only';
  const sentence = `${words} ${label}${suffix}`;
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

/** Lightweight Arabic Tafqeet preview (real PDF uses full src/core/tafqeet/engine.ts). */
export function previewArabicTafqeet(amount: number): string {
  const totalHalala = Math.round(Math.max(0, amount) * 100);
  const riyals = Math.floor(totalHalala / 100);
  const halala = totalHalala % 100;
  const ones = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة',
    'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
  const tens = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  const hundreds = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
  const spellUnder1000 = (n: number): string => {
    if (n === 0) return '';
    const parts: string[] = [];
    const h = Math.floor(n / 100), r = n % 100;
    if (h) parts.push(hundreds[h]!);
    if (r > 0 && r < 20) parts.push(ones[r]!);
    else if (r >= 20) {
      const o = r % 10, t = Math.floor(r / 10);
      parts.push(o ? `${ones[o]} و${tens[t]}` : tens[t]!);
    }
    return parts.join(' و');
  };
  const spell = (n: number): string => {
    if (n === 0) return 'صفر';
    const parts: string[] = [];
    const m = Math.floor(n / 1_000_000);
    const th = Math.floor((n % 1_000_000) / 1000);
    const rem = n % 1000;
    if (m) parts.push(m === 1 ? 'مليون' : m === 2 ? 'مليونان' : `${spellUnder1000(m)} مليون`);
    if (th) parts.push(th === 1 ? 'ألف' : th === 2 ? 'ألفان' : th <= 10 ? `${spellUnder1000(th)} آلاف` : `${spellUnder1000(th)} ألف`);
    if (rem) parts.push(spellUnder1000(rem));
    return parts.join(' و');
  };
  const riyalText = `${spell(riyals)} ريال سعودي`;
  const halalaText = halala > 0 ? ` و${spell(halala)} هللة` : '';
  return `فقط ${riyalText}${halalaText} لا غير`;
}

export function formatHijriPreview(
  isoDate: string | undefined,
  converter?: (iso: string) => { hijriArabic: string },
): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate) || !converter) return '';
  try {
    return converter(isoDate).hijriArabic;
  } catch {
    return '';
  }
}

export interface TemplateSummary {
  total: number;
  subtotal: number;
  taxAmount: number;
  currency: string;
  totalPlain?: string;
  amountInWords?: string;
  estimatedGosi?: number;
  eosb?: ReturnType<typeof computeLiveEosb>;
  invalidField?: string;
  invalidCode?: string;
}

function mapCommercialErrorField(field: string | undefined, templateId: BuiltinTemplateId): string {
  if (!field) return templateId.includes('payslip') ? 'baseSalary' : templateId.includes('receipt') ? 'amount' : 'unitPrice';
  if (field.endsWith('.quantity')) return 'quantity';
  if (field.endsWith('.unitPrice')) return 'unitPrice';
  if (field.endsWith('.description')) return 'itemDescription';
  if (field.startsWith('allowances.')) return 'allowance';
  if (field.startsWith('deductions')) return 'deductions';
  if (field === 'netPay') return 'deductions';
  if (field === 'subtotal' || field === 'total') return 'unitPrice';
  return field;
}

function parsePlannedMoney(formatted: string | undefined): number {
  if (!formatted) return 0;
  const match = /([0-9]+(?:\.[0-9]+)?)$/u.exec(formatted.trim());
  return match ? Number(match[1]) : 0;
}

function isNonZeroRaw(raw: string | undefined): boolean {
  const trimmed = raw?.trim();
  if (!trimmed) return false;
  const units = parseDecimalUnitsBigInt(trimmed, 2);
  return units === null || units > 0n;
}

function computeItemsSummaryBigInt(
  values: Record<string, string>,
  currency: string,
  allowArabicDigits = false,
): TemplateSummary {
  const priceCents = parseDecimalUnitsBigInt(values.unitPrice, 2, allowArabicDigits);
  if (priceCents === null || priceCents > MAX_PREVIEW_CENTS) {
    return { total: 0, subtotal: 0, taxAmount: 0, currency, invalidField: 'unitPrice', invalidCode: 'invalid-amount' };
  }
  const rawQty = values.quantity?.trim() ?? '';
  const qtyUnits = rawQty ? parseDecimalUnitsBigInt(rawQty, 3, allowArabicDigits) : 1000n;
  if (qtyUnits === null || qtyUnits <= 0n || qtyUnits > 999_999_999n) {
    return { total: 0, subtotal: 0, taxAmount: 0, currency, invalidField: 'quantity', invalidCode: 'invalid-quantity' };
  }
  const subtotalCents = roundHalfUpBigInt(priceCents * qtyUnits, 1000n);
  if (subtotalCents > MAX_PREVIEW_CENTS) {
    return { total: 0, subtotal: 0, taxAmount: 0, currency, invalidField: 'unitPrice', invalidCode: 'amount-out-of-range' };
  }
  const rawRate = values.taxRatePct?.trim() ?? '';
  const rateUnits = rawRate ? parseDecimalUnitsBigInt(rawRate, 2, allowArabicDigits) : 0n;
  if (rateUnits === null || rateUnits > 10_000n) {
    return { total: 0, subtotal: 0, taxAmount: 0, currency, invalidField: 'taxRatePct', invalidCode: 'invalid-tax-rate' };
  }
  const taxCents = rateUnits > 0n ? roundHalfUpBigInt(subtotalCents * rateUnits, 10_000n) : 0n;
  const totalCents = subtotalCents + taxCents;
  if (totalCents > MAX_PREVIEW_CENTS) {
    return { total: 0, subtotal: 0, taxAmount: 0, currency, invalidField: 'unitPrice', invalidCode: 'amount-out-of-range' };
  }
  return {
    total: centsToNumber(totalCents),
    subtotal: centsToNumber(subtotalCents),
    taxAmount: centsToNumber(taxCents),
    totalPlain: formatCentsPlain(totalCents),
    currency,
  };
}

export function computeTemplateSummary(
  template: SimpleTemplateSpec,
  values: Record<string, string>,
  preparePayroll?: typeof import('../../core/saudi-payroll/gosi-wps').prepareSalaryPayslip,
  planCommercial?: typeof import('../../core/commercial/plan').planCommercialDocument,
): TemplateSummary {
  if (isAppreciationCertificate(template.id)) {
    return { total: 0, subtotal: 0, taxAmount: 0, currency: '' };
  }
  const currency = values.currency || template.defaultCurrency || 'USD';
  if (template.id === 'eosb-settlement') {
    const eosb = computeLiveEosb(values);
    const invalidField = eosb.invalidWage ? 'monthlyWage' : eosb.invalidDates ? eosb.invalidDateField : eosb.invalidDeductions ? 'deductions' : undefined;
    const invalidCode = eosb.invalidWage ? 'invalid-amount' : eosb.invalidDates ? 'invalid-date' : eosb.invalidDeductions;
    return {
      total: eosb.amount,
      subtotal: eosb.gross,
      taxAmount: 0,
      currency: 'SAR',
      eosb,
      ...(invalidField ? { invalidField, invalidCode } : {}),
    };
  }
  if (template.id === 'salary-payslip') {
    if (!preparePayroll) return { total: 0, subtotal: 0, taxAmount: 0, currency: 'SAR' };
    try {
      const slip = preparePayroll(salaryPayslipFields(values), { nationality: values.payrollNationality });
      return {
        total: Number(slip.netPay),
        subtotal: Number(slip.grossMinorUnits) / 100,
        taxAmount: 0,
        currency: 'SAR',
        estimatedGosi: slip.estimated ? Number(slip.values.GOSI) : undefined,
      };
    } catch {
      // The user can enter a partial amount before export reveals its validation error.
      return { total: 0, subtotal: 0, taxAmount: 0, currency: 'SAR' };
    }
  }
  if (template.id === 'zh-certificate') {
    return { total: 0, subtotal: 0, taxAmount: 0, currency: 'CNY' };
  }
  if (template.id === 'receipt-voucher') {
    const cents = parseDecimalUnitsBigInt(values.amount, 2, true);
    if (cents === null || cents > MAX_PREVIEW_CENTS) {
      return { total: 0, subtotal: 0, taxAmount: 0, currency: 'SAR', invalidField: 'amount', invalidCode: 'invalid-amount' };
    }
    const amt = centsToNumber(cents);
    return { total: amt, subtotal: amt, taxAmount: 0, totalPlain: formatCentsPlain(cents), currency: 'SAR' };
  }
  if (template.id === 'quotation') {
    return computeItemsSummaryBigInt(values, 'SAR', true);
  }

  // Pure EN / ZH commercial templates: prefer exact planCommercialDocument when loaded
  if (planCommercial) {
    const req = buildP2RequestForBuiltin(template, values, { mode: 'hidden' });
    if (req.kind === 'commercial') {
      const attempt = (input: CommercialPdfInput) => planCommercial(req.templateId, input);
      const tryPlan = () => {
        try {
          return attempt(req.input);
        } catch (err) {
          if (typeof err === 'object' && err !== null && 'code' in err && err.code === 'required-field' && 'field' in err) {
            const field = String(err.field ?? '');
            if (field === 'clientOrEmployee' || field === 'lineItems.0.description') {
              const patched: CommercialPdfInput = {
                ...req.input,
                clientOrEmployee: req.input.clientOrEmployee || 'Party',
                ...(req.input.lineItems ? {
                  lineItems: req.input.lineItems.map((item) => ({ ...item, description: item.description || 'Item' })),
                } : {}),
              };
              return attempt(patched);
            }
          }
          throw err;
        }
      };
      try {
        const plan = tryPlan();
        const totalEntry = plan.totals.find((t) => t.key === 'total');
        const subtotalEntry = plan.totals.find((t) => t.key === 'subtotal');
        const taxEntry = plan.totals.find((t) => t.key === 'tax');
        const total = parsePlannedMoney(totalEntry?.value);
        const subtotal = subtotalEntry ? parsePlannedMoney(subtotalEntry.value) : total;
        const taxAmount = taxEntry ? parsePlannedMoney(taxEntry.value) : 0;
        const totalPlainMatch = /([0-9]+(?:\.[0-9]+)?)$/u.exec(totalEntry?.value?.trim() ?? '');
        return {
          total,
          subtotal,
          taxAmount,
          currency: plan.currency ?? currency,
          totalPlain: totalPlainMatch?.[1],
          amountInWords: plan.amountInWords,
        };
      } catch (err) {
        if (typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string') {
          const field = 'field' in err && typeof err.field === 'string' ? err.field : undefined;
          return {
            total: 0,
            subtotal: 0,
            taxAmount: 0,
            currency,
            invalidField: mapCommercialErrorField(field, template.id),
            invalidCode: err.code,
          };
        }
      }
    }
  }

  // Exact BigInt SSR / pre-hydration fallback matching planCommercialDocument 1:1
  if (template.id === 'en-payslip' || template.id === 'zh-payslip') {
    const basicCents = parseDecimalUnitsBigInt(values.baseSalary, 2);
    if (basicCents === null || basicCents > MAX_PREVIEW_CENTS) {
      return { total: 0, subtotal: 0, taxAmount: 0, currency, invalidField: 'baseSalary', invalidCode: 'invalid-amount' };
    }
    const rawAllow = values.allowance?.trim() ?? '';
    const allowCents = rawAllow ? parseDecimalUnitsBigInt(rawAllow, 2) : 0n;
    if (allowCents === null || allowCents > MAX_PREVIEW_CENTS) {
      return { total: 0, subtotal: 0, taxAmount: 0, currency, invalidField: 'allowance', invalidCode: 'invalid-amount' };
    }
    const rawDed = values.deductions?.trim() ?? '';
    const dedCents = rawDed ? parseDecimalUnitsBigInt(rawDed, 2) : 0n;
    if (dedCents === null || dedCents > MAX_PREVIEW_CENTS) {
      return { total: 0, subtotal: 0, taxAmount: 0, currency, invalidField: 'deductions', invalidCode: 'invalid-amount' };
    }
    const grossCents = basicCents + allowCents;
    if (dedCents > grossCents) {
      return { total: 0, subtotal: centsToNumber(grossCents), taxAmount: 0, currency, invalidField: 'deductions', invalidCode: 'negative-net-pay' };
    }
    const netCents = grossCents - dedCents;
    return { total: centsToNumber(netCents), subtotal: centsToNumber(grossCents), taxAmount: 0, totalPlain: formatCentsPlain(netCents), currency };
  }
  if (template.id === 'en-receipt' || template.id === 'zh-receipt') {
    const amtCents = parseDecimalUnitsBigInt(values.amount, 2);
    if (amtCents === null || amtCents > MAX_PREVIEW_CENTS) {
      return { total: 0, subtotal: 0, taxAmount: 0, currency, invalidField: 'amount', invalidCode: 'invalid-amount' };
    }
    const amt = centsToNumber(amtCents);
    return { total: amt, subtotal: amt, taxAmount: 0, totalPlain: formatCentsPlain(amtCents), currency };
  }
  // items-based (en-invoice / en-quotation / zh-quotation)
  return computeItemsSummaryBigInt(values, currency, false);
}

function optStr(v: string | undefined): string | undefined {
  const trimmed = v?.trim();
  return trimmed ? trimmed : undefined;
}

function salaryPayslipFields(values: Record<string, string>): Record<string, string> {
  const fields = { PaySlipNo: values.docNo, EmployeeName: values.employeeName, GregorianDate: values.date, Basic: values.baseSalary,
    Housing: values.housing, Transport: values.transport, GOSI: values.gosi, Deductions: values.deductions };
  const output = Object.fromEntries(Object.entries(fields).flatMap(([key, value]) => {
    const clean = optStr(value);
    return clean ? [[key, clean]] : [];
  }));
  if (values.employeeId !== undefined && values.employeeId !== '') output.EmployeeID = values.employeeId;
  output.Currency = values.currency || 'SAR';
  return output;
}

/** Build the exact P2PdfRequest for P2-Core, omitting ALL blank optional fields (AF-08). */
export function buildP2RequestForBuiltin(
  template: SimpleTemplateSpec,
  values: Record<string, string>,
  stamp: StampInput,
): P2PdfRequest {
  if (isAppreciationCertificate(template.id)) {
    const input: CommercialPdfInput = { stamp };
    for (const { key } of appreciationFields) {
      const value = optStr(values[key]);
      if (value !== undefined) input[key] = value;
    }
    return { kind: 'commercial', templateId: template.id, input };
  }
  if (template.docLang === 'ar') {
    const menaId = template.id as P2MenaTemplateId;
    const menaValues: Record<string, string> = {};
    const put = (key: string, val: string | undefined) => {
      const cleaned = optStr(val);
      if (cleaned) menaValues[key] = cleaned;
    };
    if (menaId === 'eosb-settlement') {
      put('EmployeeName', values.employeeName);
      put('EmployeeID', values.employeeId);
      put('StartDate', values.startDate);
      put('EndDate', values.endDate);
      put('MonthlyWage', values.monthlyWage);
      menaValues.Currency = 'SAR';
      const eosbDeductions = optStr(values.deductions);
      const input: MenaPdfInput = {
        values: menaValues,
        settlementReason: values.settlementReason === 'resignation' ? 'resignation' : 'termination',
        ...(eosbDeductions ? { eosbDeductions } : {}),
        stamp,
      };
      return { kind: 'mena', templateId: menaId, input };
    }
    if (menaId === 'salary-payslip') {
      const { payrollNationality: nationality, payrollNationalId: nationalId, payrollIban: iban, payrollNetPay: netPay } = values;
      return { kind: 'mena', templateId: menaId, input: { values: salaryPayslipFields(values), stamp,
        ...((nationality || nationalId || iban || netPay) && { saudiPayroll: { nationality, nationalId, iban, netPay } }),
      } };
    }
    if (menaId === 'receipt-voucher') {
      put('VoucherNo', values.docNo);
      put('IssueDate', values.date);
      menaValues.VoucherType = 'قبض / Receipt';
      put('PaymentMethod', values.paymentMethod);
      put('PartyName', values.payer);
      put('Description', values.description);
      put('Amount', values.amount);
      menaValues.Currency = 'SAR';
      return { kind: 'mena', templateId: menaId, input: { values: menaValues, stamp } };
    }
    // quotation
    const summary = computeTemplateSummary(template, values);
    put('QuotationNo', values.docNo);
    put('IssueDate', values.date);
    put('SellerName', values.companyName);
    put('ValidUntil', values.validUntil);
    put('CustomerName', values.clientOrEmployee);
    put('Description', values.itemDescription);
    menaValues.Amount = summary.totalPlain ?? summary.total.toFixed(2);
    menaValues.Currency = 'SAR';
    return { kind: 'mena', templateId: menaId, input: { values: menaValues, stamp } };
  }

  // Commercial EN / ZH templates — strictly omit empty optional fields so P2-Core compacts rows upward!
  const commercialId = template.id as CommercialTemplateId;
  const input: CommercialPdfInput = {
    companyName: optStr(values.companyName),
    taxId: optStr(values.taxId),
    docNo: optStr(values.docNo),
    date: optStr(values.date),
    dueDate: optStr(values.dueDate),
    address: optStr(values.address),
    paymentTerms: optStr(values.paymentTerms),
    paymentMethod: optStr(values.paymentMethod),
    description: optStr(values.description),
    employeeId: optStr(values.employeeId),
    department: optStr(values.department),
    position: optStr(values.position),
    payPeriod: optStr(values.payPeriod),
    startDate: optStr(values.startDate),
    endDate: optStr(values.endDate),
    notes: optStr(values.notes),
    signerLeft: optStr(values.signerLeft),
    signerRight: optStr(values.signerRight),
    stamp,
  };

  if (template.docLang === 'en') {
    input.currency = (values.currency || 'USD') as EnglishCurrency;
  } else {
    input.currency = 'CNY';
  }

  if (commercialId === 'en-invoice' || commercialId === 'en-quotation' || commercialId === 'zh-quotation') {
    input.clientOrEmployee = optStr(values.clientOrEmployee);
    input.lineItems = [{
      description: values.itemDescription?.trim() ?? '',
      unitPrice: values.unitPrice?.trim() ?? '',
      quantity: optStr(values.quantity) ?? '1',
    }];
    if (isNonZeroRaw(values.taxRatePct)) input.taxRatePct = values.taxRatePct!.trim();
  } else if (commercialId === 'en-receipt' || commercialId === 'zh-receipt') {
    input.clientOrEmployee = optStr(values.payer);
    input.amount = values.amount?.trim() ?? '';
  } else if (commercialId === 'en-payslip' || commercialId === 'zh-payslip') {
    input.clientOrEmployee = optStr(values.employeeName);
    input.baseSalary = values.baseSalary?.trim() ?? '';
    if (isNonZeroRaw(values.allowance)) {
      input.allowances = [{ description: template.docLang === 'zh' ? '津贴补贴' : 'Allowance', amount: values.allowance!.trim() }];
    }
    if (isNonZeroRaw(values.deductions)) {
      input.deductions = [{ description: template.docLang === 'zh' ? '各项扣款' : 'Deductions', amount: values.deductions!.trim() }];
    }
  } else if (commercialId === 'zh-certificate') {
    input.clientOrEmployee = optStr(values.employeeName);
    input.position = optStr(values.position);
    input.certificateType = values.certificateType === 'departure' ? 'departure' : 'employment';
  }

  return { kind: 'commercial', templateId: commercialId, input };
}
