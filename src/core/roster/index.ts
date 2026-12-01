import Papa from 'papaparse';
import { inspectWorkbook, type RosterWorkbook } from './xlsx';

export { hasVirtualFilenameToken, makeFilenames, planFilenames, type FilenamePlan } from './filenames';

export type RosterWarningCode = 'excel-scientific-notation-warning' | 'excel-numeric-identifier-warning' | 'excel-formula-warning' | 'excel-cell-error-warning' | 'excel-number-format-warning';

export interface RosterWarning {
  column: string;
  code: RosterWarningCode;
  source: { row: number; column: string };
  formulaHasCachedValue?: boolean;
  sourceTable?: 'lookup';
}

export interface RosterRow {
  values: Record<string, string>;
  warnings: RosterWarning[];
  sourceRowNumber?: number;
}

export interface RosterSheet {
  name: string;
  headers: string[];
  rows: RosterRow[];
}

export interface Roster {
  sheets: RosterSheet[];
}

const aliases = [
  ['name', 'full name', 'employee name', 'student name', 'participant name', 'الاسم', 'الاسم الكامل', 'اسم الموظف', 'اسم الطالب'],
  ['id', 'number', 'id number', 'badge', 'badge number', 'employee id', 'student id', 'الرقم', 'رقم الهوية', 'رقم الموظف', 'رقم الطالب'],
  ['date', 'التاريخ', 'تاريخ'],
  ['title', 'course', 'course title', 'job title', 'الدورة', 'العنوان', 'المسمى الوظيفي'],
  ['notes', 'remarks', 'comments', 'description', 'ملاحظات', 'الملاحظات', 'الوصف'],
  ['email', 'e-mail', 'البريد الالكتروني', 'البريد الإلكتروني'],
  ['phone', 'telephone', 'mobile', 'phone number', 'الهاتف', 'رقم الهاتف', 'الجوال'],
  ['zip', 'zip code', 'postal code', 'الرمز البريدي'],
];

function normalize(text: string): string {
  return text.normalize('NFKD').replace(/[\u064b-\u065f\u0670\u0640]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

const aliasGroups = aliases.map((group) => group.map(normalize));

function decodeCsv(bytes: Uint8Array): string {
  if ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] !== 0 && bytes[1] === 0 && bytes[3] === 0)) {
    return new TextDecoder('utf-16le', { fatal: true }).decode(bytes);
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be', { fatal: true }).decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

export function rosterHeaders(cells: readonly (string | undefined)[], exactHeaders = false): string[] {
  const headers = Array.from(cells, (value) => exactHeaders ? value ?? '' : (value ?? '').trim());
  const normalized = headers.map(normalize);
  if (!headers.length || normalized.some((value) => !value) || new Set(normalized).size !== headers.length) {
    throw new Error('invalid-roster-headers');
  }
  return headers;
}

export function inspectRosterWorkbook(input: Uint8Array | ArrayBuffer, options?: RosterReadOptions): RosterWorkbook {
  return inspectWorkbook(input instanceof Uint8Array ? input : new Uint8Array(input),
    (cells) => rosterHeaders(cells, options?.exactHeaders), aliasGroups, normalize, options);
}

interface RosterReadOptions {
  sheetName?: string;
  preserveExplicitEmptyRows?: boolean;
  exactHeaders?: boolean;
  identifierColumns?: ReadonlySet<string>;
  decimalColumns?: ReadonlySet<string>;
}

export async function readRoster(input: Uint8Array | ArrayBuffer, filename: string, options?: RosterReadOptions): Promise<Roster> {
  if (/\.xlsx$/i.test(filename)) {
    const workbook = inspectRosterWorkbook(input, options);
    return { sheets: options?.sheetName === undefined
      ? workbook.sheetNames.map((name) => workbook.readSheet(name)) : [workbook.readSheet(options.sheetName)] };
  }
  if (!/\.(?:csv|tsv)$/i.test(filename)) throw new Error('unsupported-roster');
  const isTsv = /\.tsv$/i.test(filename);
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const source = decodeCsv(bytes);
  // Papa ignores the first BOM and reports record offsets in that same string.
  const csv = source.replace(/^\uFEFF/, '');
  const dialect = Papa.parse<string[]>(source, { preview: 1, skipEmptyLines: true, ...(isTsv ? { delimiter: '\t' } : {}) }).meta;
  const rows: RosterRow[] = [];
  let headers: string[] | undefined;
  let cursor = 0;
  let line = 1;
  Papa.parse<string[]>(source, { delimiter: isTsv ? '\t' : dialect.delimiter, newline: dialect.linebreak as '\r' | '\n' | '\r\n', dynamicTyping: false,
    step({ data, errors, meta }) {
      if (errors.length) throw new Error('invalid-csv');
      const record = csv.slice(cursor, meta.cursor);
      const sourceRowNumber = line;
      cursor = meta.cursor;
      line += record.match(/\r\n|\r|\n/g)?.length ?? 0;
      if (data.length === 1 && data[0] === '' && !(headers && options?.preserveExplicitEmptyRows && record.startsWith('"'))) return;
      if (!headers) {
        headers = rosterHeaders(data, options?.exactHeaders);
        return;
      }
      if (data.length > headers.length) throw new Error('invalid-csv');
      rows.push({ values: Object.fromEntries(headers.map((header, column) => [header, data[column] ?? ''])), warnings: [], sourceRowNumber });
    },
  });
  if (!headers) throw new Error('invalid-roster-headers');
  return { sheets: [{ name: isTsv ? 'TSV' : 'CSV', headers, rows }] };
}

export function autoMap(fieldNames: readonly string[], headers: readonly string[]): Record<string, string> {
  const byNormalized = headers.map((header) => ({ header, normalized: normalize(header) }));
  const mapped = new Map<string, string>();
  for (const field of fieldNames) {
    const candidate = normalize(field);
    const exact = byNormalized.filter((header) => candidate === header.normalized);
    if (exact.length === 1) mapped.set(field, exact[0]!.header);
  }
  const available = byNormalized.filter(({ header }) => ![...mapped.values()].includes(header));
  const inferred = new Map<string, string>();
  for (const field of fieldNames) {
    if (mapped.has(field)) continue;
    const aliases = aliasGroups.find((group) => group.includes(normalize(field)));
    const candidates = available.filter((header) => aliases?.includes(header.normalized));
    if (candidates.length === 1) inferred.set(field, candidates[0]!.header);
  }
  for (const [field, header] of inferred) {
    if ([...inferred.values()].filter((value) => value === header).length === 1) mapped.set(field, header);
  }
  return Object.fromEntries(mapped);
}
