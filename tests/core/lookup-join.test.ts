import { createHash } from 'node:crypto';
import { strToU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import { createCustodyManifest, hashCustodySources } from '../../src/core/audit/custody';
import { createCustodyQrRecords } from '../../src/core/custody/records';
import { parseCustodyManifest, verifyCustodyQr } from '../../src/core/custody/verify';
import { parseCliArgs } from '../../src/core/cli/arguments';
import { createAudit } from '../../src/core/pdf';
import { inspectRosterWorkbook, readRoster } from '../../src/core/roster';
import { joinLookup, lookupJoinAudit } from '../../src/core/roster/lookup-join';
import { lookupCsv, lookupWorkbook } from './m30-lookup-proof';

const keys = { primaryKeyColumn: 'Code', lookupKeyColumn: 'Key' };
const csv = async (text: string) => (await readRoster(strToU8(text), 'roster.csv', { preserveExplicitEmptyRows: true })).sheets[0]!;

describe('relational roster lookup', () => {
  it('joins exact script, spaces, leading zeros, repeated primary keys and literal prototype keys without overwriting input', async () => {
    const primary = await csv('Code,Lookup.Department,Lookup2.Department,__proto__\r\n007,p,q,value\r\n7,r,s,none\r\n__proto__,t,u,z\r\n007,v,w,x\r\nأ,a,b,c\r\nأ,a,b,c\r\n 007 ,a,b,c');
    const lookup = await csv('Key,Department\r\n7,Two\r\n007,One\r\n__proto__,Three\r\nأ,Four\r\nأ,Five\r\n 007 ,Six');
    const original = structuredClone(primary);
    const joined = joinLookup(primary, lookup, keys);
    expect(joined).toMatchObject({ status: 'ready', matchedRowsCount: 7, unmatchedKeysCount: 0, issues: [],
      joinedColumns: [{ lookupColumn: 'Department', column: 'Lookup3.Department' }] });
    if (joined.status !== 'ready') throw new Error('Expected a joined sheet');
    expect(joined.sheet.rows.map(({ values }) => values['Lookup3.Department'])).toEqual(['One', 'Two', 'Three', 'One', 'Five', 'Four', 'Six']);
    expect(joined.sheet.rows.map(({ values }) => Object.hasOwn(values, '__proto__') && values['__proto__'])).toEqual(['value', 'none', 'z', 'x', 'c', 'c', 'c']);
    expect(primary).toEqual(original);
    expect(Object.getPrototypeOf(joined.sheet.rows[0]!.values)).toBe(Object.prototype);
  });

  it('holds on global unused duplicates with exact multiline CSV and sparse XLSX source coordinates', async () => {
    const primary = await csv('Code,ID\r\n007,00123');
    const duplicateCsv = await csv('Key,Department\r\n007,Legal\r\n\r\nspare,"first\r\nsecond \"\"line\"\""\r\n\r\nspare,Other');
    const duplicateXlsx = lookupWorkbook('جدول الأقسام', [
      { number: 4, values: ['Key', 'Department'] }, { number: 8, values: ['007', 'Legal'] },
      { number: 19, values: ['spare', 'One'] }, { number: 50, values: ['spare', 'Two'] }, { number: 99, values: ['spare', 'Three'] },
    ]);
    const workbook = inspectRosterWorkbook(duplicateXlsx);
    expect(workbook.sheetNames).toEqual(['جدول الأقسام']);
    expect(() => workbook.readSheet('Hidden')).toThrow('invalid-xlsx');
    for (const [sheet, rowNumbers] of [[duplicateCsv, [4, 7]], [workbook.readSheet(), [19, 50, 99]]] as const) {
      const joined = joinLookup(primary, sheet, { ...keys, unmatchedPolicy: 'allow-blank' });
      expect(joined.status).toBe('blocked');
      expect(joined).not.toHaveProperty('sheet');
      expect(joined.issues).toEqual([{ code: 'duplicate-lookup-key', key: 'spare', rowNumbers,
        occurrences: rowNumbers.map((rowNumber) => ({ rowNumber, key: 'spare' })) }]);
    }
  });

  it('blocks blanks, reports each unmatched primary occurrence, and only trims when requested', async () => {
    const primary = await csv('Code,ID\n 007 ,00123\n,00007\n\nmissing,0\nmissing,00');
    const lookup = await csv('Key,Department\n007, Legal ');
    const blocked = joinLookup(primary, lookup, keys);
    expect(blocked.status).toBe('blocked');
    expect(blocked.unmatchedKeysCount).toBe(4);
    expect(blocked.issues.map((issue) => 'rowNumber' in issue ? [issue.rowNumber, issue.key] : null))
      .toEqual([[2, ' 007 '], [3, ''], [5, 'missing'], [6, 'missing']]);
    const allowed = joinLookup(primary, lookup, { ...keys, trimWhitespace: true, unmatchedPolicy: 'allow-blank' });
    if (allowed.status !== 'ready') throw new Error('Expected a joined sheet');
    expect(allowed.unmatchedKeysCount).toBe(3);
    expect(allowed.sheet.rows.map(({ values }) => Object.values(values))).toEqual([
      [' 007 ', '00123', ' Legal '], ['', '00007', ''], ['missing', '0', ''], ['missing', '00', ''],
    ]);
    expect(joinLookup(primary, await csv('""\nKey\n007\n""\n'), { ...keys, unmatchedPolicy: 'allow-blank' }).issues[0])
      .toEqual({ code: 'empty-lookup-key', key: '', rowNumber: 4 });
    expect(joinLookup(primary, await csv('Key\n007\n" 007 "\n'), { ...keys, trimWhitespace: true }).issues[0])
      .toEqual({ code: 'duplicate-lookup-key', key: '007', rowNumbers: [2, 3],
        occurrences: [{ key: '007', rowNumber: 2 }, { key: ' 007 ', rowNumber: 3 }] });
    const lookupJoin = lookupJoinAudit({ ...keys, unmatchedPolicy: 'allow-blank' }, allowed.unmatchedKeysCount);
    const audit = createAudit([], undefined, { lookupJoin });
    expect(JSON.parse(audit.json)).toEqual({ lookupJoin, rows: [] });
    expect(audit.csv).toContain('unmatchedKeysCount');
  });

  it('projects key and joined formula warnings with original lookup coordinates and uses only cached values', async () => {
    const primary = await csv('Code,ID\n007,00123');
    const book = lookupWorkbook('Department formulas', [
      { number: 3, values: ['Key', 'Department', 'Signatory'] },
      { number: 40, values: [{ formula: '"007"', cache: '007' }, { formula: '"Legal"', cache: 'Legal' }, { formula: '"Absent"' }] },
    ]);
    const joined = joinLookup(primary, inspectRosterWorkbook(book).readSheet(), keys);
    if (joined.status !== 'ready') throw new Error('Expected a joined sheet');
    expect(joined.sheet.rows[0]).toMatchObject({ values: { Code: '007', 'Lookup.Department': 'Legal', 'Lookup.Signatory': '' }, warnings: [
      { column: 'Code', source: { row: 40, column: 'A' }, code: 'excel-formula-warning', sourceTable: 'lookup', formulaHasCachedValue: true },
      { column: 'Lookup.Department', source: { row: 40, column: 'B' }, code: 'excel-formula-warning', sourceTable: 'lookup', formulaHasCachedValue: true },
      { column: 'Lookup.Signatory', source: { row: 40, column: 'C' }, code: 'excel-formula-warning', sourceTable: 'lookup', formulaHasCachedValue: false },
    ] });
  });

  it('uses raw source hashes and binds lookup identity to QR receipts while keeping the legacy identity', async () => {
    const primary = lookupCsv([['Code', 'ID'], ['007', '00123']]);
    const bytes = lookupWorkbook('Lookup exact', [{ number: 1, values: ['Key', 'Department'] }, { number: 7, values: ['007', 'Legal'] }]);
    const legacy = await hashCustodySources(primary, primary);
    const custody = await hashCustodySources(primary, primary, undefined, { ...keys, bytes, sheetName: 'Lookup exact', unmatchedKeysCount: 0 });
    const scope = { exportScope: 'all-ready', selectedRowNumbers: [1] } as const;
    const qrRecords = await createCustodyQrRecords(custody, [1]);
    const manifest = createCustodyManifest(custody, { qrRecords, mergedPdfSha256: '0'.repeat(64) },
      { ...scope, selectedRowNumbers: [...scope.selectedRowNumbers] });
    expect(custody.lookupTableSha256).toBe(createHash('sha256').update(bytes).digest('hex'));
    expect(legacy).not.toHaveProperty('lookupTableSha256');
    expect((await createCustodyQrRecords(legacy, [1]))[0]!.payload).not.toEqual(qrRecords[0]!.payload);
    const parsed = await parseCustodyManifest(manifest);
    expect(parsed.sources).toMatchObject(custody);
    expect(verifyCustodyQr(parsed, qrRecords[0]!.payload).status).toBe('VERIFIED_QR_RECORD');
    await expect(parseCustodyManifest(manifest.replace('Lookup exact', 'Different sheet'))).rejects.toThrow('custody-invalid-manifest');
  });

  it('requires an explicit complete CLI relationship in all three relevant modes', () => {
    for (const mode of ['preflight', 'fill', 'packet']) {
      const base = ['--mode', mode, '--template', 'blank.pdf', '--roster', 'primary.csv', '--out-dir', 'out',
        ...(mode === 'packet' ? ['--template', 'blank2.pdf'] : [])];
      expect(() => parseCliArgs([...base, '--allow-unmatched-lookup'])).toThrow('Missing --lookup-table.');
      expect(() => parseCliArgs([...base, '--lookup-table', 'lookup.csv', '--lookup-sheet', 'Sheet'])).toThrow('--lookup-sheet applies only');
      expect(() => parseCliArgs([...base, '--lookup-table', 'lookup.xlsx', '--join-primary-key', 'Code'])).toThrow('Missing --join-lookup-key.');
      const parsed = parseCliArgs([...base, '--lookup-table', 'lookup.xlsx', '--lookup-sheet', 'جدول الأقسام',
        '--join-primary-key', 'Code', '--join-lookup-key', 'Key', '--allow-unmatched-lookup']);
      const options = 'files' in parsed ? parsed.files : parsed;
      expect(options).toMatchObject({ lookup: { name: 'lookup.xlsx', sheetName: 'جدول الأقسام', ...keys, unmatchedPolicy: 'allow-blank' } });
    }
  });
});
