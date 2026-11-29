import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import Papa from 'papaparse';
import { expect, it } from 'vitest';
import { createCustodyManifest, type CustodyEntry } from '../../src/core/audit/custody';
import { consolidateCustodyLedgers, MAX_LEDGER_MANIFEST_BYTES } from '../../src/core/custody/consolidator';
import { buildLedgerRegisters } from '../../src/core/custody/ledger-registers';
import { parseCustodyManifest } from '../../src/core/custody/verify';

const encode = (text: string) => new TextEncoder().encode(text);
const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const sources = { templateSha256: digest('template'), rosterSha256: digest('roster') };
const file = (filename: string): CustodyEntry => ({ filename, sha256: digest(filename), bytes: 1024 });
const wrap = (name: string, json: string) => ({ name, bytes: encode(json) });
const legacy = wrap('legacy.json', createCustodyManifest(sources, { entries: [file('00123.pdf')] }));
const selected = { exportScope: 'selected-subset', selectedRowNumbers: [3, 19] } as const;

it('keeps real v1 receipt positions separate from selected source rows and supports merged group membership and attachments', async () => {
  const groups = wrap('groups.json', createCustodyManifest(sources, {
    groupByColumn: 'Department',
    groups: [{ ...file('Math-merged.pdf'), folder: 'Math', groupValue: 'Math', zipPath: 'Math-merged.pdf', rowNumbers: [3, 19] }],
  }, { ...selected, selectedRowNumbers: [...selected.selectedRowNumbers] }));
  const attachments = wrap('attachments.json', createCustodyManifest(sources, {
    flattenedEntries: [{ ...file('00007.pdf'), zipPath: 'Humanities/00007.pdf' }], attachmentVariant: 'flattened', groupByColumn: 'Department',
  }, { ...selected, selectedRowNumbers: [28] }));
  const combined = wrap('merged.json', createCustodyManifest(sources, {
    mergedPdfSha256: digest('merged'),
  }, { ...selected, selectedRowNumbers: [30] }));
  const result = await consolidateCustodyLedgers([legacy, groups, attachments, combined]);
  expect(result.status).toBe('ready');
  expect(result.recordCount).toBe(5);
  expect(result.rows).toMatchObject([
    { position: 1, referenceKind: 'receipt-position', filename: '00123.pdf', serial: '00123',
      pdfs: { receipt: { sha256: file('00123.pdf').sha256, bytes: 1024 } } },
    { position: 1, referenceKind: 'source-row', sourceRowNumber: 3, pdfs: {} },
    { position: 2, referenceKind: 'source-row', sourceRowNumber: 19, pdfs: {} },
    { position: 1, referenceKind: 'source-row', sourceRowNumber: 28, filename: '00007.pdf', archivePath: 'Humanities/00007.pdf',
      pdfs: { flattened: { sha256: file('00007.pdf').sha256 } } },
    { position: 1, referenceKind: 'source-row', sourceRowNumber: 30, pdfs: {} },
  ]);
  expect(result.rows[0]).not.toHaveProperty('sourceRowNumber');
  expect(result.rows[1]).not.toHaveProperty('filename');
  expect(result.rows[1]!.pdfs).toEqual({});
});

it('holds receipts with unknown membership, duplicate bytes, invalid UTF-8, and inconsistent size claims', async () => {
  for (const outputs of [{}, { entries: [] }, { mergedPdfSha256: digest('merged') }]) {
    const json = createCustodyManifest(sources, outputs);
    await expect(parseCustodyManifest(json)).resolves.toBeTruthy();
    const result = await consolidateCustodyLedgers([legacy, wrap('unknown.json', json)]);
    expect(result).toMatchObject({ status: 'blocked', issues: [{ code: 'UNKNOWN_RECORD_MEMBERSHIP' }] });
    expect(() => buildLedgerRegisters(result)).toThrow('ledger-export-blocked');
  }
  const duplicate = await consolidateCustodyLedgers([legacy, { ...legacy, name: 'renamed.json' }]);
  expect(duplicate).toMatchObject({ status: 'blocked', issues: [{ code: 'DUPLICATE_BATCH_DIGEST' }] });
  const json = createCustodyManifest(sources, { entries: [file('00123.pdf')] });
  const bom = wrap('same-schema-different-bytes.json', '\uFEFF' + json);
  expect((await consolidateCustodyLedgers([legacy, bom])).status).toBe('ready');
  expect((await consolidateCustodyLedgers([legacy, { name: 'invalid.json', bytes: Uint8Array.of(0xff) }])).issues)
    .toMatchObject([{ code: 'INVALID_MANIFEST', reason: 'invalid-utf8' }]);
  expect((await consolidateCustodyLedgers([legacy, { name: 'oversize.json', bytes: new Uint8Array(MAX_LEDGER_MANIFEST_BYTES + 1) }])).issues)
    .toMatchObject([{ code: 'INVALID_MANIFEST', reason: 'size-limit' }]);
  const altered = wrap('different-size.json', createCustodyManifest(sources, { entries: [{ ...file('00123.pdf'), bytes: 7 }] }));
  expect(await consolidateCustodyLedgers([legacy, altered])).toMatchObject({
    status: 'blocked', issues: [{ code: 'INVALID_MANIFEST', reason: 'inconsistent-pdf-length',
      batches: [{ name: 'different-size.json', index: 2 }, { name: 'legacy.json', index: 1 }] }, {}, {}, {
      code: 'CROSS_BATCH_RECORD_COLLISION', kind: 'pdf-sha256', witnesses: [{ batchIndex: 2, position: 1 }, { batchIndex: 1, position: 1 }],
    }],
  });
});

it('keeps exact filename and zero-prefixed serial text while escaping formula-like CSV values', async () => {
  const formula = wrap('=Ledger.json', createCustodyManifest(sources, { entries: [file('+safe.pdf'), file('٠٠١٢٣.pdf')] }));
  const result = await consolidateCustodyLedgers([formula, legacy]);
  expect(result).toMatchObject({ status: 'ready', issues: [{ code: 'CROSS_BATCH_RECORD_COLLISION', kind: 'serial', key: '00123' }] });
  const { csv, xlsx } = buildLedgerRegisters(result);
  expect([...csv.subarray(0, 3)]).toEqual([239, 187, 191]);
  const csvRows = Papa.parse<Record<string, string>>(decode(csv), { header: true, skipEmptyLines: true }).data;
  expect(csvRows.map((row) => [row['Batch name'], row.Filename, row.Serial])).toEqual([
    ["'=Ledger.json", "'+safe.pdf", ''], ["'=Ledger.json", '٠٠١٢٣.pdf', '٠٠١٢٣'], ['legacy.json', '00123.pdf', '00123'],
  ]);
  const cells = decode(unzipSync(xlsx)['xl/worksheets/sheet1.xml']!);
  expect(cells).toContain('<c r="K4" t="inlineStr"><is><t xml:space="preserve">00123</t></is></c>');
  expect(cells).toContain('>=Ledger.json</t>');
  expect(cells).toContain('>+safe.pdf</t>');
  expect(cells).not.toMatch(/<f[\s>]/);
});
