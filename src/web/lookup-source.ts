import type { RosterSheet } from '../core/roster';
import { joinLookup, type LookupJoinOptions } from '../core/roster/lookup-join';
import type { BatchInput } from '../core/worker/protocol';
import { loadRosterSource, type CellState, type RosterSource } from './roster-source';

type LookupSettings = Required<Pick<LookupJoinOptions, 'primaryKeyColumn' | 'lookupKeyColumn' | 'unmatchedPolicy'>>;
type LookupSource = RosterSource & { evaluate: typeof evaluateLookup };
export type LoadedLookup = LookupSettings & { status: 'loaded'; source: LookupSource };
export type LookupAttachment = LoadedLookup | { status: 'loading'; name: string } | { status: 'error'; name: string; error: string };

export async function inspectLookup(file: File): Promise<LookupSource> {
  return { ...await loadRosterSource(file, new Date(), { preserveExplicitEmptyRows: true }), evaluate: evaluateLookup };
}

function evaluateLookup({ source, primaryKeyColumn, lookupKeyColumn, unmatchedPolicy }: LoadedLookup,
  primary: RosterSheet | undefined, edits: CellState['edits']) {
  if (!primary || !source.sheet || !primaryKeyColumn || !lookupKeyColumn) return;
  const options = { primaryKeyColumn, lookupKeyColumn, unmatchedPolicy };
  const rows = primary.rows.map((row, index) => Object.hasOwn(edits[index] ?? {}, primaryKeyColumn)
    ? { ...row, values: { ...row.values, [primaryKeyColumn]: edits[index]![primaryKeyColumn]! } } : row);
  const result = joinLookup({ ...primary, rows }, source.sheet, options);
  const input: BatchInput['lookup'] = result.status === 'ready'
    ? { ...options, bytes: source.bytes, sheetName: source.sheetName, unmatchedKeysCount: result.unmatchedKeysCount }
    : undefined;
  return { result, input };
}
