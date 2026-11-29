import { sha256 } from '../audit/custody';
import { writeTextSpreadsheets } from '../extractor/spreadsheets';
import { LEDGER_FILENAMES, LEDGER_NOTICE, type LedgerResult } from './consolidator';

type Registers = { csv: Uint8Array; xlsx: Uint8Array };
export type LedgerFiles = Registers & { pdf: Uint8Array };
export type LedgerArtifacts = LedgerFiles & { audit: Uint8Array };

export function buildLedgerRegisters(result: LedgerResult): Registers {
  if (result.status !== 'ready') throw new Error('ledger-export-blocked');
  const batches = new Map(result.batches.map((batch) => [batch.index, batch]));
  const headers = [
    'Batch index', 'Batch name', 'Manifest SHA-256', 'Template SHA-256', 'Redacted review', 'Receipt position',
    'Source row number', 'Record reference', 'Filename', 'Archive path', 'Serial', 'Receipt PDF SHA-256',
    'Editable PDF SHA-256', 'Flattened PDF SHA-256',
  ];
  const rows = result.rows.map(({ batchIndex, batchName, position, sourceRowNumber, referenceKind, filename, archivePath, serial, pdfs }) => {
    const batch = batches.get(batchIndex)!;
    return [
      String(batchIndex), batchName, batch.sha256, batch.templateSha256, batch.redactedReview ? 'yes' : 'no', String(position),
      sourceRowNumber === undefined ? '' : String(sourceRowNumber), referenceKind, filename ?? '', archivePath ?? '', serial ?? '',
      pdfs.receipt?.sha256 ?? '', pdfs.editable?.sha256 ?? '', pdfs.flattened?.sha256 ?? '',
    ];
  });
  return writeTextSpreadsheets([headers, ...rows], 'Master register');
}

export async function buildLedgerAudit(result: LedgerResult, files: LedgerFiles): Promise<Uint8Array> {
  if (result.status !== 'ready') throw new Error('ledger-export-blocked');
  const describe = async (kind: keyof LedgerFiles) => ({
    filename: LEDGER_FILENAMES[kind], sha256: await sha256(files[kind]), bytes: files[kind].byteLength,
  });
  const [pdf, csv, xlsx] = await Promise.all([describe('pdf'), describe('csv'), describe('xlsx')]);
  return new TextEncoder().encode(JSON.stringify({
    version: 1, kind: 'arabiform-master-custody-audit', unsigned: true, notice: LEDGER_NOTICE,
    recordCollisionScope: 'individual-record-outputs',
    policy: result.policy, recordCount: result.recordCount, batches: result.batches, rows: result.rows, issues: result.issues,
    artifacts: { pdf, csv, xlsx },
  }, null, 2) + '\n');
}
