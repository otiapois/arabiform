import { GREGORIAN_DATE_COLUMN, HIJRI_DATE_FIELD } from '../calculators/hijri-fields';
import type { StarterTemplate } from '../studio/templates';
import { MENA_SALARY_PAYSLIP_SUBJECT, PAYROLL_COMPONENTS, TAFQEET_FIELD } from '../tafqeet/fields';

const a4: [number, number] = [595.28, 841.89];
const text = (name: string, en: string, ar: string) => ({ name, kind: 'text', label: [en, ar] } as const);
const ltr = (name: string, en: string, ar: string) => ({ ...text(name, en, ar), alignment: 'ltr' } as const);
const currency = ltr('Currency', 'Currency', 'العملة');
const tafqeet = { ...text(TAFQEET_FIELD, 'Amount in words', 'المبلغ كتابةً'), multiline: true, alignment: 'rtl' } as const;
const slipNo = ltr('PaySlipNo', 'Payslip number', 'رقم كشف الراتب');
const employeeId = ltr('EmployeeID', 'Employee ID', 'الرقم الوظيفي');
const employee = [text('EmployeeName', 'Employee name', 'اسم الموظف'), ltr(GREGORIAN_DATE_COLUMN, 'Gregorian date', 'التاريخ الميلادي')];
const basic = ltr('Basic', 'Basic pay', 'الراتب الأساسي');
const housing = ltr('Housing', 'Housing allowance', 'بدل السكن');
const transport = ltr('Transport', 'Transport allowance', 'بدل النقل');
const deductions = ltr('Deductions', 'Other deductions', 'خصومات أخرى');
const net = ltr('Amount', 'Net pay', 'صافي الراتب');
const hijri = { ...text(HIJRI_DATE_FIELD, 'Tabular Hijri date', 'التاريخ الهجري الحسابي'), alignment: 'rtl' } as const;

export const menaProcurementPayrollStarters = {
  'purchase-order': {
    size: a4,
    title: ['Purchase Order', 'أمر شراء'],
    introduction: ['Record the supplier, requested items, quantities and order total.', 'سجّل المورّد والأصناف المطلوبة وكمياتها وإجمالي الطلب.'],
    rows: [
      [ltr('OrderNo', 'PO number', 'رقم أمر الشراء'), ltr('IssueDate', 'Issue date', 'تاريخ الإصدار')],
      [text('SupplierName', 'Supplier', 'المورّد')],
      [text('Item1', 'Item 1', 'الصنف الأول'), ltr('Quantity1', 'Quantity', 'الكمية')],
      [text('Item2', 'Item 2', 'الصنف الثاني'), ltr('Quantity2', 'Quantity', 'الكمية')],
      [ltr('Amount', 'Order total', 'إجمالي الطلب'), currency],
      [tafqeet],
    ],
    sampleHeaders: ['OrderNo', 'IssueDate', 'SupplierName', 'Item1', 'Quantity1', 'Item2', 'Quantity2', 'Amount', 'Currency'],
    sampleRows: [
      ['PO-00123', '2026-11-30', 'مُؤَسَّسَةٌ نَمُوذَجِيَّةٌ', 'أَقْلَامٌ', '12', 'دَفَاتِرُ', '8', '1250.50', 'SAR'],
      ['PO-00007', '2026-12-01', 'Example Supplies', 'Pens', '4', 'Notebooks', '2', '23.015', 'KWD'],
    ],
  },
  'salary-payslip': {
    size: a4,
    title: ['Salary Payslip', 'كشف راتب / مفردات مرتب'],
    subject: MENA_SALARY_PAYSLIP_SUBJECT,
    introduction: ['Net pay uses the supplied earnings and deductions, including GOSI.', 'يُحسب صافي الراتب من المستحقات والخصومات المدخلة، ومنها اشتراك التأمينات.'],
    rows: [
      [slipNo, employeeId],
      employee,
      [basic, housing],
      [transport, ltr('GOSI', 'GOSI deduction', 'خصم التأمينات')],
      [deductions, net],
      [currency, hijri],
      [tafqeet],
    ],
    sampleHeaders: ['PaySlipNo', 'EmployeeID', 'EmployeeName', GREGORIAN_DATE_COLUMN, ...PAYROLL_COMPONENTS, 'Currency'],
    sampleRows: [
      ['PS-00123', '00123', 'مَرْيَمُ بِنْتُ يَاسِين', '2024-03-11', '6000.00', '1500.00', '500.00', '585.25', '14.75', 'SAR'],
      ['PS-00007', '00007', 'Alex Taylor', '2024-04-10', '800.125', '100.200', '20.050', '16.375', '4.000', 'OMR'],
    ],
  },
} satisfies Record<'purchase-order' | 'salary-payslip', StarterTemplate>;

export const estimatedSaudiPayslip: StarterTemplate = {
  ...menaProcurementPayrollStarters['salary-payslip'],
  introduction: ['Independent legacy GOSI estimate. Actual rates depend on coverage and enrollment date.',
    'تقدير مستقل وفق نظام التأمينات السابق. تتوقف النسب الفعلية على التغطية وتاريخ الاشتراك.'],
  rows: [
    [slipNo, employeeId, currency],
    employee,
    [basic, ltr('Housing', 'Housing', 'بدل السكن'), ltr('Transport', 'Transport', 'بدل النقل')],
    [ltr('GOSI', 'GOSI employee', 'خصم الموظف'), ltr('Deductions', 'Other deductions', 'خصومات أخرى'), net],
    [ltr('GosiWage', 'GOSI wage', 'أجر الاشتراك'), ltr('GosiEmployer', 'GOSI employer', 'اشتراك المنشأة'),
      { ...hijri, label: ['Hijri date', 'التاريخ الهجري'] }],
    [tafqeet],
  ],
};
