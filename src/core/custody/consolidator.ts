import { sha256 } from '../audit/custody';
import { filenameKey } from '../roster/filenames';
import { parseCustodyManifest } from './verify';

export const MAX_LEDGER_MANIFESTS = 12;
export const MAX_LEDGER_MANIFEST_BYTES = 4 * 1024 * 1024;
export const MAX_LEDGER_TOTAL_BYTES = 24 * 1024 * 1024;
export const MAX_LEDGER_RECORDS = 25_000;
export const LEDGER_FILENAMES = {
  pdf: 'master-custody-index.pdf',
  csv: 'master-custody-register.csv',
  xlsx: 'master-custody-register.xlsx',
  audit: 'master-custody-audit.json',
} as const;

export const LEDGER_NOTICE = 'Unsigned archive index. Hashes identify supplied bytes. Issuer authenticity requires separate evidence.';

export interface LedgerSource { name: string; bytes: Uint8Array | ArrayBuffer }
export interface LedgerOptions { requireSingleTemplate?: boolean; strictCollisions?: boolean }
export interface LedgerBatchReference { index: number; name: string }

export interface LedgerBatch extends LedgerBatchReference {
  sha256: string;
  bytes: number;
  version: 1 | 2;
  templateSha256: string;
  rosterSha256: string;
  exportScope?: 'all-ready' | 'selected-subset';
  recordCount: number;
  redactedReview: boolean;
}

export interface LedgerWitness {
  batchIndex: number;
  batchName: string;
  position: number;
  sourceRowNumber?: number;
  filename?: string;
  archivePath?: string;
}

interface RecordPdf { sha256: string; bytes: number }
export interface LedgerRow extends LedgerWitness {
  referenceKind: 'source-row' | 'receipt-position';
  serial?: string;
  pdfs: Partial<Record<'receipt' | 'editable' | 'flattened', RecordPdf>>;
}

interface IssueBase { severity: 'advisory' | 'blocking'; batches: LedgerBatchReference[] }
interface CollisionIssue extends IssueBase {
  code: 'CROSS_BATCH_RECORD_COLLISION';
  kind: 'filename' | 'serial' | 'pdf-sha256';
  key: string;
  witnesses: LedgerWitness[];
}

export type LedgerIssue = CollisionIssue | (IssueBase & (
  | { code: 'INVALID_BATCH_COUNT' | 'UNKNOWN_RECORD_MEMBERSHIP' | 'RECORD_LIMIT' | 'TEMPLATE_HASH_DRIFT' | 'REDACTED_BATCH_MIXED' }
  | { code: 'DUPLICATE_BATCH_DIGEST'; key: string }
  | { code: 'INVALID_MANIFEST'; reason: 'size-limit' | 'total-bytes-limit' | 'invalid-name' | 'invalid-utf8' | 'invalid-schema' | 'inconsistent-pdf-length' }
));

export interface LedgerResult {
  status: 'ready' | 'blocked';
  batches: LedgerBatch[];
  rows: LedgerRow[];
  recordCount: number;
  issues: LedgerIssue[];
  policy: Required<LedgerOptions>;
}

type CollisionKind = CollisionIssue['kind'];
type Receipt = Awaited<ReturnType<typeof parseCustodyManifest>>;
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const compareText = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const batchOrder = (a: LedgerBatchReference, b: LedgerBatchReference) => compareText(a.name, b.name) || a.index - b.index;

function serialKey(serial: string) {
  return serial.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) & 15));
}

