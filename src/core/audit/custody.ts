import type { ExportScope } from '../worker/row-selection';
import type { ArchivePathReport } from '../archive/path-contract';
import type { MonochromeProof } from '../pdf/monochrome';
import type { CustodyQrRecord } from '../custody/records';
import { lookupJoinAudit, type LookupJoinAudit, type LookupJoinOptions } from '../roster/lookup-join';

export interface CustodySources {
  templateSha256: string;
  rosterSha256: string;
  sheetName?: string;
  lookupTableSha256?: string;
  lookupSheetName?: string;
  lookupJoin?: LookupJoinAudit;
}

export interface CustodyLookupInput extends LookupJoinOptions {
  bytes: Uint8Array | ArrayBuffer;
  sheetName?: string;
  unmatchedKeysCount: number;
}

export interface CustodyEntry {
  filename: string;
  sha256: string;
  bytes: number;
  zipPath?: string;
}

export interface GroupedCustodyEntry extends CustodyEntry {
  groupValue: string | null;
  folder: string;
  zipPath: string;
  rowNumbers: number[];
}

export type CustodyVariant = 'editable' | 'flattened' | 'merged';

interface CustodyOutputs extends Partial<MonochromeProof>, Partial<ArchivePathReport> {
  entries?: readonly CustodyEntry[];
  flattenedEntries?: readonly CustodyEntry[];
  mergedPdfSha256?: string;
  groupByColumn?: string;
  groups?: readonly GroupedCustodyEntry[];
  qrRecords?: readonly CustodyQrRecord[];
  redactedFields?: readonly string[];
  attachmentVariant?: Exclude<CustodyVariant, 'merged'>;
}

export interface CustodyManifest extends CustodySources, CustodyOutputs, Partial<ExportScope> {
  version: 1 | 2;
  redactedReview?: true;
}

export const CUSTODY_PREFIX_LENGTH = 12;
export const MERGED_CUSTODY_FILENAME = 'arabiform-merged.pdf';

export async function sha256(bytes: Uint8Array | ArrayBuffer): Promise<string> {
  const input = bytes instanceof ArrayBuffer ? bytes : bytes.buffer instanceof ArrayBuffer
    ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) : Uint8Array.from(bytes);
  const digest = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function hashCustodySources(template: Uint8Array | ArrayBuffer, roster: Uint8Array | ArrayBuffer, sheetName?: string,
  lookup?: CustodyLookupInput): Promise<CustodySources> {
  const [templateSha256, rosterSha256, lookupTableSha256] = await Promise.all([sha256(template), sha256(roster), lookup && sha256(lookup.bytes)]);
  return { templateSha256, rosterSha256, ...(sheetName !== undefined && { sheetName }),
    ...(lookup && { lookupTableSha256, ...(lookup.sheetName !== undefined && { lookupSheetName: lookup.sheetName }),
      lookupJoin: lookupJoinAudit(lookup, lookup.unmatchedKeysCount) }) };
}

export function createCustodyManifest(
  { templateSha256, rosterSha256, sheetName, lookupTableSha256, lookupSheetName, lookupJoin }: CustodySources,
  { entries, flattenedEntries, mergedPdfSha256, groupByColumn, groups, qrRecords, redactedFields, attachmentVariant,
    monochromeProof, colorSpace, contrastRatios, plannedArchivePaths, pathSanitizations }: CustodyOutputs = {},
  scope?: ExportScope,
): string {
  const manifest: CustodyManifest = {
    version: flattenedEntries && attachmentVariant === undefined ? 2 : 1, templateSha256, rosterSha256,
    ...(sheetName !== undefined && { sheetName }),
    ...(lookupTableSha256 !== undefined && { lookupTableSha256, lookupSheetName, lookupJoin }),
    ...(monochromeProof && { monochromeProof, colorSpace, contrastRatios }),
    ...(scope && { exportScope: scope.exportScope, selectedRowNumbers: scope.selectedRowNumbers }),
    ...(redactedFields?.length && { redactedReview: true, redactedFields: [...new Set(redactedFields)] }),
    ...(attachmentVariant && { attachmentVariant }),
    ...(entries && { entries: entries.map(({ filename, sha256, bytes, zipPath }) => ({ filename, sha256, bytes, ...(zipPath !== undefined && { zipPath }) })) }),
    ...(flattenedEntries && { flattenedEntries: flattenedEntries.map(({ filename, sha256, bytes, zipPath }) =>
      ({ filename, sha256, bytes, ...(zipPath !== undefined && { zipPath }) })) }),
    ...(mergedPdfSha256 && { mergedPdfSha256 }),
    ...(groupByColumn !== undefined && { groupByColumn }),
    ...(groups && { groups: groups.map(({ groupValue, folder, rowNumbers, filename, zipPath, sha256, bytes }) =>
      ({ groupValue, folder, rowNumbers, filename, zipPath, sha256, bytes })) }),
    ...(qrRecords?.length && { qrRecords: qrRecords.map(({ rowNumber, payload }) => ({ rowNumber, payload })) }),
    ...(plannedArchivePaths && { plannedArchivePaths, pathSanitizations }),
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}
