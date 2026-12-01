import { CommercialError, formatCommercialCents, parseCommercialCents } from '../commercial/decimal';
import { roundHalfUp } from '../statement/data';
import { formatTafqeetAmount, parseTafqeetAmount, TafqeetError } from '../tafqeet/engine';
import { ibanRemainder } from '../validation/iban';

export const SAUDI_GOSI_CAP_HALALAS = 4_500_000n;
export type SaudiGosiNationality = 'saudi' | 'non-saudi';

export { SAUDI_PAYROLL_NOTICES } from './notices';

// Fixed legacy planning rates. GOSI applies different coverage and phased rates to eligible participants.
// https://beta.gosi.gov.sa/en/social-insurance and https://beta.gosi.gov.sa/en/news/0026062025
export function computeSaudiGosi({ basic, housing = '0', nationality }: {
  basic: string; housing?: string; nationality: SaudiGosiNationality;
}) {
  if (nationality !== 'saudi' && nationality !== 'non-saudi') throw new CommercialError('payroll-nationality', 'Nationality');
  const eligibleWage = parseCommercialCents(basic, 'Basic') + parseCommercialCents(housing, 'Housing');
  return calculateGosi(eligibleWage, nationality === 'saudi');
}

function calculateGosi(eligibleWage: bigint, saudi: boolean) {
  const contributoryWageHalalas = eligibleWage > SAUDI_GOSI_CAP_HALALAS ? SAUDI_GOSI_CAP_HALALAS : eligibleWage;
  return {
    contributoryWageHalalas,
    employeeContributionHalalas: roundHalfUp(contributoryWageHalalas * (saudi ? 975n : 0n), 10_000n),
    employerContributionHalalas: roundHalfUp(contributoryWageHalalas * (saudi ? 1175n : 200n), 10_000n),
  };
}

export interface SaudiWpsInput {
  employeeId: string;
  nationalId: string;
  iban: string;
  basic: string;
  allowances: string;
  deductions: string;
  netPay: string;
}

function validateWpsIdentity(employeeId: string, nationalId: string, iban: string) {
  if (typeof employeeId !== 'string' || !employeeId.trim()) throw new CommercialError('wps-employee-id', 'EmployeeID');
  if (typeof nationalId !== 'string' || nationalId.length !== 10 || !/^[12][0-9]{9}$/u.test(nationalId)) {
    throw new CommercialError('wps-national-id', 'NationalID');
  }
  // SWIFT ISO 13616 IBAN Registry, Saudi Arabia: SA2!n2!n18!c, electronic length 24.
  if (typeof iban !== 'string' || iban.length !== 24 || !/^SA[0-9]{4}[A-Z0-9]{18}$/u.test(iban)) {
    throw new CommercialError('wps-iban-format', 'IBAN');
  }
  const checkDigits = iban.slice(2, 4);
  if (checkDigits < '02' || checkDigits > '98' || ibanRemainder(iban) !== 1n) throw new CommercialError('wps-iban-checksum', 'IBAN');
}

function checkWpsNetPay(netPay: string, calculatedNet: bigint) {
  const netPayHalalas = parseCommercialCents(netPay, 'NetPay');
  if (calculatedNet < 0n) throw new CommercialError('negative-net-pay', 'NetPay');
  if (netPayHalalas !== calculatedNet) throw new CommercialError('wps-net-pay-mismatch', 'NetPay');
  return netPayHalalas;
}

export function validateWpsPayrollRow({ employeeId, nationalId, iban, basic, allowances, deductions, netPay }: SaudiWpsInput) {
  validateWpsIdentity(employeeId, nationalId, iban);
  const basicHalalas = parseCommercialCents(basic, 'Basic');
  const allowancesHalalas = parseCommercialCents(allowances, 'Allowances');
  const deductionsHalalas = parseCommercialCents(deductions, 'Deductions');
  const netPayHalalas = checkWpsNetPay(netPay, basicHalalas + allowancesHalalas - deductionsHalalas);
  return { employeeId, nationalId, iban, basicHalalas, allowancesHalalas, deductionsHalalas, netPayHalalas };
}

export interface SaudiPayslipOptions {
  nationality?: string;
  nationalId?: string;
  iban?: string;
  netPay?: string;
  validateWps?: boolean;
}

/** Preflight the built-in salary document, shared by the single and batch workbench. */
export function prepareSalaryPayslip(values: Readonly<Record<string, string>>, payroll?: SaudiPayslipOptions) {
  if (!values.EmployeeName?.trim()) throw new CommercialError('required-field', 'EmployeeName');
  if (!values.Basic?.trim()) throw new CommercialError('required-field', 'Basic');
  const { nationality, nationalId, iban, netPay, validateWps } = payroll ?? {};
  const wps = Boolean(validateWps || nationalId || iban || netPay);
  const inputCurrency = values.Currency || 'SAR';
  const saudiPayroll = wps || Boolean(nationality);
  if (saudiPayroll && inputCurrency.trim().toUpperCase() !== 'SAR') throw new CommercialError('payroll-currency', 'Currency');
  if (nationality && nationality !== 'saudi' && nationality !== 'non-saudi') throw new CommercialError('payroll-nationality', 'Nationality');
  if (wps) validateWpsIdentity(values.EmployeeID ?? '', nationalId ?? '', iban ?? '');
  try {
    const basic = saudiPayroll ? { currency: 'SAR' as const, minorUnits: parseCommercialCents(values.Basic, 'Basic') }
      : parseTafqeetAmount(values.Basic, inputCurrency);
    const optional = (key: string) => saudiPayroll ? parseCommercialCents(values[key] ?? '0', key)
      : parseTafqeetAmount(values[key] ?? '0', basic.currency).minorUnits;
    const housing = optional('Housing');
    const estimate = nationality ? calculateGosi(basic.minorUnits + housing, nationality === 'saudi') : undefined;
    const gross = basic.minorUnits + housing + optional('Transport');
    const deductions = (estimate?.employeeContributionHalalas ?? optional('GOSI')) + optional('Deductions');
    const net = gross - deductions;
    if (wps) checkWpsNetPay(netPay ?? '', net);
    else if (net < 0n) throw new CommercialError('negative-net-pay', 'NetPay');
    return {
      netPay: formatTafqeetAmount(net, basic.currency),
      grossMinorUnits: gross,
      estimated: Boolean(estimate),
      values: { ...values, Currency: inputCurrency, ...(estimate && {
        GOSI: formatCommercialCents(estimate.employeeContributionHalalas),
        GosiWage: formatCommercialCents(estimate.contributoryWageHalalas),
        GosiEmployer: formatCommercialCents(estimate.employerContributionHalalas),
      }) },
    };
  } catch (error) {
    if (!(error instanceof TafqeetError)) throw error;
    const code = error.code === 'tafqeet-invalid-currency' ? 'invalid-currency'
      : error.code === 'tafqeet-out-of-range' ? 'amount-out-of-range' : 'invalid-amount';
    throw new CommercialError(code);
  }
}
