import { applyNumeralPolicy } from '../shaping/numerals';

export const TAFQEET_CURRENCIES = ['SAR', 'AED', 'EGP', 'KWD', 'QAR', 'BHD', 'OMR', 'USD'] as const;
type Currency = typeof TAFQEET_CURRENCIES[number];

type Unit = {
  singular: string;
  dual: string;
  plural: string;
  accusative: string;
  feminine?: true;
};

function masculine(singular: string, plural: string, adjective?: string): Unit {
  return {
    singular: adjective ? `${singular} ${adjective}` : singular,
    dual: adjective ? `${singular}ان ${adjective}ان` : `${singular}ان`,
    plural: adjective ? `${plural} ${adjective}ة` : plural,
    accusative: adjective ? `${singular}ًا ${adjective}ًا` : `${singular}ًا`,
  };
}

const fils = masculine('فلس', 'فلوس');
const dirham = masculine('درهم', 'دراهم');
const currencies = {
  SAR: { digits: 2, major: masculine('ريال', 'ريالات', 'سعودي'),
    minor: { singular: 'هللة', dual: 'هللتان', plural: 'هللات', accusative: 'هللةً', feminine: true } },
  AED: { digits: 2, major: masculine('درهم', 'دراهم', 'إماراتي'), minor: fils },
  EGP: { digits: 2, major: masculine('جنيه', 'جنيهات', 'مصري'), minor: masculine('قرش', 'قروش') },
  KWD: { digits: 3, major: masculine('دينار', 'دنانير', 'كويتي'), minor: fils },
  QAR: { digits: 2, major: masculine('ريال', 'ريالات', 'قطري'), minor: dirham },
  BHD: { digits: 3, major: masculine('دينار', 'دنانير', 'بحريني'), minor: fils },
  OMR: { digits: 3, major: masculine('ريال', 'ريالات', 'عماني'),
    minor: { singular: 'بيسة', dual: 'بيستان', plural: 'بيسات', accusative: 'بيسةً', feminine: true } },
  USD: { digits: 2, major: masculine('دولار', 'دولارات', 'أمريكي'), minor: masculine('سنت', 'سنتات') },
} satisfies Record<Currency, { digits: 2 | 3; major: Unit; minor: Unit }>;

const scales = [
  masculine('ألف', 'آلاف'),
  masculine('مليون', 'ملايين'),
  masculine('مليار', 'مليارات'),
] as const;
const hundreds = ['', 'مئة', 'مئتان', 'ثلاثمئة', 'أربعمئة', 'خمسمئة', 'ستمئة', 'سبعمئة', 'ثمانمئة', 'تسعمئة'];
const masculineCount = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'];
const feminineCount = ['', 'إحدى', 'اثنتان', 'ثلاث', 'أربع', 'خمس', 'ست', 'سبع', 'ثماني', 'تسع', 'عشر'];
const tens = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const maxMajor = 999_999_999_999n;

const errors = {
  'tafqeet-invalid-amount': 'Enter a nonnegative decimal amount without grouping separators or exponents.',
  'tafqeet-invalid-currency': 'Choose one of SAR, AED, EGP, KWD, QAR, BHD, OMR or USD.',
  'tafqeet-too-many-decimals': 'The amount has more fractional digits than this currency supports.',
  'tafqeet-out-of-range': 'The integer part must be at most 999999999999.',
} as const;
export type TafqeetErrorCode = keyof typeof errors;
export class TafqeetError extends Error {
  constructor(readonly code: TafqeetErrorCode) {
    super(errors[code]);
    this.name = 'TafqeetError';
  }
}

function underHundred(value: number, unit: Unit, complement: string): string {
  const noun = complement ? unit.singular + ' ' + complement : unit.singular;
  if (value === 1) return noun;
  if (value === 2) return complement ? unit.dual.slice(0, -1) + ' ' + complement : unit.dual;
  const counts = unit.feminine ? feminineCount : masculineCount;
  if (value < 11) return [counts[value], unit.plural, complement].filter(Boolean).join(' ');

  const ones = value % 10;
  let phrase: string;
  if (value === 11) phrase = unit.feminine ? 'إحدى عشرة' : 'أحد عشر';
  else if (value === 12) phrase = unit.feminine ? 'اثنتا عشرة' : 'اثنا عشر';
  else if (value < 20) phrase = counts[ones] + (unit.feminine ? ' عشرة' : ' عشر');
  else {
    const prefix = unit.feminine && ones === 8 ? 'ثمانٍ' : counts[ones];
    phrase = (ones ? prefix + ' و' : '') + tens[Math.floor(value / 10)];
  }
  return phrase + ' ' + (complement ? noun : unit.accusative);
}