function recordRows(receipt: Receipt, batch: LedgerBatch): LedgerRow[] {
  const { selectedRowNumbers, entries, flattenedEntries, version, attachmentVariant } = receipt.recordMembership;
  return Array.from({ length: batch.recordCount }, (_, index) => {
    const primary = entries?.[index] ?? flattenedEntries?.[index];
    const sourceRowNumber = selectedRowNumbers?.[index];
    const filename = primary?.filename;
    const stem = filename?.slice(0, -4);
    const serial = stem && /^[0-9\u0660-\u0669\u06f0-\u06f9]+$/.test(stem) ? stem : undefined;
    const pdfs: LedgerRow['pdfs'] = {};
    const editable = entries?.[index];
    const flattened = flattenedEntries?.[index];
    if (editable) pdfs[version === 2 || attachmentVariant === 'editable' ? 'editable' : 'receipt'] = { sha256: editable.sha256, bytes: editable.bytes };
    if (flattened) pdfs.flattened = { sha256: flattened.sha256, bytes: flattened.bytes };
    return {
      batchIndex: batch.index, batchName: batch.name, position: index + 1,
      referenceKind: sourceRowNumber === undefined ? 'receipt-position' : 'source-row',
      ...(sourceRowNumber !== undefined && { sourceRowNumber }),
      ...(filename !== undefined && { filename }),
      ...(serial !== undefined && { serial }),
      ...(primary?.zipPath !== undefined && { archivePath: primary.zipPath }),
      pdfs,
    };
  });
}

function crossBatchCollisions(rows: readonly LedgerRow[], byIndex: ReadonlyMap<number, LedgerBatch>, strict: boolean): CollisionIssue[] {
  const keys: Record<CollisionKind, Map<string, LedgerWitness[]>> = {
    filename: new Map(), serial: new Map(), 'pdf-sha256': new Map(),
  };
  for (const { batchIndex, batchName, position, sourceRowNumber, filename, archivePath, serial, pdfs } of rows) {
    const witness = { batchIndex, batchName, position, sourceRowNumber, filename, archivePath };
    const add = (kind: CollisionKind, key: string) => {
      const matches = keys[kind];
      const known = matches.get(key);
      if (known) known.push(witness);
      else matches.set(key, [witness]);
    };
    if (filename) add('filename', filenameKey(filename));
    if (serial) add('serial', serialKey(serial));
    for (const digest of new Set(Object.values(pdfs).map(({ sha256 }) => sha256))) add('pdf-sha256', digest);
  }

  const issues: CollisionIssue[] = [];
  const severity = strict ? 'blocking' : 'advisory';
  const order = (a: number, b: number) => {
    const left = byIndex.get(a)!;
    const right = byIndex.get(b)!;
    return compareText(left.name, right.name) || compareText(left.sha256, right.sha256) || a - b;
  };
  for (const kind of ['filename', 'serial', 'pdf-sha256'] as const) {
    for (const [key, witnesses] of [...keys[kind]].sort(([a], [b]) => compareText(a, b))) {
      const batchIndices = [...new Set(witnesses.map(({ batchIndex }) => batchIndex))];
      if (new Set(batchIndices.map((index) => byIndex.get(index)!.sha256)).size < 2) continue;
      const batches = batchIndices.sort(order).map((index) => ({ index, name: byIndex.get(index)!.name }));
      witnesses.sort((a, b) => order(a.batchIndex, b.batchIndex) || a.position - b.position);
      issues.push({ code: 'CROSS_BATCH_RECORD_COLLISION', severity, batches, kind, key, witnesses });
    }
  }
  return issues;
}

/**
 * Indexes the supplied receipts and compares their claims. Individual PDFs and
 * independent evidence of issuer authenticity are outside this operation.
 */
