export const FSI = '\u2068';
export const PDI = '\u2069';
export const tashkeel = /[\u064b-\u065f]/u;
export const bidiControls = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu;

const arabicLetter = /(?=\p{L})\p{Script=Arabic}/u;
const paragraphs = /([\r\n\u2028\u2029]+)/u;
const digit = '[0-9٠-٩۰-۹]';
const decimal = `${digit}+[.٫]${digit}+`;
const amount = `(?:${decimal}|${digit}+)`;
const currency = '(?:AED|EGP|EUR|GBP|KWD|MAD|OMR|QAR|SAR|USD|دولار|درهم|دينار|جنيه|ريال|ر\\.س\\.?)';
const tokenBoundary = '[\\p{L}\\p{N}_]';
const patterns = {
  'url-email': "(?:https?://|www\\.)[A-Z0-9](?:[A-Z0-9.-]*[A-Z0-9])?(?::[0-9]{1,5})?(?:[/?#][A-Z0-9._~:/?#@!$&'*+,;=%-]*)?|[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9.-]*[A-Z0-9])?\\.[A-Z]{2,}",
  'phone-iban': `[A-Z]{2}[0-9]{2}(?:[A-Z0-9]{11,30}|(?: [A-Z0-9]{4}){2,7} [A-Z0-9]{1,4}|(?: [A-Z0-9]{4}){3,7})|\\+${digit}(?:[ .\\u00a0\\u202f-]?${digit}){6,14}|(?:${digit}{3}[ -]){2}${digit}{3,4}|${digit}{9,15}`,
  'numeric-date': `${digit}{4}-${digit}{1,2}-${digit}{1,2}|${digit}{1,2}([/.\\-])${digit}{1,2}\\1${digit}{2,4}`,
  'signed-percent': `[+−-]?${amount}[ \\u00a0]?[٪%]|[+−-]${amount}`,
  'currency-decimal': `(?:AED|EGP|EUR|GBP|KWD|MAD|OMR|QAR|SAR|USD|[$€£])[ \\u00a0]?${amount}|${amount}[ \\u00a0](?:AED|EGP|EUR|GBP|KWD|MAD|OMR|QAR|SAR|USD)|${decimal}|${digit}+(?=[ \\u00a0]${currency}(?!\\p{L}))`,
  'sku-model': '[A-Z][A-Z0-9٠-٩۰-۹]{0,31}(?:[-_/][A-Z0-9٠-٩۰-۹]{1,32}){1,4}',
};

export type TokenCategory = keyof typeof patterns;
interface Token { category: TokenCategory; start: number; end: number; text: string }
const tokenPatterns = Object.entries(patterns).map(([category, expression]) =>
  [category as TokenCategory, new RegExp(`(?<!${tokenBoundary})(?:${expression})(?!${tokenBoundary})`, 'giu')] as const);

export function verifiedBidiTokens(value: string): Token[] {
  const matches = tokenPatterns.flatMap(([category, pattern]) => [...value.matchAll(pattern)].flatMap((match) => {
    const text = category === 'url-email' ? match[0].replace(/[.!,:;?]+$/u, '') : match[0];
    if (!text || category === 'sku-model' && !/[0-9٠-٩۰-۹]/u.test(text)) return [];
    if (category === 'signed-percent' && text.startsWith('+') && !/[٪%]/u.test(text) && match.index > 0
      && /[0-9٠-٩۰-۹]/u.test(value[match.index - 1]!)) return [];
    return [{ category, start: match.index, end: match.index + text.length, text }];
  }));
  matches.sort((a, b) => a.start - b.start || b.end - a.end);
  const tokens: Token[] = [];
  let end = 0;
  for (const token of matches) {
    if (token.start < end) continue;
    tokens.push(token);
    end = token.end;
  }
  return tokens;
}

export function hasArabicLetters(value: string): boolean {
  return arabicLetter.test(value);
}

const integerCurrency = new RegExp(`^${digit}+$`, 'u');
const arabicCurrencySuffix = new RegExp(`^[ \\u00a0]${currency}(?!\\p{L})`, 'u');
function isIsolatedToken(text: string, suffix: string): boolean {
  // A currency's Arabic word is outside the isolate. A plain integer is used
  // only when a currency suffix verifies it in the full string.
  const match = verifiedBidiTokens(text)[0];
  return Boolean(match && match.end === text.length && match.start === 0)
    || integerCurrency.test(text) && arabicCurrencySuffix.test(suffix);
}

const canonicalIsolate = /\u2068([^\r\n\u2028\u2029\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]+)\u2069/gu;

export function bidiControlState(value: string) {
  const isolated = new Set<number>();
  let unsafe = false;
  let base = 0;
  for (const paragraph of value.split(paragraphs)) {
    const mixed = hasArabicLetters(paragraph);
    const unpaired = mixed ? paragraph.replace(canonicalIsolate, (group, inner: string, offset: number) => {
      const end = offset + group.length;
      const before = paragraph.slice(0, offset);
      const after = paragraph.slice(end, end + 16);
      if (/[\p{L}\p{N}_]$/u.test(before) || /^[\p{L}\p{N}_]/u.test(after) || !isIsolatedToken(inner, after)) return group;
      isolated.add(base + offset);
      isolated.add(base + end - 1);
      return inner;
    }) : paragraph;
    unsafe ||= unpaired.search(bidiControls) >= 0;
    base += paragraph.length;
  }
  return { isolated, unsafe };
}

export function cleanSafeBidiIssues(value: string): string {
  const plain = value.replace(bidiControls, '');
  return plain.split(paragraphs).map((paragraph) => {
    if (!hasArabicLetters(paragraph)) return paragraph;
    let index = 0;
    let result = '';
    for (const { start, end, text } of verifiedBidiTokens(paragraph)) {
      result += paragraph.slice(index, start) + FSI + text + PDI;
      index = end;
    }
    return result + paragraph.slice(index);
  }).join('');
}
