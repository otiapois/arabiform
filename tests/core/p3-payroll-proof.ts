import type { MenaPdfInput } from '../../src/core/commercial/controller';

export const syntheticSaudiIban = 'SA0380000000608010167519';
export const syntheticSaudiNationalId = '1000000001';

export const p3PayrollProofRows = [
  {
    input: {
      values: { PaySlipNo: 'PS-00123', EmployeeID: '00123', EmployeeName: 'مُحَمَّدٌ السَّعْدِيّ', GregorianDate: '2024-03-11',
        Basic: '44000.01', Housing: '1000.00', Transport: '99.99', GOSI: '999.90', Deductions: '0.01', Currency: 'SAR' },
      saudiPayroll: { nationality: 'saudi', nationalId: syntheticSaudiNationalId, iban: syntheticSaudiIban, netPay: '40712.49' },
      stamp: { mode: 'hidden' },
    },
    totals: { Amount: '40712.49', GOSI: '4387.50', GosiWage: '45000.00', GosiEmployer: '5287.50' },
  },
  {
    input: {
      values: { PaySlipNo: 'PS-00007', EmployeeID: '00007', EmployeeName: 'مَرْيَمُ بِنْتُ يَاسِين', GregorianDate: '2024-03-11',
        Basic: '3000.02', Housing: '1250.03', Transport: '10.05', Deductions: '0.10', Currency: 'SAR' },
      saudiPayroll: { nationality: 'non-saudi', nationalId: '2000000002', iban: syntheticSaudiIban, netPay: '4260.00' },
      stamp: { mode: 'hidden' },
    },
    totals: { Amount: '4260.00', GOSI: '0.00', GosiWage: '4250.05', GosiEmployer: '85.00' },
  },
] as const satisfies readonly { input: MenaPdfInput; totals: Record<string, string> }[];