export async function consolidateCustodyLedgers(sources: readonly LedgerSource[], options: LedgerOptions = {}): Promise<LedgerResult> {
  const policy = { requireSingleTemplate: Boolean(options.requireSingleTemplate), strictCollisions: Boolean(options.strictCollisions) };
  const issues: LedgerIssue[] = [];
  const batches: LedgerBatch[] = [];
  const rows: LedgerRow[] = [];
  const finish = (): LedgerResult => ({
    status: issues.some(({ severity }) => severity === 'blocking') ? 'blocked' : 'ready',
    batches, rows, recordCount: rows.length, issues, policy,
  });
  const blocking = 'blocking' as const;
  if (sources.length < 2 || sources.length > MAX_LEDGER_MANIFESTS) {
    issues.push({ code: 'INVALID_BATCH_COUNT', severity: blocking, batches: [] });
    return finish();
  }
  if (sources.reduce((total, source) => total + source.bytes.byteLength, 0) > MAX_LEDGER_TOTAL_BYTES) {
    issues.push({ code: 'INVALID_MANIFEST', reason: 'total-bytes-limit', severity: blocking, batches: [] });
    return finish();
  }

  const byDigest = new Map<string, LedgerBatchReference[]>();
  const pdfSizes = new Map<string, { size: number; source: LedgerBatchReference }>();
  const byIndex = new Map<number, LedgerBatch>();
  for (const [offset, source] of sources.entries()) {
    const { name, bytes } = source;
    const batchRef = { name, index: offset + 1 };
    const invalid = (reason: Extract<LedgerIssue, { code: 'INVALID_MANIFEST' }>['reason']) => {
      issues.push({ code: 'INVALID_MANIFEST', reason, severity: blocking, batches: [batchRef] });
    };
    if (!name.trim() || name.length > 1024 || /\p{Cs}/u.test(name)) {
      invalid('invalid-name');
      continue;
    }
    if (!bytes.byteLength || bytes.byteLength > MAX_LEDGER_MANIFEST_BYTES) {
      invalid('size-limit');
      continue;
    }
    const digest = await sha256(bytes);
    const same = byDigest.get(digest);
    if (same) same.push(batchRef);
    else byDigest.set(digest, [batchRef]);
    let json: string;
    try {
      json = decoder.decode(bytes);
    } catch {
      invalid('invalid-utf8');
      continue;
    }
    let receipt: Receipt;
    try {
      receipt = await parseCustodyManifest(json);
    } catch {
      invalid('invalid-schema');
      continue;
    }
    const { version, exportScope, entries, flattenedEntries, selectedRowNumbers, hasCombinedOutput } = receipt.recordMembership;
    const recordCount = (entries ?? flattenedEntries)?.length ?? (hasCombinedOutput ? selectedRowNumbers?.length : undefined);
    if (!recordCount) {
      issues.push({ code: 'UNKNOWN_RECORD_MEMBERSHIP', severity: blocking, batches: [batchRef] });
      continue;
    }
    if (rows.length + recordCount > MAX_LEDGER_RECORDS) {
      issues.push({ code: 'RECORD_LIMIT', severity: blocking, batches: [batchRef] });
      continue;
    }

    const conflicts = new Map<number, LedgerBatchReference>();
    for (const { sha256: outputHash, bytes: size } of receipt.outputs) {
      if (size === undefined) continue;
      const known = pdfSizes.get(outputHash);
      if (!known) pdfSizes.set(outputHash, { size, source: batchRef });
      else if (known.size !== size) conflicts.set(known.source.index, known.source);
    }
    if (conflicts.size) issues.push({
      code: 'INVALID_MANIFEST', reason: 'inconsistent-pdf-length', severity: blocking,
      batches: [...conflicts.values(), batchRef].sort(batchOrder),
    });

    const batch = { ...batchRef, version, sha256: digest, bytes: bytes.byteLength, exportScope,
      templateSha256: receipt.sources.templateSha256, rosterSha256: receipt.sources.rosterSha256,
      recordCount, redactedReview: receipt.redactedReview === true };
    byIndex.set(batch.index, batch);
    batches.push(batch);
    for (const row of recordRows(receipt, batch)) rows.push(row);
  }
  for (const [key, refs] of [...byDigest].sort(([a], [b]) => compareText(a, b))) {
    if (refs.length > 1) issues.push({ code: 'DUPLICATE_BATCH_DIGEST', severity: blocking, key, batches: refs.sort(batchOrder) });
  }
  const orderedRefs = [...batches].sort(batchOrder).map(({ index, name }) => ({ index, name }));
  if (new Set(batches.map(({ templateSha256 }) => templateSha256)).size > 1) issues.push({
    code: 'TEMPLATE_HASH_DRIFT', severity: policy.requireSingleTemplate ? blocking : 'advisory', batches: orderedRefs,
  });
  if (new Set(batches.map(({ redactedReview }) => redactedReview)).size > 1) issues.push({
    code: 'REDACTED_BATCH_MIXED', severity: 'advisory', batches: orderedRefs,
  });
  issues.push(...crossBatchCollisions(rows, byIndex, policy.strictCollisions));
  return finish();
}
