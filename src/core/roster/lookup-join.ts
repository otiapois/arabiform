import type { RosterRow, RosterSheet } from './index';

export type LookupUnmatchedPolicy = 'block-unmatched' | 'allow-blank';

export interface LookupJoinOptions {
  primaryKeyColumn: string;
  lookupKeyColumn: string;
  unmatchedPolicy?: LookupUnmatchedPolicy;
  trimWhitespace?: boolean;
}

export interface LookupJoinAudit extends Required<LookupJoinOptions> {
  unmatchedKeysCount: number;
}

export interface LookupRosterInput {
  bytes: Uint8Array | ArrayBuffer;
  name: string;
  sheetName?: string;
}

export type LookupIssue =
  | { code: 'missing-primary-key-column' | 'missing-lookup-key-column'; column: string }
  | { code: 'empty-lookup-key' | 'unmatched-primary-key'; key: string; rowNumber: number }
  | { code: 'duplicate-lookup-key'; key: string; rowNumbers: number[]; occurrences: { key: string; rowNumber: number }[] };

interface LookupJoinDiagnostics {
  issues: LookupIssue[];
  matchedRowsCount: number;
  unmatchedKeysCount: number;
  joinedColumns: { lookupColumn: string; column: string }[];
}

export type LookupJoinResult = LookupJoinDiagnostics & ({ status: 'ready'; sheet: RosterSheet } | { status: 'blocked' });

export function lookupJoinAudit({ primaryKeyColumn, lookupKeyColumn, unmatchedPolicy = 'block-unmatched', trimWhitespace = false }: LookupJoinOptions,
  unmatchedKeysCount: number): LookupJoinAudit {
  return { primaryKeyColumn, lookupKeyColumn, unmatchedPolicy, trimWhitespace, unmatchedKeysCount };
}

export function joinLookup(primary: RosterSheet, lookup: RosterSheet, options: LookupJoinOptions): LookupJoinResult {
  const { primaryKeyColumn, lookupKeyColumn, unmatchedPolicy = 'block-unmatched', trimWhitespace = false } = options;
  const primaryHeaders = new Set(primary.headers);
  const issues: LookupIssue[] = [];
  if (!primaryHeaders.has(primaryKeyColumn)) issues.push({ code: 'missing-primary-key-column', column: primaryKeyColumn });
  if (!lookup.headers.includes(lookupKeyColumn)) issues.push({ code: 'missing-lookup-key-column', column: lookupKeyColumn });
  if (issues.length) return { status: 'blocked', issues, matchedRowsCount: 0, unmatchedKeysCount: 0, joinedColumns: [] };

  const columns = lookup.headers.filter((header) => header !== lookupKeyColumn);
  const lookupHeaders = new Set(columns);
  const takenPrefixes = new Set<string>();
  for (const header of primaryHeaders) {
    const dot = header.indexOf('.');
    if (dot > 0 && lookupHeaders.has(header.slice(dot + 1))) takenPrefixes.add(header.slice(0, dot));
  }
  let prefix = 'Lookup';
  for (let suffix = 2; takenPrefixes.has(prefix); suffix++) prefix = `Lookup${suffix}`;
  const joinedColumns = columns.map((lookupColumn) => ({ lookupColumn, column: `${prefix}.${lookupColumn}` }));
  const warningColumns = new Map(joinedColumns.map(({ lookupColumn, column }) => [lookupColumn, column]));
  warningColumns.set(lookupKeyColumn, primaryKeyColumn);
  const lookupRows = new Map<string, { row: RosterRow; occurrences: { key: string; rowNumber: number }[] }>();
  const joinKey = (key: string) => trimWhitespace ? key.trim() : key;
  const cell = ({ values }: RosterRow, column: string) => Object.hasOwn(values, column) ? values[column]! : '';
  for (const [index, row] of lookup.rows.entries()) {
    const key = cell(row, lookupKeyColumn);
    const normalized = joinKey(key);
    const rowNumber = row.sourceRowNumber ?? index + 2;
    if (!normalized) {
      issues.push({ code: 'empty-lookup-key', key, rowNumber });
      continue;
    }
    const existing = lookupRows.get(normalized);
    if (existing) existing.occurrences.push({ key, rowNumber });
    else lookupRows.set(normalized, { row, occurrences: [{ key, rowNumber }] });
  }
  for (const [key, { occurrences }] of lookupRows) {
    if (occurrences.length > 1) issues.push({ code: 'duplicate-lookup-key', key, occurrences, rowNumbers: occurrences.map(({ rowNumber }) => rowNumber) });
  }

  let unmatchedKeysCount = 0;
  const matches = primary.rows.map((row, index) => {
    const key = cell(row, primaryKeyColumn);
    const match = lookupRows.get(joinKey(key));
    if (match) return match.row;
    unmatchedKeysCount++;
    issues.push({ code: 'unmatched-primary-key', key, rowNumber: row.sourceRowNumber ?? index + 2 });
    return undefined;
  });
  const diagnostics = { issues, unmatchedKeysCount, matchedRowsCount: primary.rows.length - unmatchedKeysCount, joinedColumns };
  if (issues.some(({ code }) => code !== 'unmatched-primary-key' || unmatchedPolicy !== 'allow-blank')) return { status: 'blocked', ...diagnostics };

  const rows = primary.rows.map((row, index) => {
    const match = matches[index];
    return { ...row,
      values: { ...row.values, ...Object.fromEntries(joinedColumns.map(({ lookupColumn, column }) => [column, match ? cell(match, lookupColumn) : ''])) },
      warnings: [...row.warnings, ...(match?.warnings.flatMap((warning) => {
        const column = warningColumns.get(warning.column);
        return column === undefined ? [] : [{ ...warning, column, sourceTable: 'lookup' as const }];
      }) ?? [])],
    };
  });
  return { status: 'ready', ...diagnostics, sheet: { name: primary.name, headers: [...primary.headers, ...joinedColumns.map(({ column }) => column)], rows } };
}
