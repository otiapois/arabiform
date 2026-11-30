const DAY_MS = 86_400_000;

export function daysInGregorianMonth(year: number, month: number): number {
  if (month === 2) {
    return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  }
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

export function gregorianDayNumber(year: number, month: number, day: number): number {
  // setUTCFullYear avoids Date.UTC's remapping of years 1–99 to 1901–1999.
  return new Date(0).setUTCFullYear(year, month - 1, day) / DAY_MS;
}

export function parseGregorianDate(value: string) {
  if (value.length !== 10 || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) return undefined;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInGregorianMonth(year, month)) return undefined;
  return { year, month, day, dayNumber: gregorianDayNumber(year, month, day) };
}

export function gregorianIsoFromDayNumber(dayNumber: number): string {
  return new Date(dayNumber * DAY_MS).toISOString().slice(0, 10);
}
