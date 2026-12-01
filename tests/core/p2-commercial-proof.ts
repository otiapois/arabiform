import type { CommercialPdfInput } from '../../src/core/commercial/index';

export const p2CommercialTemplates = [
  'en-invoice', 'en-receipt', 'en-quotation', 'en-payslip',
  'zh-quotation', 'zh-receipt', 'zh-payslip', 'zh-certificate',
] as const;

export type P2CommercialTemplate = (typeof p2CommercialTemplates)[number];

export const appreciationSamples = {
  'ar-certificate-appreciation': {
    title: 'شهادة شكر وتقدير', clientOrEmployee: 'مُحَمَّد سَالِم', companyName: 'مركز التدريب',
    description: 'تقديرًا لمساهمتك المتميزة في التدريب', signerRight: 'مدير التدريب',
  },
  'en-certificate': {
    title: 'Certificate of Appreciation', clientOrEmployee: 'Alex Morgan', companyName: 'Northwind Studio',
    description: 'In recognition of excellent service', signerRight: 'Training Director',
  },
  'zh-appreciation': {
    title: '荣誉证书', clientOrEmployee: '张三', companyName: '华星培训中心',
    description: '感谢您在培训中的出色贡献', signerRight: '培训主任',
  },
} as const;

export const appreciationTemplateIds = Object.keys(appreciationSamples) as (keyof typeof appreciationSamples)[];

export function commercialSample(template: P2CommercialTemplate, full: boolean): CommercialPdfInput {
  const chinese = template.startsWith('zh-');
  const clientOrEmployee = chinese ? '张三' : 'Alex Morgan';
  const amount = chinese ? '14464.00' : '3175.20';
  const common: CommercialPdfInput = full ? {
    companyName: chinese ? '华星贸易有限公司' : 'Northwind Parts',
    taxId: '00918432',
    docNo: '00123',
    date: '2026-11-30',
    dueDate: '2026-12-15',
    address: chinese ? '上海市浦东新区' : '24 Willow Avenue',
    paymentTerms: chinese ? '银行转账' : 'Bank transfer',
    notes: chinese ? '请核对单据编号。' : 'Please quote the document number.',
    signerLeft: chinese ? '李明' : 'Casey Kim',
    signerRight: chinese ? '王华' : 'Jordan Lee',
  } : {
    companyName: '', taxId: '', dueDate: '', notes: '  ', signerLeft: '', signerRight: '',
  };
  switch (template) {
    case 'zh-certificate':
      return { ...common, clientOrEmployee, position: '工程师' };
    case 'en-payslip':
    case 'zh-payslip':
      return {
        ...common, clientOrEmployee, baseSalary: amount,
        allowances: [{ description: chinese ? '住房津贴' : 'Housing allowance', amount: full ? '100.50' : '0.00' }],
        deductions: [{ description: chinese ? '其他扣款' : 'Other deduction', amount: full ? '50.25' : '0.00' }],
      };
    case 'en-receipt':
    case 'zh-receipt':
      return { ...common, clientOrEmployee, amount };
    default:
      return {
        ...common, clientOrEmployee: full ? clientOrEmployee : '',
        lineItems: [{ description: chinese ? '精密零件' : 'Precision parts', unitPrice: amount, quantity: '1' }],
        taxRatePct: full ? '5.00' : 0,
      };
  }
}

// A synthetic 240×160 mark with transparent padding, unrelated to any real seal.
export const commercialStampPng = [
  'iVBORw0KGgoAAAANSUhEUgAAAPAAAACgCAYAAAAy2+FlAAAC9ElEQVR42u3dvXHbQBSF0cUbtMFMHbAU1clS1AEzNaJIMxwG',
  '0uiHxN5954SObAMf75KwqTEAAAAAAAAAAAAAAAAAAAAAAADgWNsMv4nL6Xx1KUjz+v720jZg0SLmwICFi5D/T4kXcu/xTbiQ',
  'u8YlXsi998tfM+Qq6wu5DWyz/MZneKYGaff37mE4/P6+PfqUuR316iRcui3yI+55H2LB8CGWYzOO1CsE7JNneF4bZX0h9972',
  'Hhi8BwYEDAgYBAwIGBAwIGAQMCBgQMAgYEDAgIABAYOAAQHD8O0vAoZxOZ2vn/F2j7i8WuM6Cjjiorv4a6yuqBsFfH9xRbzm',
  '6na9rtXxwos4f3VZPODvLrwbY733uh2v6d754l9O56vvqV7jQ6qu17G63wCWOP+43PlFuHw7voiTV7f7Car8iAsRW10Bixir',
  'K2ARW12rK2ARW93hMdJSEYvSoyEL3GiJBe+4LGARW13HZQGL2OoiYBFbXQGLGKsrYN8GYXWtroA9I05bXeEKWMSOywhYxI7L',
  'Ahax1bW6Ahax1UXAIra6AqZ7xFZXwCL2aAgBi9hxGQGL2HFZwCJeKWKrK2ARh0ZsdQUs4sCIra6ARRwasdUVMIERezQkYAIj',
  'dlwWMKEROy4LmMC1sroCJvT7tayugAmM2OoKmNCIrS4CDozYoyEEHBix4zICHpn/K8hxGQEHPiO2ugg4NGKri4BDI7a6CLjR',
  'v9ayugImMGLhCpjQiIWLgAMjtroIODRi4SLgiSP+6tfFi4AnjvinUYOAJ4n4NtLbXxMvAg48TgsXAYOAAQEDAgYEDAIGBAwI',
  'GAQMCBgQMCBgEDAgYEDAgIBBwICAgekD/utPpYcR+iNiIwL2XU7wvDaqyysVrHhPew8MwbajX5EcuemwvI+6z/dZ/gKEjCPz',
  'RAvsvS48/pRZ6T+ZHrrG60MsGP4hhxWGg+79bXj+C7GjVav+wWD1eJ++wNYY4S4SsJgRLQAAAAAAAAAAAAAAAAAAAAAAAOT7',
  'AIv8cQyqeMEFAAAAAElFTkSuQmCC',
].join('');

export function commercialStampBytes(): Uint8Array {
  return Uint8Array.from(atob(commercialStampPng), character => character.charCodeAt(0));
}
