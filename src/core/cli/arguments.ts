import { isImposition, type Imposition } from '../pdf/imposition-settings';
import { isArchiveFilenameMode, type ArchivePathSettings } from '../archive/path-settings';
import { STUDIO_TEMPLATE_IDS, type StudioTemplateId } from '../studio/templates';
import { MENA_STARTER_IDS, type MenaStarterId } from '../templates/mena-starter-ids';
import type { calculateSaudiEosb } from '../calculators/saudi-eosb';
import type { SaudiNitaqatInput } from '../calculators/saudi-nitaqat';
import { DEFAULT_WATERMARK_ANGLE, DEFAULT_WATERMARK_OPACITY, validateWatermarkSettings } from '../pdf/watermark-settings';
import type { CustodyVariant } from '../audit/custody';
import type { LedgerOptions } from '../custody/consolidator';
import type { DispatchSettings } from '../dispatch/eml-pack';
import type { MaskPolicy } from '../shaping/redaction';
import { SEAL_PRESET_IDS, type SealPresetId } from '../pdf/seal-presets';
import { DEFAULT_SAFE_MARGIN_MM, isSafeMarginMm } from '../prepress/geometry';
import type { LookupJoinOptions, LookupRosterInput } from '../roster/lookup-join';
import { isSafeLocalPath } from './local-path';
import { getCliRecipeDefaults, isCliRecipeFilenamePattern } from './recipe-builder';

export { isSafeLocalComponent, isSafeLocalPath } from './local-path';

type LookupFile = Omit<LookupRosterInput, 'bytes'> & LookupJoinOptions;
type BatchFiles = { roster: string; outDir: string; preset?: string; sheet?: string; groupBy?: string; date?: string; lookup?: LookupFile;
  archivePathSettings?: Partial<ArchivePathSettings> } & ({ template: string; starterTemplate?: never } | { template?: never; starterTemplate: MenaStarterId });
export type BatchCommandLine = { files: BatchFiles; maskPolicies?: Readonly<Record<string, MaskPolicy>> } & (
  | { mode: 'preflight' }
  | { mode: 'fill'; strict: boolean; imposition?: Imposition; cover: boolean; watermark?: string; qr: boolean;
    filenamePattern?: string; requireCurrency?: string;
    monochromePrint?: true; printCertificate?: true; dispatch?: DispatchSettings; sealPreset?: { id: SealPresetId } | { path: string } });
export type CliCommand =
  | { mode: 'help' }
  | BatchCommandLine
  | { mode: 'packet'; templates: string[]; roster: string; outDir: string; mappings?: string; sheet?: string; groupBy?: string; cover: boolean;
    monochromePrint?: true; lookup?: LookupFile; archivePathSettings?: ArchivePathSettings }
  | { mode: 'extract'; outDir: string; source: { inDir: string } | { paths: string[] } }
  | { mode: 'verify'; manifest: string; source: { qrPayload: string } | { paths: string[]; variant?: CustodyVariant } }
  | { mode: 'merge-ledgers'; manifests: string[]; outDir: string; options: LedgerOptions }
  | { mode: 'studio'; template: StudioTemplateId; outDir: string }
  | { mode: 'studio'; starterTemplate: MenaStarterId; outDir: string }
  | { mode: 'tafqeet'; amount: string; currency: string; framed: boolean }
  | { mode: 'saudi-eosb'; input: Parameters<typeof calculateSaudiEosb>[0]; outDir?: string }
  | { mode: 'saudi-nitaqat'; input: SaudiNitaqatInput; outDir?: string }
  | { mode: 'hijri-date'; calendar: 'gregorian' | 'hijri'; date: string }
  | { mode: 'statement-pack'; roster: string; outDir: string; sheet?: string;
    groupKey?: string; currencyColumn?: string; monochromePrint: boolean }
  | { mode: 'inspect-prepress'; template: string; data?: string; outDir: string; sheet?: string;
    safeMarginMm: number; strictPrepress: boolean; cleanBidi: boolean }
  | { mode: 'diff-batch'; previous: string; next: string; outDir: string }
  | { mode: 'diff-template'; old: string; new: string; preset?: string; renameMap?: string; outDir: string };

