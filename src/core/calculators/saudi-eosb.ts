import Papa from 'papaparse';
import { daysInGregorianMonth, gregorianDayNumber, parseGregorianDate } from '../roster/iso-date';
import { escapeSpreadsheetCell } from '../roster/spreadsheet-csv';
import { roundHalfUp } from '../statement/data';
import { formatTafqeetAmount, parseTafqeetAmount, spellTafqeetAmount, TafqeetError } from '../tafqeet/engine';

export type SaudiEosbInput = {
  monthlyWage: string;
  startDate: string;
  endDate: string;
  reason: 'termination' | 'resignation';
};

export const SAUDI_EOSB_DISCLAIMER = {
  en: 'Estimation aid based on Saudi Labor Law Articles 84–85. Confirm the official payout via HRSD / Qiwa.',
  ar: 'أداة تقديرية تستند إلى المادتين ٨٤ و٨٥ من نظام العمل السعودي. تحقّق من المبلغ الرسمي عبر وزارة الموارد البشرية والتنمية الاجتماعية أو منصة قوى.',
} as const;

const FIVE_YEAR_RESIGNATION_NOTICE = {
  en: 'At exactly five years of service upon resignation, Saudi Labor Law Article 85 grants 1/3 of the base award (2/3 applies strictly after five years and before ten). Confirm the official payout via HRSD / Qiwa.',
  ar: 'عند الاستقالة بعد إتمام خمس سنوات بالضبط، تنص المادة ٨٥ من نظام العمل السعودي على استحقاق ثلث المكافأة الأساسية (ويُطبَّق الثلثان بعد تجاوز خمس سنوات وقبل بلوغ عشر سنوات). تحقّق من الاستحقاق الرسمي عبر الوزارة أو منصة قوى.',
} as const;

const errors = {
  'eosb-invalid-wage': 'Enter a nonnegative monthly SAR wage with up to two decimal places.',
  'eosb-invalid-service-date': 'Enter real Gregorian service dates in YYYY-MM-DD format.',
  'eosb-reversed-service-dates': 'The end date must be on or after the start date.',
  'eosb-invalid-reason': 'Choose employer termination / contract expiry or resignation.',
  'eosb-amount-out-of-range': 'The estimate exceeds the amount supported by Arabic Tafqeet.',
} as const;

export class SaudiEosbError extends Error {
  constructor(readonly code: keyof typeof errors) {
    super(errors[code]);
    this.name = 'SaudiEosbError';
  }
}

export function calculateSaudiEosb({ monthlyWage, startDate, endDate, reason }: Omit<SaudiEosbInput, 'reason'> & { reason: string }) {
  const start = parseGregorianDate(startDate);
  const end = parseGregorianDate(endDate);
  if (!start || !end) throw new SaudiEosbError('eosb-invalid-service-date');
  if (end.dayNumber < start.dayNumber) throw new SaudiEosbError('eosb-reversed-service-dates');
  if (reason !== 'termination' && reason !== 'resignation') throw new SaudiEosbError('eosb-invalid-reason');
  let wage: bigint;
  try {
    wage = parseTafqeetAmount(monthlyWage, 'SAR').minorUnits;
  } catch (error) {
    if (!(error instanceof TafqeetError)) throw error;
    throw new SaudiEosbError('eosb-invalid-wage');
  }

  // A February 29 start has a February 28 anniversary in non-leap years.
  const anniversary = (year: number) => gregorianDayNumber(year, start.month,
    Math.min(start.day, daysInGregorianMonth(year, start.month)));
  const lastYear = anniversary(end.year) <= end.dayNumber ? end.year : end.year - 1;
  const completedYears = lastYear - start.year;
  const lastAnniversary = anniversary(lastYear);
  const partialDays = end.dayNumber - lastAnniversary;
  const daysInServiceYear = anniversary(lastYear + 1) - lastAnniversary;
  const wholeYearUnits = Math.min(completedYears, 5) + 2 * Math.max(completedYears - 5, 0);
  const doubledServiceUnits = BigInt(wholeYearUnits * daysInServiceYear + partialDays * (completedYears < 5 ? 1 : 2));
  const exactlyFiveYears = completedYears === 5 && partialDays === 0;
  const upToFiveYears = completedYears < 5 || exactlyFiveYears;
  const resignationShare = completedYears < 2 ? 0n : upToFiveYears ? 1n : completedYears < 10 ? 2n : 3n;
  const numerator = wage * doubledServiceUnits * (reason === 'resignation' ? resignationShare : 3n);
  // Keep the entire Art. 84 and 85 calculation rational until rounding once to a halala.
  const amountHalala = roundHalfUp(numerator, 6n * BigInt(daysInServiceYear));
  try {
    const { formattedAmount, text: tafqeet } = spellTafqeetAmount({ currency: 'SAR', minorUnits: amountHalala });
    return {
      amountHalala, formattedAmount, tafqeet, completedYears, partialDays, daysInServiceYear,
      reason: reason as SaudiEosbInput['reason'],
      elapsedDays: end.dayNumber - start.dayNumber, monthlyWageAmount: formatTafqeetAmount(wage, 'SAR'),
      disclaimer: SAUDI_EOSB_DISCLAIMER,
      ...(reason === 'resignation' && exactlyFiveYears && { boundaryNotice: FIVE_YEAR_RESIGNATION_NOTICE }),
    };
  } catch (error) {
    if (!(error instanceof TafqeetError)) throw error;
    throw new SaudiEosbError('eosb-amount-out-of-range');
  }
}

export const EOSB_SETTLEMENT_HEADERS = [
  'EmployeeName', 'EmployeeID', 'StartDate', 'EndDate', 'Reason', 'MonthlyWage', 'Amount', 'Currency', 'BoundaryNotice',
] as const;
export const EOSB_SETTLEMENT_CSV_FILENAME = 'eosb-settlement-prefilled.csv';

export function createEosbSettlementHandoff(
  input: SaudiEosbInput,
  result: ReturnType<typeof calculateSaudiEosb>,
  employee: { name?: string; id?: string } = {},
) {
  const row: Record<typeof EOSB_SETTLEMENT_HEADERS[number], string> = {
    EmployeeName: escapeSpreadsheetCell(employee.name ?? ''),
    EmployeeID: escapeSpreadsheetCell(employee.id ?? ''),
    StartDate: input.startDate,
    EndDate: input.endDate,
    Reason: input.reason === 'resignation' ? 'Resignation / استقالة' : 'Termination or expiry / إنهاء أو انتهاء العقد',
    MonthlyWage: result.monthlyWageAmount,
    Amount: result.formattedAmount,
    Currency: 'SAR',
    BoundaryNotice: result.boundaryNotice ? `${result.boundaryNotice.en}\n${result.boundaryNotice.ar}` : '',
  };
  return {
    starterTemplate: 'eosb-settlement' as const,
    headers: EOSB_SETTLEMENT_HEADERS,
    row,
    csv: '\uFEFF' + Papa.unparse([row], { columns: [...EOSB_SETTLEMENT_HEADERS] }) + '\r\n',
  };
}
