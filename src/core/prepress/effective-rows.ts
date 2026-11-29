import { sha256 } from '../audit/custody';
import type { RosterRow } from '../roster';

export function hashPrepressEffectiveRows(rows: readonly RosterRow[]): Promise<string> {
  const canonical = rows.map(({ sourceRowNumber, values }) =>
    [sourceRowNumber ?? null, Object.keys(values).sort().map((key) => [key, values[key]])]);
  return sha256(new TextEncoder().encode(JSON.stringify(canonical)));
}