export const CLI_USAGE = [
  'npm run arabiform-cli -- --mode preflight|fill --template <pdf> --roster <csv|xlsx> --out-dir <dir>',
  '  fill can use --starter-template <id> instead of --template [--filename-pattern <name.pdf>] [--require-currency <ISO code>]',
  '  [--preset <json>] [--sheet <name>] [--group-by <header>] [--date YYYY-MM-DD]',
  '  [--redact-field <field>=<keep-last-4|full-mask>] (repeat for multiple mapped text fields)',
  '  fill only: [--strict] [--imposition 1-up|2-up|4-up] [--cover] [--watermark <text>] [--qr] [--print-certificate] [--seal-preset <id|json-path>]',
  '  fill and packet: [--monochrome-print]',
  '  seal IDs: ' + SEAL_PRESET_IDS.join(', '),
  '  fill only: [--dispatch-eml <recipient-header> [--dispatch-cc <header>] --dispatch-subject <template> --dispatch-body <template>]',
  '  --sheet-base64url and --group-by-base64url accept unpadded UTF-8 base64url instead of the literal name.',
  'npm run arabiform-cli -- --mode packet --template <pdf> --template <pdf> [--template <pdf> ...] --roster <csv|xlsx> --out-dir <dir>',
  '  [--mappings <json>] [--sheet <name>] [--group-by <header>] [--cover]',
  '  preflight, fill and packet: [--folder-pattern <relative template>] [--filename-mode preserve-arabic|ascii-safe]',
  '  Packet mappings are an ordered JSON array of field-to-header objects or null for auto-mapping.',
  '  preflight, fill and packet: [--lookup-table <csv|xlsx> --join-primary-key <header> --join-lookup-key <header> [--lookup-sheet <name>] [--allow-unmatched-lookup]]',
  'npm run arabiform-cli -- --mode studio --template <id> --out-dir <dir>',
  '  studio IDs: ' + STUDIO_TEMPLATE_IDS.join(', '),
  'npm run arabiform-cli -- --mode studio --starter-template <id> --out-dir <dir>',
  '  MENA starter IDs: ' + MENA_STARTER_IDS.join(', '),
  'npm run arabiform-cli -- --mode tafqeet --amount <decimal> --currency <ISO code> [--no-frame]',
  'npm run arabiform-cli -- --mode saudi-eosb --monthly-wage <SAR decimal> --start-date YYYY-MM-DD --end-date YYYY-MM-DD',
  '  --reason termination|resignation [--out-dir <dir>]',
  'npm run arabiform-cli -- --mode saudi-nitaqat --saudi-count <n> --non-saudi-count <n> [--out-dir <dir>]',
  '  [--weighted-saudi-count <n>] [--weighted-non-saudi-count <n>] [--saudi-weight-bps <0–10000>] [--non-saudi-weight-bps <0–10000>] [--target-bps <0–10000>]',
  'npm run arabiform-cli -- --mode hijri-date (--gregorian YYYY-MM-DD | --hijri YYYY-MM-DD)',
  'npm run arabiform-cli -- --mode diff-template --old <pdf> --new <pdf> [--preset <json>] [--rename-map <json>] --out-dir <dir>',
  '  Rename map is a JSON object from old field names to exact new field names. Requires --preset.',
  'npm run arabiform-cli -- --mode diff-batch --previous <zip> --next <zip> --out-dir <dir>',
  'npm run arabiform-cli -- --mode statement-pack --roster <csv|xlsx> --out-dir <dir>',
  '  [--sheet <name>] [--group-key <header>] [--currency-col <header>] [--monochrome-print]',
  'npm run arabiform-cli -- --mode inspect-prepress --template <pdf> --out-dir <dir>',
  '  [--data <csv|xlsx>] [--sheet <name>] [--safe-margin-mm 3–15] [--strict-prepress] [--clean-bidi]',
  'npm run arabiform-cli -- --mode extract (--in-dir <dir> | <pdf>...) --out-dir <dir>',
  'npm run arabiform-cli -- --mode verify --manifest <json> ([--variant editable|flattened|merged] <pdf>... | --qr-payload <payload>)',
  'npm run arabiform-cli -- --mode merge-ledgers --manifest <json> --manifest <json> [--manifest <json> ...] --out-dir <dir>',
  '  Supply 2 to 12 unsigned v1/v2 manifests. [--require-single-template] [--strict-collisions]',
  'Exit codes: 0 clean, 2 flagged/blocked/unverified, 1 usage or local I/O error.',
].join('\n');

