import { HIJRI_DATE_FIELD } from '../calculators/hijri-fields';
import { filenameTokenMatches, isSafePdfFilename } from '../roster/filenames';
import { TAFQEET_CURRENCIES } from '../tafqeet/engine';
import { TAFQEET_FIELD } from '../tafqeet/fields';
import { MENA_STARTER_IDS, type MenaStarterId } from '../templates/mena-starter-ids';
import { isSafeLocalPath } from './local-path';

type Currency = typeof TAFQEET_CURRENCIES[number];
type AutomaticToken = typeof TAFQEET_FIELD | typeof HIJRI_DATE_FIELD;
type RecipeDefaults = { filenamePattern: string; automaticTokens: readonly AutomaticToken[]; supportedCurrencies: readonly Currency[] };
type CliRecipeErrorCode = 'invalid-template' | 'invalid-roster-path' | 'invalid-output-path' | 'invalid-filename-pattern' | 'invalid-currency';

export class CliRecipeError extends Error {
  constructor(readonly code: CliRecipeErrorCode) {
    super(code);
  }
}

const defaults = {
  'receipt-voucher': ['VoucherNo', TAFQEET_CURRENCIES, [TAFQEET_FIELD]],
  'tax-invoice': ['InvoiceNo', TAFQEET_CURRENCIES, [TAFQEET_FIELD]],
  quotation: ['QuotationNo', TAFQEET_CURRENCIES, [TAFQEET_FIELD]],
  'hr-certificate': ['EmployeeID', [], []],
  'attendance-sheet': ['EmployeeID', [], []],
  'leave-request': ['EmployeeID', [], []],
  'eosb-settlement': ['EmployeeID', ['SAR'], [TAFQEET_FIELD]],
  'delivery-note': ['DeliveryNo', [], [HIJRI_DATE_FIELD]],
  'purchase-order': ['OrderNo', TAFQEET_CURRENCIES, [TAFQEET_FIELD]],
  'salary-payslip': ['PaySlipNo', TAFQEET_CURRENCIES, [TAFQEET_FIELD, HIJRI_DATE_FIELD]],
} as const satisfies Record<MenaStarterId, readonly [string, readonly Currency[], readonly AutomaticToken[]]>;

export function getCliRecipeDefaults(templateId: MenaStarterId): RecipeDefaults {
  if (!MENA_STARTER_IDS.includes(templateId)) throw new CliRecipeError('invalid-template');
  const [header, supportedCurrencies, automaticTokens] = defaults[templateId];
  const month = templateId === 'attendance-sheet' ? '-{{Month}}' : '';
  return { filenamePattern: `{{${header}}}${month}.pdf`, automaticTokens, supportedCurrencies };
}

const utf8 = new TextEncoder();
const filenameLiteral = /^[\p{L}\p{M}\p{N} _.\-]*$/u;
const headerToken = /^\{\{[\p{L}\p{N}_](?:[\p{L}\p{M}\p{N}_ \-]{0,62}[\p{L}\p{M}\p{N}_\-])?\}\}$/u;

export function isCliRecipeFilenamePattern(pattern: string): boolean {
  if (!isSafePdfFilename(pattern) || utf8.encode(pattern).length > 200 || !/\.pdf$/i.test(pattern)) return false;
  let index = 0;
  for (const match of filenameTokenMatches(pattern)) {
    if (!filenameLiteral.test(pattern.slice(index, match.index)) || (match[1] !== undefined && !headerToken.test(match[0]))) return false;
    index = match.index + match[0].length;
  }
  return filenameLiteral.test(pattern.slice(index));
}

function isCliRecipePath(path: string): boolean {
  // The literal grammar excludes both ordinary and smart quotes, shell operators, whitespace controls, and path glosses.
  return utf8.encode(path).length <= 512 && /^[\p{L}\p{M}\p{N} _.\-:/\\]+$/u.test(path) && !/^[ -]/.test(path) && isSafeLocalPath(path);
}

export type CliRecipeInput = {
  templateId: MenaStarterId;
  rosterPath: string;
  outDir: string;
  filenamePattern: string;
  currency?: string;
};

export function buildCliRecipe({ templateId, rosterPath, outDir, filenamePattern, currency }: CliRecipeInput) {
  const { automaticTokens, supportedCurrencies } = getCliRecipeDefaults(templateId);
  if (!isCliRecipePath(rosterPath) || !/\.(csv|xlsx)$/i.test(rosterPath)) throw new CliRecipeError('invalid-roster-path');
  if (!isCliRecipePath(outDir)) throw new CliRecipeError('invalid-output-path');
  if (!isCliRecipeFilenamePattern(filenamePattern)) throw new CliRecipeError('invalid-filename-pattern');
  if (currency !== undefined && !supportedCurrencies.some((code) => code === currency)) throw new CliRecipeError('invalid-currency');

  // Both shells parse a single-quoted literal identically after the allowlist checks above.
  const command = `node --import tsx scripts/arabiform-cli.ts --mode fill --starter-template '${templateId}' --roster '${rosterPath}' --out-dir '${outDir}' --filename-pattern '${filenamePattern}' --strict`
    + (currency === undefined ? '' : ` --require-currency '${currency}'`);
  return { posix: command, powershell: command, automaticTokens };
}
