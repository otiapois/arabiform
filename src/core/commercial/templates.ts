import type { StampInput } from '../stamp/embed-stamp';
import { APPRECIATION_CERTIFICATE_IDS, CERTIFICATE_TEMPLATES } from './certificate-templates';
import type { EnglishCurrency } from './english-words';

export const COMMERCIAL_TEMPLATE_IDS = [
  'en-invoice', 'en-receipt', 'en-quotation', 'en-payslip',
  'zh-quotation', 'zh-receipt', 'zh-payslip', 'zh-certificate',
  ...APPRECIATION_CERTIFICATE_IDS,
] as const;

export type CommercialTemplateId = typeof COMMERCIAL_TEMPLATE_IDS[number];
export type CommercialLanguage = 'ar' | 'en' | 'zh';
type LegacyCommercialKind = 'items' | 'receipt' | 'payslip' | 'certificate';
export type CommercialKind = LegacyCommercialKind | 'appreciation';

export interface CommercialLineItem {
  description: string;
  unitPrice: string;
  quantity?: string | number;
}

export interface CommercialPayComponent {
  description?: string;
  amount?: string;
}

export interface CommercialPdfInput {
  companyName?: string;
  taxId?: string;
  docNo?: string;
  date?: string;
  dueDate?: string;
  clientOrEmployee?: string;
  address?: string;
  paymentTerms?: string;
  paymentMethod?: string;
  description?: string;
  hours?: string;
  employeeId?: string;
  department?: string;
  position?: string;
  payPeriod?: string;
  startDate?: string;
  endDate?: string;
  certificateType?: 'employment' | 'departure';
  lineItems?: readonly CommercialLineItem[];
  amount?: string;
  baseSalary?: string;
  taxRatePct?: string | number;
  allowances?: readonly CommercialPayComponent[];
  deductions?: readonly CommercialPayComponent[];
  currency?: EnglishCurrency | 'CNY';
  notes?: string;
  signerLeft?: string;
  signerRight?: string;
  stamp?: StampInput;
}

export interface CommercialTemplateDefinition {
  id: CommercialTemplateId;
  language: CommercialLanguage;
  title: string;
  kind: CommercialKind;
  defaultCurrency?: 'USD' | 'CNY';
  requiredFields: readonly string[];
  optionalFields: readonly (keyof CommercialPdfInput)[];
}

const common = ['companyName', 'taxId', 'docNo', 'date', 'address', 'notes', 'signerLeft', 'signerRight', 'stamp'] as const;
const optionalByKind = {
  items: [...common, 'clientOrEmployee', 'dueDate', 'paymentTerms', 'taxRatePct'],
  receipt: [...common, 'paymentTerms', 'paymentMethod', 'description'],
  payslip: [...common, 'employeeId', 'department', 'position', 'payPeriod', 'allowances', 'deductions'],
  certificate: [...common, 'employeeId', 'department', 'startDate', 'endDate', 'certificateType'],
} as const satisfies Record<LegacyCommercialKind, readonly (keyof CommercialPdfInput)[]>;
const requiredByKind = {
  items: ['lineItems.description', 'lineItems.unitPrice'],
  receipt: ['clientOrEmployee', 'amount'],
  payslip: ['clientOrEmployee', 'baseSalary'],
  certificate: ['clientOrEmployee', 'position'],
} as const;

function define(id: CommercialTemplateId, language: 'en' | 'zh', title: string, kind: LegacyCommercialKind) {
  return { id, language, title, kind, requiredFields: requiredByKind[kind],
    optionalFields: language === 'en' ? [...optionalByKind[kind], 'currency'] : optionalByKind[kind],
    ...(kind !== 'certificate' && { defaultCurrency: language === 'en' ? 'USD' : 'CNY' }) } satisfies CommercialTemplateDefinition;
}

export const COMMERCIAL_TEMPLATES = {
  'en-invoice': define('en-invoice', 'en', 'Invoice', 'items'),
  'en-receipt': define('en-receipt', 'en', 'Receipt', 'receipt'),
  'en-quotation': define('en-quotation', 'en', 'Quotation', 'items'),
  'en-payslip': define('en-payslip', 'en', 'Payslip', 'payslip'),
  'zh-quotation': define('zh-quotation', 'zh', '报价单', 'items'),
  'zh-receipt': define('zh-receipt', 'zh', '收款收据', 'receipt'),
  'zh-payslip': define('zh-payslip', 'zh', '工资单', 'payslip'),
  'zh-certificate': define('zh-certificate', 'zh', '在职证明', 'certificate'),
  ...CERTIFICATE_TEMPLATES,
} as const satisfies Record<CommercialTemplateId, CommercialTemplateDefinition>;

const en = {
  taxId: 'Tax ID', docNo: 'Document number', date: 'Issue date', dueDate: 'Due date', validUntil: 'Valid until',
  address: 'Address', paymentTerms: 'Payment terms', paymentMethod: 'Payment method', description: 'Description',
  client: 'Customer', payer: 'Payer', employee: 'Employee name', employeeId: 'Employee ID',
  department: 'Department', position: 'Position', payPeriod: 'Pay period', startDate: 'Start date', endDate: 'End date',
  item: 'Description', quantity: 'Quantity', unitPrice: 'Unit price', amount: 'Amount', basic: 'Base salary',
  allowance: 'Allowance', deduction: 'Deduction', subtotal: 'Subtotal', taxRatePct: 'Tax rate', tax: 'Tax',
  total: 'Total', paid: 'Amount received', net: 'Net pay', amountInWords: 'Amount in words', notes: 'Notes',
  signerLeft: 'Counterparty signature', signerRight: 'Authorized signatory',
};

const zh: typeof en = {
  taxId: '统一社会信用代码', docNo: '单据编号', date: '出具日期', dueDate: '到期日', validUntil: '有效期至',
  address: '地址', paymentTerms: '付款条件', paymentMethod: '付款方式', description: '款项说明',
  client: '客户名称', payer: '付款人', employee: '员工姓名', employeeId: '员工编号',
  department: '部门', position: '职位', payPeriod: '工资期间', startDate: '入职日期', endDate: '离职日期',
  item: '项目', quantity: '数量', unitPrice: '单价', amount: '金额', basic: '基本工资',
  allowance: '津贴', deduction: '扣款', subtotal: '小计', taxRatePct: '税率', tax: '税额',
  total: '价税合计', paid: '实收金额', net: '实发净额', amountInWords: '人民币大写', notes: '备注',
  signerLeft: '对方签字', signerRight: '授权签字人',
};

export const commercialLabels = { en, zh };