export class CliUsageError extends Error {}

const lookupFlags = ['lookup-table', 'lookup-sheet', 'join-primary-key', 'join-lookup-key', 'allow-unmatched-lookup'];
const archiveFlags = ['folder-pattern', 'filename-mode'];
const batchFlags = ['template', 'roster', 'out-dir', 'preset', 'sheet', 'sheet-base64url', 'group-by', 'group-by-base64url', 'date', 'redact-field', ...archiveFlags, ...lookupFlags];
const flagsByMode = {
  preflight: batchFlags,
  fill: [...batchFlags, 'starter-template', 'filename-pattern', 'require-currency', 'strict', 'imposition', 'cover', 'watermark', 'qr', 'print-certificate', 'seal-preset', 'monochrome-print',
    'dispatch-eml', 'dispatch-cc', 'dispatch-subject', 'dispatch-body'],
  packet: ['template', 'roster', 'out-dir', 'mappings', 'sheet', 'sheet-base64url', 'group-by', 'group-by-base64url', 'cover', 'monochrome-print', ...archiveFlags, ...lookupFlags],
  extract: ['in-dir', 'out-dir'],
  verify: ['manifest', 'qr-payload', 'variant'],
  'merge-ledgers': ['manifest', 'out-dir', 'require-single-template', 'strict-collisions'],
  studio: ['template', 'starter-template', 'out-dir'],
  tafqeet: ['amount', 'currency', 'no-frame'],
  'saudi-eosb': ['monthly-wage', 'start-date', 'end-date', 'reason', 'out-dir'],
  'saudi-nitaqat': ['saudi-count', 'non-saudi-count', 'weighted-saudi-count', 'weighted-non-saudi-count', 'saudi-weight-bps', 'non-saudi-weight-bps', 'target-bps', 'out-dir'],
  'hijri-date': ['gregorian', 'hijri'],
  'diff-template': ['old', 'new', 'preset', 'rename-map', 'out-dir'],
  'diff-batch': ['previous', 'next', 'out-dir'],
  'statement-pack': ['roster', 'out-dir', 'sheet', 'sheet-base64url', 'group-key', 'currency-col', 'monochrome-print'],
  'inspect-prepress': ['template', 'data', 'out-dir', 'sheet', 'sheet-base64url', 'safe-margin-mm', 'strict-prepress', 'clean-bidi'],
};
const boolFlags = new Set(['strict', 'cover', 'qr', 'print-certificate', 'monochrome-print', 'allow-unmatched-lookup', 'strict-prepress', 'clean-bidi',
  'require-single-template', 'strict-collisions', 'no-frame']);
const valueFlags = new Set(['mode', ...Object.values(flagsByMode).flat()].filter((flag) => !boolFlags.has(flag)));

export function cliWatermark(text: string) {
  return validateWatermarkSettings({ kind: 'custom', text, opacity: DEFAULT_WATERMARK_OPACITY, angle: DEFAULT_WATERMARK_ANGLE });
}

function nameOption(literal: string | undefined, encoded: string | undefined, flag: string) {
  if (literal !== undefined && encoded !== undefined) throw new CliUsageError('Use either --' + flag + ' or --' + flag + '-base64url.');
  if (encoded === undefined) {
    if (literal !== undefined && !literal.trim()) throw new CliUsageError('Expected a nonblank name for --' + flag + '.');
    return literal;
  }
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(encoded)) throw new Error();
    const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
    if (btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') !== encoded) throw new Error();
    const decoded = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Uint8Array.from(binary, (character) => character.charCodeAt(0)));
    if (!decoded.trim()) throw new Error();
    return decoded;
  } catch {
    throw new CliUsageError('Invalid UTF-8 base64url for --' + flag + '-base64url.');
  }
}

