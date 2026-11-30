import { gregorianDayNumber, gregorianIsoFromDayNumber, parseGregorianDate } from '../roster/iso-date';
import { applyNumeralPolicy } from '../shaping/numerals';

const FIRST_SUPPORTED_DAY = gregorianDayNumber(1900, 1, 1);
const LAST_SUPPORTED_DAY = gregorianDayNumber(2100, 12, 31);
// Islamic civil Friday epoch, 1 Muharram AH 1 (19 July 622 in the proleptic Gregorian calendar).
const CIVIL_EPOCH = gregorianDayNumber(622, 7, 19);
const MONTHS_AR = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
  'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'] as const;
const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const WEEKDAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'] as const;
const HIJRI_NOTE = {
  en: 'Tabular Hijri dates can differ by ±1 day from local moon-sighting dates.',
  ar: 'قد يختلف التاريخ الهجري الحسابي بيوم واحد (±١) عن التاريخ المعتمد بناءً على الرؤية المحلية للهلال.',
} as const;

const errors = {
  'hijri-invalid-gregorian-date': 'Enter a real Gregorian date in YYYY-MM-DD format.',
  'hijri-invalid-hijri-date': 'Enter a real tabular Hijri date in YYYY-MM-DD format.',
  'hijri-date-out-of-range': 'Choose a date between 1900-01-01 and 2100-12-31 Gregorian.',
} as const;

export class HijriDateError extends Error {
  constructor(readonly code: keyof typeof errors) {
    super(errors[code]);
    this.name = 'HijriDateError';
  }
}

function daysBeforeHijriYear(year: number): number {
  return 354 * (year - 1) + Math.floor((3 + 11 * year) / 30);
}

function daysBeforeHijriMonth(month: number): number {
  return Math.ceil(29.5 * (month - 1));
}

function formatDate(dayNumber: number, year: number, month: number, day: number) {
  if (dayNumber < FIRST_SUPPORTED_DAY || dayNumber > LAST_SUPPORTED_DAY) throw new HijriDateError('hijri-date-out-of-range');
  // Epoch day zero is Thursday. Wrap pre-1970 remainders into the same 0–6 range.
  const weekday = ((dayNumber + 4) % 7 + 7) % 7;
  return {
    gregorianIso: gregorianIsoFromDayNumber(dayNumber),
    hijriNumeric: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    hijriArabic: applyNumeralPolicy(`${day} ${MONTHS_AR[month - 1]} ${year} هـ`, 'eastern-arabic'),
    weekdayEn: WEEKDAYS_EN[weekday]!,
    weekdayAr: WEEKDAYS_AR[weekday]!,
    note: HIJRI_NOTE,
  };
}

export function gregorianToHijri(date: string) {
  const gregorian = parseGregorianDate(date);
  if (!gregorian) throw new HijriDateError('hijri-invalid-gregorian-date');
  const elapsed = gregorian.dayNumber - CIVIL_EPOCH;
  // Each 30-year civil cycle has 10,631 days, including its 11 leap days.
  const year = Math.floor((30 * elapsed + 10646) / 10631);
  const dayOfYear = elapsed - daysBeforeHijriYear(year);
  let month = 1;
  while (month < 12 && dayOfYear >= daysBeforeHijriMonth(month + 1)) month++;
  return formatDate(gregorian.dayNumber, year, month, dayOfYear - daysBeforeHijriMonth(month) + 1);
}

export function hijriToGregorian(date: string) {
  if (date.length !== 10 || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)) throw new HijriDateError('hijri-invalid-hijri-date');
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  const yearStart = daysBeforeHijriYear(year);
  const monthStart = daysBeforeHijriMonth(month);
  const monthEnd = month === 12 ? daysBeforeHijriYear(year + 1) - yearStart : daysBeforeHijriMonth(month + 1);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > monthEnd - monthStart) {
    throw new HijriDateError('hijri-invalid-hijri-date');
  }
  return formatDate(CIVIL_EPOCH + yearStart + monthStart + day - 1, year, month, day);
}
