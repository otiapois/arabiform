import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { createP2PdfDownload, createP2ZipDownload, type P2PdfRequest } from '../../src/core/commercial/controller';
import { computeSaudiGosi, prepareSalaryPayslip, validateWpsPayrollRow } from '../../src/core/saudi-payroll/gosi-wps';
import { prepareRosterSchema } from '../../src/core/validation/roster-schema';
import { payrollErrorMessage, payrollNotices } from '../../src/web/p2/simple-i18n';
import { buildP2RequestForBuiltin, computeTemplateSummary } from '../../src/web/p2/simple-templates';
import { readTemplateQuery } from '../../src/web/p2/template-query';
import { p3PayrollProofRows, syntheticSaudiIban, syntheticSaudiNationalId } from './p3-payroll-proof';

const wps = { employeeId: '00123', nationalId: syntheticSaudiNationalId, iban: syntheticSaudiIban,
  basic: '0.10', allowances: '0.20', deductions: '0.01', netPay: '0.29' };

describe('Saudi payroll estimate and WPS preflight', () => {
  it('uses capped basic and housing, half-up contribution rounding and no float arithmetic', () => {
    expect(computeSaudiGosi({ nationality: 'saudi', basic: '44999.99', housing: '0.01' })).toEqual({
      contributoryWageHalalas: 4_500_000n, employeeContributionHalalas: 438_750n, employerContributionHalalas: 528_750n,
    });
    expect(computeSaudiGosi({ nationality: 'non-saudi', basic: '45000.13' })).toEqual({
      contributoryWageHalalas: 4_500_000n, employeeContributionHalalas: 0n, employerContributionHalalas: 90_000n,
    });
    expect(computeSaudiGosi({ nationality: 'saudi', basic: '1.99', housing: '0.01' })).toEqual({
      contributoryWageHalalas: 200n, employeeContributionHalalas: 20n, employerContributionHalalas: 24n,
    });
    expect(computeSaudiGosi({ nationality: 'non-saudi', basic: '1.25' }).employerContributionHalalas).toBe(3n);
    for (const basic of ['-0.01', '1e3', '1.001', '1,000.00']) {
      expect(() => computeSaudiGosi({ nationality: 'saudi', basic })).toThrow('invalid-amount');
    }
  });

  it('checks exact ASCII identity and registered compact IBAN format, retaining the employee identifier', () => {
    expect(validateWpsPayrollRow(wps)).toEqual({ employeeId: '00123', nationalId: syntheticSaudiNationalId, iban: syntheticSaudiIban,
      basicHalalas: 10n, allowancesHalalas: 20n, deductionsHalalas: 1n, netPayHalalas: 29n });
    const ambiguous = 'SA9180B10000000000000000';
    const schema = prepareRosterSchema([{ column: 'IBAN', kind: 'iban-mod97' }], ['IBAN']);
    expect(schema({ IBAN: ambiguous }, 2)[0]?.reasonCode).toBe('iban-ambiguous-transposition');
    expect(validateWpsPayrollRow({ ...wps, iban: ambiguous, nationalId: '2000000002' }).iban).toBe(ambiguous);
    for (const nationalId of ['3000000001', '100000001', '10000000001', '١٠٠٠٠٠٠٠٠١', '1000000001\n']) {
      expect(() => validateWpsPayrollRow({ ...wps, nationalId })).toThrow('wps-national-id');
    }
    for (const iban of [syntheticSaudiIban.toLowerCase(), ` ${syntheticSaudiIban}`, 'SA03XX0000608010167519', syntheticSaudiIban.slice(0, -1)]) {
      expect(() => validateWpsPayrollRow({ ...wps, iban })).toThrow('wps-iban-format');
    }
    expect(() => validateWpsPayrollRow({ ...wps, iban: syntheticSaudiIban.slice(0, -1) + '0' })).toThrow('wps-iban-checksum');
    expect(() => validateWpsPayrollRow({ ...wps, netPay: '0.30' })).toThrow('wps-net-pay-mismatch');
    expect(() => validateWpsPayrollRow({ ...wps, deductions: '0.31', netPay: '0.00' })).toThrow('negative-net-pay');
    expect(() => validateWpsPayrollRow({ ...wps, basic: '-0.10' })).toThrow('invalid-amount');
  });

  it('uses the normal template alias and passes original inputs through before validation', () => {
    const template = readTemplateQuery('?lang=ar&template=ar-payslip')!;
    expect(template.id).toBe('salary-payslip');
    expect(readTemplateQuery('?template=ar-payslip&template=salary-payslip')).toBeUndefined();
    const request = buildP2RequestForBuiltin(template, { ...template.defaults, payrollNationalId: ` ${syntheticSaudiNationalId}`, housing: '-2' }, { mode: 'hidden' });
    expect(request.kind).toBe('mena');
    if (request.kind !== 'mena') throw new Error('Invalid template');
    expect(request.input.values.EmployeeID).toBe('00123');
    expect(request.input.values.Housing).toBe('-2');
    expect(() => prepareSalaryPayslip(request.input.values, request.input.saudiPayroll)).toThrow('wps-national-id');
    expect(() => prepareSalaryPayslip(request.input.values)).toThrow('invalid-amount');
    const defaults = buildP2RequestForBuiltin(template, { ...template.defaults }, { mode: 'hidden' });
    if (defaults.kind !== 'mena') throw new Error('Invalid template');
    expect(prepareSalaryPayslip(defaults.input.values, defaults.input.saudiPayroll)).toMatchObject({ netPay: '7414.75', estimated: false });
    expect(() => prepareSalaryPayslip(defaults.input.values, { validateWps: true })).toThrow('wps-national-id');
    expect(computeTemplateSummary(template, { ...template.defaults, payrollNationality: 'saudi', payrollNationalId: 'invalid' }, prepareSalaryPayslip))
      .toMatchObject({ total: 7268.75, estimatedGosi: 731.25 });
    for (const locale of ['en', 'ar', 'zh-CN'] as const) {
      expect(payrollNotices[locale].gosi).toBeTruthy();
      expect(payrollErrorMessage(locale, { code: 'wps-iban-checksum' })).toBeTruthy();
    }
  });

  it('produces editable PDF and ZIP values without adding the WPS inputs to the document', async () => {
    const fonts = {
      arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'),
      latin: await readFile('public/fonts/NotoSans-Regular.ttf'),
    };
    const requests = p3PayrollProofRows.map(({ input }) => ({ kind: 'mena', templateId: 'salary-payslip', input }) as const satisfies P2PdfRequest);
    const single = await createP2PdfDownload(requests[0]!, { fonts });
    const zip = await createP2ZipDownload(requests, { fonts });
    const files = unzipSync(zip.bytes);
    expect(Object.keys(files)).toEqual(['Salary-Payslip-PS-00123.pdf', 'Salary-Payslip-PS-00007.pdf']);
    for (const [index, bytes] of [single.bytes, ...Object.values(files)].entries()) {
      const { input, totals } = p3PayrollProofRows[Math.max(0, index - 1)]!;
      const form = (await PDFDocument.load(bytes)).getForm();
      for (const [field, value] of Object.entries({ ...totals, EmployeeID: input.values.EmployeeID })) {
        expect(form.getTextField(field).getText()).toBe(value);
      }
      for (const key of ['NationalID', 'IBAN', 'NetPay']) expect(form.getFieldMaybe(key)).toBeUndefined();
    }
    await expect(createP2PdfDownload({ ...requests[0]!, input: { ...requests[0]!.input,
      saudiPayroll: { ...requests[0]!.input.saudiPayroll, netPay: '40712.50' } } }, { fonts })).rejects.toThrow('wps-net-pay-mismatch');
  }, 25_000);
});