// The Academy's administrative writing guide uses the nominal form for
// stand-alone amounts and singular genitive after exact hundreds or thousands.
function underThousand(value: number, unit: Unit, isScale = false, complement = ''): string {
  const hundred = Math.floor(value / 100);
  const rest = value % 100;
  if (!hundred) return underHundred(rest, unit, complement);
  const head = hundreds[hundred]!;
  if (!rest) return [hundred === 2 ? 'مئتا' : head, unit.singular, complement].filter(Boolean).join(' ');
  // Repeating the scale before 1–10 keeps values such as 101,000 and 1,100 distinct.
  const prefix = isScale && rest <= 10 ? (hundred === 2 ? 'مئتا' : head) + ' ' + unit.singular : head;
  return prefix + ' و' + underHundred(rest, unit, complement);
}

function countUnits(value: bigint, unit: Unit): string {
  if (!value) return 'صفر ' + unit.singular;
  const groups: string[] = [];
  let remaining = value;
  for (let index = 0; remaining; index++, remaining /= 1000n) {
    const group = Number(remaining % 1000n);
    if (!group) continue;
    if (!index) groups.push(underThousand(group, unit));
    else groups.push(underThousand(group, scales[index - 1]!, true, groups.length ? '' : unit.singular));
  }
  return groups.reverse().join(' و');
}

export function parseTafqeetAmount(amount: string, currencyCode: string) {
  const code = currencyCode.trim().toUpperCase();
  const currency = TAFQEET_CURRENCIES.find((candidate) => candidate === code);
  if (!currency) throw new TafqeetError('tafqeet-invalid-currency');
  const normalized = applyNumeralPolicy(amount.trim(), 'western-ascii');
  const decimal = /^(\d+)(?:[.٫](\d+))?$/u.exec(normalized);
  if (!decimal) throw new TafqeetError('tafqeet-invalid-amount');
  const major = decimal[1]!.replace(/^0+(?=\d)/u, '');
  const fraction = decimal[2] ?? '';
  const { digits } = currencies[currency];
  if (major.length > 12) throw new TafqeetError('tafqeet-out-of-range');
  if (fraction.length > digits) throw new TafqeetError('tafqeet-too-many-decimals');
  return { currency, minorUnits: BigInt(major + fraction.padEnd(digits, '0')) };
}

function splitMinorUnits(minorUnits: bigint, currency: Currency) {
  const { digits } = currencies[currency];
  const divisor = 10n ** BigInt(digits);
  const whole = minorUnits / divisor;
  const fraction = minorUnits % divisor;
  if (minorUnits < 0n) throw new TafqeetError('tafqeet-invalid-amount');
  if (whole > maxMajor) throw new TafqeetError('tafqeet-out-of-range');
  return { whole, fraction, formattedAmount: `${whole}.${String(fraction).padStart(digits, '0')}` };
}

export function formatTafqeetAmount(minorUnits: bigint, currency: Currency): string {
  return splitMinorUnits(minorUnits, currency).formattedAmount;
}

export function spellTafqeetAmount({ currency, minorUnits }: ReturnType<typeof parseTafqeetAmount>, { framed = true } = {}) {
  const { major, minor } = currencies[currency];
  const { whole, fraction, formattedAmount } = splitMinorUnits(minorUnits, currency);
  const parts = [];
  if (whole || !fraction) parts.push(countUnits(whole, major));
  if (fraction) parts.push(countUnits(fraction, minor));
  const text = parts.join(' و');
  return { text: framed ? `فقط ${text} لا غير` : text, formattedAmount, currency };
}

export function convertTafqeet(amount: string, currency: string, options?: { framed?: boolean }) {
  return spellTafqeetAmount(parseTafqeetAmount(amount, currency), options);
}
