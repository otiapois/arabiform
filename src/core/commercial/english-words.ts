import { CommercialError, parseCommercialCents } from './decimal';

const currencies = {
  USD: ['US dollar', 'US dollars'],
  GBP: ['pound sterling', 'pounds sterling'],
  EUR: ['euro', 'euros'],
  CAD: ['Canadian dollar', 'Canadian dollars'],
  AUD: ['Australian dollar', 'Australian dollars'],
  SAR: ['Saudi riyal', 'Saudi riyals'],
  AED: ['UAE dirham', 'UAE dirhams'],
} as const;

export type EnglishCurrency = keyof typeof currencies;
export const ENGLISH_CURRENCIES = Object.freeze(Object.keys(currencies) as EnglishCurrency[]);

export function parseEnglishCurrency(code: string): EnglishCurrency {
  if (typeof code !== 'string') throw new CommercialError('invalid-currency', 'currency');
  const trimmed = code.trim();
  if (!/^[A-Za-z]{3}$/u.test(trimmed)) throw new CommercialError('invalid-currency', 'currency');
  const normalized = trimmed.toUpperCase();
  if (!Object.hasOwn(currencies, normalized)) throw new CommercialError('invalid-currency', 'currency');
  return normalized as EnglishCurrency;
}

const small = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const scales = ['', ' thousand', ' million', ' billion'];

function triplet(value: number): string {
  const remainder = value % 100;
  const hundreds = Math.floor(value / 100);
  const head = hundreds ? `${small[hundreds]} hundred` : '';
  const tail = remainder < 20 ? small[remainder]! :
    tens[Math.floor(remainder / 10)]! + (remainder % 10 ? `-${small[remainder % 10]}` : '');
  return remainder ? [head, tail].filter(Boolean).join(' ') : head;
}

export function spellEnglishCents(cents: bigint, code: EnglishCurrency): string {
  const major = cents / 100n;
  const groups: string[] = [];
  for (let remaining = major, index = 0; remaining; remaining /= 1000n, index++) {
    const group = Number(remaining % 1000n);
    if (group) groups.unshift(triplet(group) + scales[index]!);
  }
  const words = groups.join(' ') || small[0]!;
  const fraction = String(cents % 100n).padStart(2, '0');
  return `${words[0]!.toUpperCase()}${words.slice(1)} ${currencies[code][major === 1n ? 0 : 1]} and ${fraction}/100`;
}

/** Exact decimal amounts through 999999999999.99. The minor fraction always has two digits. */
export function numberToEnglishWords(amountStr: string, currencyCode: string): string {
  return spellEnglishCents(parseCommercialCents(amountStr), parseEnglishCurrency(currencyCode));
}