export function parseCliArgs(args: readonly string[]): CliCommand {
  if (args.length === 1 && args[0] === '--help') return { mode: 'help' };
  const values = new Map<string, string>();
  const paths: string[] = [];
  const templates: string[] = [];
  const manifests: string[] = [];
  const masks = new Map<string, MaskPolicy>();
  let positional = false;
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]!;
    if (!positional && arg === '--') {
      positional = true;
    } else if (!positional && arg.startsWith('-')) {
      const flag = arg.slice(2);
      if (!arg.startsWith('--') || (!valueFlags.has(flag) && !boolFlags.has(flag))) throw new CliUsageError('Unknown option ' + arg + '.');
      if (values.has(flag) && flag !== 'template' && flag !== 'manifest' && flag !== 'redact-field') throw new CliUsageError('Duplicate option ' + arg + '.');
      if (boolFlags.has(flag)) {
        values.set(flag, '');
      } else {
        const value = args[++index];
        const emptyTemplate = value === '' && (flag === 'dispatch-subject' || flag === 'dispatch-body' || flag === 'folder-pattern');
        if (value === undefined || !emptyTemplate && (!value || value.startsWith('--'))) throw new CliUsageError('Missing value for ' + arg + '.');
        if (flag === 'template') templates.push(value);
        if (flag === 'manifest') manifests.push(value);
        if (flag === 'redact-field') {
          const separator = value.lastIndexOf('=');
          const field = value.slice(0, separator);
          const policy = value.slice(separator + 1);
          if (separator <= 0 || !field.trim() || policy !== 'keep-last-4' && policy !== 'full-mask') {
            throw new CliUsageError('Expected --redact-field <field>=<keep-last-4|full-mask>.');
          }
          if (masks.has(field)) throw new CliUsageError('Duplicate --redact-field target.');
          masks.set(field, policy);
        }
        values.set(flag, value);
      }
    } else {
      paths.push(arg);
    }
  }
  const mode = values.get('mode');
  if (mode !== 'preflight' && mode !== 'fill' && mode !== 'packet' && mode !== 'extract' && mode !== 'verify' && mode !== 'studio'
    && mode !== 'tafqeet' && mode !== 'diff-template' && mode !== 'diff-batch' && mode !== 'statement-pack' && mode !== 'inspect-prepress'
    && mode !== 'merge-ledgers' && mode !== 'saudi-eosb' && mode !== 'saudi-nitaqat' && mode !== 'hijri-date') {
    throw new CliUsageError('Choose --mode ' + Object.keys(flagsByMode).join(', ') + '.');
  }
  if (mode !== 'packet' && templates.length > 1) throw new CliUsageError('Duplicate option --template.');
  if (mode !== 'merge-ledgers' && manifests.length > 1) throw new CliUsageError('Duplicate option --manifest.');
  for (const flag of values.keys()) {
    if (flag !== 'mode' && !flagsByMode[mode].includes(flag)) throw new CliUsageError('--' + flag + ' is unavailable in ' + mode + ' mode.');
  }
  if (paths.length && mode !== 'extract' && mode !== 'verify') throw new CliUsageError('Unexpected PDF arguments in ' + mode + ' mode.');

  const required = (flag: string) => {
    const value = values.get(flag);
    if (value === undefined) throw new CliUsageError('Missing --' + flag + '.');
    return value;
  };
  const pathValue = (value: string, label: string, extension?: RegExp) => {
    if (!isSafeLocalPath(value)) throw new CliUsageError('Unsafe local path for ' + label + '.');
    if (extension && !extension.test(value)) throw new CliUsageError('Unexpected file extension for ' + label + '.');
    return value;
  };
  const optionalPath = (flag: string, extension?: RegExp) => {
    const value = values.get(flag);
    return value === undefined ? undefined : pathValue(value, '--' + flag, extension);
  };
  if (mode === 'tafqeet') return { mode, amount: required('amount'), currency: required('currency'), framed: !values.has('no-frame') };
  if (mode === 'saudi-eosb') {
    return { mode, outDir: optionalPath('out-dir'), input: { monthlyWage: required('monthly-wage'),
      startDate: required('start-date'), endDate: required('end-date'), reason: required('reason') } };
  }
  if (mode === 'saudi-nitaqat') {
    const integer = (flag: string) => {
      const value = values.get(flag);
      return value === undefined ? undefined : /^\d+$/.test(value) ? Number(value) : NaN;
    };
    return { mode, outDir: optionalPath('out-dir'), input: {
      saudiCount: integer('saudi-count') ?? NaN, nonSaudiCount: integer('non-saudi-count') ?? NaN,
      weightedSaudiCount: integer('weighted-saudi-count'), weightedNonSaudiCount: integer('weighted-non-saudi-count'),
      saudiWeightBps: integer('saudi-weight-bps'), nonSaudiWeightBps: integer('non-saudi-weight-bps'), targetBps: integer('target-bps'),
    } };
  }
  if (mode === 'hijri-date') {
    if (values.has('gregorian') === values.has('hijri')) throw new CliUsageError('Supply either --gregorian or --hijri.');
    const calendar = values.has('gregorian') ? 'gregorian' : 'hijri';
    return { mode, calendar, date: required(calendar) };
  }
  if (mode === 'verify') {
    const manifest = pathValue(required('manifest'), '--manifest', /\.json$/i);
    const qrPayload = values.get('qr-payload');
    const variant = values.get('variant');
    if (variant !== undefined && variant !== 'editable' && variant !== 'flattened' && variant !== 'merged') {
      throw new CliUsageError('Expected editable, flattened, or merged for --variant.');
    }
    if (qrPayload !== undefined ? paths.length || variant : !paths.length) {
      throw new CliUsageError('Provide PDF arguments or --qr-payload. --variant applies only to PDFs.');
    }
    return { mode, manifest, source: qrPayload !== undefined ? { qrPayload } : {
      paths: paths.map((path) => pathValue(path, 'PDF', /\.pdf$/i)), variant,
    } };
  }
  const outDir = pathValue(required('out-dir'), '--out-dir');
  if (mode === 'merge-ledgers') {
    return { mode, manifests: manifests.map((path) => pathValue(path, '--manifest', /\.json$/i)), outDir,
      options: { requireSingleTemplate: values.has('require-single-template'), strictCollisions: values.has('strict-collisions') } };
  }
  if (mode === 'inspect-prepress') {
    const data = optionalPath('data', /\.(?:csv|xlsx)$/i);
    const sheet = nameOption(values.get('sheet'), values.get('sheet-base64url'), 'sheet');
    const margin = values.get('safe-margin-mm');
    const safeMarginMm = margin === undefined ? DEFAULT_SAFE_MARGIN_MM : Number(margin);
    const cleanBidi = values.has('clean-bidi');
    if (cleanBidi && !data) throw new CliUsageError('--clean-bidi requires --data.');
    if (sheet !== undefined && (!data || !/\.xlsx$/i.test(data))) throw new CliUsageError('--sheet applies only to .xlsx data.');
    if (margin !== undefined && (!/^\d+(?:\.\d+)?$/u.test(margin) || !isSafeMarginMm(safeMarginMm))) {
      throw new CliUsageError('Expected a safe margin from 3 to 15 mm.');
    }
    return { mode, template: pathValue(required('template'), '--template', /\.pdf$/i), data, outDir, sheet, safeMarginMm,
      cleanBidi, strictPrepress: values.has('strict-prepress') };
  }
  if (mode === 'diff-batch') {
    return { mode, outDir, previous: pathValue(required('previous'), '--previous', /\.zip$/i),
      next: pathValue(required('next'), '--next', /\.zip$/i) };
  }
  if (mode === 'diff-template') {
    const preset = optionalPath('preset', /\.json$/i);
    const renameMap = optionalPath('rename-map', /\.json$/i);
    if (renameMap && !preset) throw new CliUsageError('--rename-map requires --preset.');
    return { mode, outDir, preset, renameMap,
      old: pathValue(required('old'), '--old', /\.pdf$/i), new: pathValue(required('new'), '--new', /\.pdf$/i) };
  }
  if (mode === 'extract') {
    const inDir = optionalPath('in-dir');
    if (inDir !== undefined ? paths.length : !paths.length) throw new CliUsageError('Provide either --in-dir or 1 to 200 PDF paths.');
    if (paths.length > 200) throw new CliUsageError('Extract accepts 1 to 200 PDF files.');
    return { mode, outDir, source: inDir === undefined ? {
      paths: paths.map((path) => pathValue(path, 'PDF', /\.pdf$/i)),
    } : { inDir } };
  }
  if (mode === 'studio') {
    const starter = values.get('starter-template');
    if (starter !== undefined) {
      if (values.has('template')) throw new CliUsageError('Use either --template or --starter-template.');
      const starterTemplate = MENA_STARTER_IDS.find((candidate) => candidate === starter);
      if (!starterTemplate) throw new CliUsageError('Unknown MENA starter template ID.');
      return { mode, starterTemplate, outDir };
    }
    const template = required('template');
    const id = STUDIO_TEMPLATE_IDS.find((candidate) => candidate === template);
    if (!id) throw new CliUsageError('Unknown studio template ID.');
    return { mode, template: id, outDir };
  }
  const template = mode === 'packet' || mode === 'statement-pack' || values.has('starter-template') ? undefined : required('template');
  const roster = pathValue(required('roster'), '--roster', /\.(?:csv|xlsx)$/i);
  const sheet = nameOption(values.get('sheet'), values.get('sheet-base64url'), 'sheet');
  if (sheet !== undefined && !/\.xlsx$/i.test(roster)) throw new CliUsageError('--sheet applies only to .xlsx rosters.');
  if (mode === 'statement-pack') return { mode, roster, sheet, outDir,
    groupKey: nameOption(values.get('group-key'), undefined, 'group-key'),
    currencyColumn: nameOption(values.get('currency-col'), undefined, 'currency-col'),
    monochromePrint: values.has('monochrome-print') };
  const groupBy = nameOption(values.get('group-by'), values.get('group-by-base64url'), 'group-by');
  const folderPattern = values.get('folder-pattern');
  const filenameMode = values.get('filename-mode');
  if (filenameMode !== undefined && !isArchiveFilenameMode(filenameMode)) {
    throw new CliUsageError('Expected preserve-arabic or ascii-safe for --filename-mode.');
  }
  const archivePathSettings = folderPattern !== undefined || filenameMode !== undefined ? {
    ...(folderPattern !== undefined && { folderPattern }), ...(filenameMode !== undefined && { filenameMode }),
  } : undefined;
  let lookup: LookupFile | undefined;
  if (lookupFlags.some((flag) => values.has(flag))) {
    const name = pathValue(required('lookup-table'), '--lookup-table', /\.(?:csv|xlsx)$/i);
    const sheetName = nameOption(values.get('lookup-sheet'), undefined, 'lookup-sheet');
    if (sheetName !== undefined && !/\.xlsx$/i.test(name)) throw new CliUsageError('--lookup-sheet applies only to .xlsx lookup tables.');
    lookup = { name, ...(sheetName !== undefined && { sheetName }),
      primaryKeyColumn: nameOption(required('join-primary-key'), undefined, 'join-primary-key')!,
      lookupKeyColumn: nameOption(required('join-lookup-key'), undefined, 'join-lookup-key')!,
      unmatchedPolicy: values.has('allow-unmatched-lookup') ? 'allow-blank' : 'block-unmatched' };
  }
  if (mode === 'packet') {
    if (templates.length < 2 || templates.length > 4) throw new CliUsageError('Supply 2 to 4 ordered --template paths.');
    return { mode, templates: templates.map((path) => pathValue(path, '--template', /\.pdf$/i)),
      roster, outDir, mappings: optionalPath('mappings', /\.json$/i), sheet, groupBy, cover: values.has('cover'),
      ...(archivePathSettings && { archivePathSettings: { folderPattern: folderPattern ?? '', filenameMode: filenameMode ?? 'preserve-arabic' } }),
      ...(values.has('monochrome-print') && { monochromePrint: true }), ...(lookup && { lookup }) };
  }
  const date = values.get('date');
  if (date !== undefined) {
    const parsed = new Date(date + 'T00:00:00.000Z');
    if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== date) {
      throw new CliUsageError('Expected a valid YYYY-MM-DD for --date.');
    }
  }
  const starter = values.get('starter-template');
  const starterTemplate = MENA_STARTER_IDS.find((id) => id === starter);
  if (starter !== undefined && !starterTemplate) throw new CliUsageError('Unknown MENA starter template ID.');
  if (starterTemplate && values.has('template')) throw new CliUsageError('Use either --template or --starter-template.');
  const templateSource = starterTemplate ? { starterTemplate } : { template: pathValue(template!, '--template', /\.pdf$/i) };
  const files = { ...templateSource, roster, outDir, preset: optionalPath('preset', /\.json$/i), sheet, groupBy, date,
    ...(lookup && { lookup }), ...(archivePathSettings && { archivePathSettings }) };
  const redaction = masks.size ? { maskPolicies: Object.fromEntries(masks) } : {};
  if (mode === 'preflight') return { mode, files, ...redaction };
  const filenamePattern = values.get('filename-pattern');
  if (filenamePattern !== undefined && !isCliRecipeFilenamePattern(filenamePattern)) throw new CliUsageError('Invalid --filename-pattern. Use a safe PDF basename with roster or virtual tokens.');
  const requireCurrency = values.get('require-currency');
  if (requireCurrency !== undefined && (!starterTemplate || files.preset || !getCliRecipeDefaults(starterTemplate).supportedCurrencies.some((code) => code === requireCurrency))) {
    throw new CliUsageError('--require-currency needs a supported currency and a compatible MENA starter without --preset.');
  }
  const imposition = values.get('imposition');
  if (imposition !== undefined && !isImposition(imposition)) throw new CliUsageError('Expected 1-up, 2-up, or 4-up for --imposition.');
  const watermark = values.get('watermark');
  if (watermark !== undefined && !cliWatermark(watermark)) throw new CliUsageError('Invalid --watermark text. Use 1 to 32 printable characters.');
  const recipientColumn = values.get('dispatch-eml');
  const ccColumn = values.get('dispatch-cc');
  if (recipientColumn === undefined && ['dispatch-cc', 'dispatch-subject', 'dispatch-body'].some((flag) => values.has(flag))) {
    throw new CliUsageError('Dispatch settings require --dispatch-eml <recipient-header>.');
  }
  const dispatch = recipientColumn === undefined ? undefined : {
    recipientColumn, ccColumn, subjectTemplate: required('dispatch-subject'), bodyTemplate: required('dispatch-body'),
  };
  const seal = values.get('seal-preset');
  const sealId = SEAL_PRESET_IDS.find((id) => id === seal);
  const sealPreset = sealId ? { id: sealId } : seal === undefined ? undefined : { path: pathValue(seal, '--seal-preset', /\.json$/i) };
  return { mode, files, strict: values.has('strict'), imposition, cover: values.has('cover'), watermark, qr: values.has('qr'),
    ...(filenamePattern !== undefined && { filenamePattern }), ...(requireCurrency !== undefined && { requireCurrency }),
    ...(values.has('monochrome-print') && { monochromePrint: true }),
    ...(values.has('print-certificate') && { printCertificate: true }), ...redaction, ...(dispatch && { dispatch }), ...(sealPreset && { sealPreset }) };
}
