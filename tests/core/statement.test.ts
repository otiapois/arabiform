import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { PDFDocument, PDFName } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { parseCliArgs } from '../../src/core/cli/arguments';
import { dispatchCli } from '../../src/core/cli/dispatch';
import { createStatementPack } from '../../src/core/statement/engine';
import { lookupWorkbook } from './m30-lookup-proof';
import { chromaticOperator, pageOperators } from './m29-proof';

const fonts = {
  arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'),
  latin: await readFile('public/fonts/NotoSans-Regular.ttf'),
};
const demoName = 'synthetic-bilingual-statements.csv';
const headers = ['Document ID', 'RecipientName', 'Currency', 'IssueDate', 'Description', 'Qty', 'Unit Price', 'VAT %', 'Item Code'];
const values = ['00123', 'لَيْلَى Salem', 'SAR', '2026-09-01', 'Notebook دَفْتَر', '1.5', '12.35', '7.5', '00007'];
const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
const csv = (...rows: string[][]) => strToU8([headers, ...rows].map((row) => row.join(',')).join('\r\n') + '\r\n');
const input = { rosterName: demoName, fonts };

describe('M33 itemized statement pack', () => {
  it('renders the actual demo deterministically with its three exact totals, matching custody hashes, safe names and four pages', async () => {
    const roster = await readFile('fixtures/m33/' + demoName);
    const first = await createStatementPack({ ...input, roster, monochromePrint: true });
    const second = await createStatementPack({ ...input, roster, monochromePrint: true });
    if (first.status !== 'ready' || second.status !== 'ready') throw new Error(JSON.stringify([first, second]));
    expect(first.documents.map((document) => [document.documentId, document.filename, document.itemCount, document.pageCount,
      document.subtotalCents, document.vatTotalCents, document.grandTotalCents])).toEqual([
      ['00123', '00123.pdf', 24, 2, '44472', '3336', '47808'],
      ['00007', '00007.pdf', 2, 1, '12500', '0', '12500'],
      ['00042', '00042.pdf', 1, 1, '4250', '0', '4250'],
    ]);
    expect(first.manifest).toEqual(second.manifest);
    expect(digest(first.zipBytes)).toBe(digest(second.zipBytes));
    expect(digest(first.mergedPdfBytes)).toBe(digest(second.mergedPdfBytes));
    expect(first.manifest.sources).toEqual({ rosterName: demoName, rosterSha256: digest(roster) });
    const members = unzipSync(first.zipBytes);
    expect(Object.keys(members)).toEqual(['00123.pdf', '00007.pdf', '00042.pdf']);
    expect(first.manifest.documents.map(({ firstMergedPage, lastMergedPage }) => [firstMergedPage, lastMergedPage]))
      .toEqual([[1, 2], [3, 3], [4, 4]]);
    for (const entry of first.manifest.documents) {
      expect(digest(members[entry.filename]!)).toBe(entry.sha256);
      expect(members[entry.filename]!.length).toBe(entry.bytes);
    }
    const merged = await PDFDocument.load(first.mergedPdfBytes, { updateMetadata: false });
    expect(merged.getPageCount()).toBe(4);
    expect(merged.catalog.has(PDFName.of('AcroForm'))).toBe(false);
    expect(merged.getPageIndices().every((index) => !chromaticOperator.test(pageOperators(merged, index)))).toBe(true);
    expect(first.manifest.mergedPdf.sha256).toBe(digest(first.mergedPdfBytes));
  }, 180_000);

  it('uses exact physical CSV rows, exact metadata and fail-closed CLI dispatch', async () => {
    const roster = strToU8(headers.join(',') + '\r\n\r\n'
      + '00123,First,SAR,T,"Line over\r\ntwo rows",1,0.01,50,00007\r\n'
      + '00007,Second,USD,T,Other line,2,1,0,00008\r\n'
      + '00123,First,USD,T,Conflict,3,1,0,00009\r\n');
    const result = await dispatchCli({ mode: 'statement-pack', input: { ...input, roster } });
    expect(result).toMatchObject({ exitCode: 2, diagnostic: true, artifacts: [], report: { status: 'blocked', issues: [
      { code: 'metadata-conflict', column: 'Currency', documentId: '00123', relatedSourceRowNumber: 3, sourceRowNumber: 6 },
    ] } });
    const valid = csv(values);
    const badHeader = strToU8(strFromU8(valid).replace('Document ID', ' Document ID'));
    expect(await createStatementPack({ ...input, roster: badHeader })).toMatchObject({ status: 'blocked',
      issues: [{ code: 'missing-column', column: 'Document ID' }] });
    expect(parseCliArgs(['--mode', 'statement-pack', '--roster', 'group.xlsx', '--sheet', 'Main Sheet',
      '--group-key', 'InvoiceNo', '--currency-col', 'Denomination', '--monochrome-print', '--out-dir', 'proof']))
      .toMatchObject({ mode: 'statement-pack', groupKey: 'InvoiceNo', currencyColumn: 'Denomination', sheet: 'Main Sheet', monochromePrint: true });
    expect(() => parseCliArgs(['--mode', 'fill', '--group-key', 'InvoiceNo'])).toThrow(/unavailable/);
    expect(() => parseCliArgs(['--mode', 'fill', '--out-dir', 'proof'])).toThrow('Missing --template.');
  });

  it('holds negative, fractional-cent, localized, unsupported, overlong or unrenderable input and a 41st item', async () => {
    const mutations = [
      [5, '-1', 'invalid-qty'], [5, '2e4', 'invalid-qty'], [6, '0.001', 'invalid-unit-price'],
      [7, '15%', 'invalid-vat'], [7, '١٥', 'invalid-vat'], [2, 'KWD', 'unsupported-currency'],
      [4, 'missing 🙂 glyph', 'unsupported-glyph'], [4, 'A'.repeat(300), 'text-overflow'],
      [4, 'A\u202EB', 'unsupported-bidi'], [6, '99999999999999999999', 'text-overflow'],
    ] as const;
    for (const [column, value, code] of mutations) {
      const row = [...values];
      row[column] = value;
      expect(await createStatementPack({ ...input, roster: csv(row) })).toMatchObject({ status: 'blocked',
        issues: [{ code, column: headers[column], sourceRowNumber: 2 }] });
    }
    expect(await createStatementPack({ ...input, roster: csv(...Array.from({ length: 41 }, () => values)) })).toMatchObject({
      status: 'blocked', issues: [{ code: 'too-many-items', sourceRowNumber: 42 }],
    });
    const rows = [values, ['CON', ...values.slice(1)], ['a/b', ...values.slice(1)], ['ab', ...values.slice(1)],
      ['123', ...values.slice(1)]];
    const result = await createStatementPack({ ...input, roster: csv(...rows) });
    expect(result).toMatchObject({ status: 'ready', documents: [
      { documentId: '00123', filename: '00123.pdf' }, { documentId: 'CON', filename: '_CON.pdf' },
      { documentId: 'a/b', filename: 'ab.pdf' }, { documentId: 'ab', filename: 'ab-2.pdf' }, { documentId: '123', filename: '123.pdf' },
    ] });
  }, 180_000);

  it('uses selected visible XLSX, preserves explicit text and zero formatting, and holds unsafe mapped cells at worksheet row 17', async () => {
    const groupKey = 'InvoiceNo';
    const currencyColumn = 'Denomination';
    const seed = lookupWorkbook('Line Items', [
      { number: 4, values: [groupKey, ...headers.slice(1, 2), currencyColumn, ...headers.slice(3)] },
      { number: 17, values },
    ]);
    const files = unzipSync(seed);
    const target = 'xl/worksheets/sheet2.xml';
    const original = strFromU8(files[target]!);
    const workbook = 'xl/workbook.xml';
    const withSheets = strFromU8(files[workbook]!).replace(' state="hidden"', '');
    const make = (changes?: (xml: string) => string) => zipSync({ ...files, [workbook]: strToU8(withSheets),
      [target]: strToU8(changes ? changes(original) : original), 'xl/styles.xml': strToU8(
        '<styleSheet><numFmts><numFmt numFmtId="164" formatCode="00000"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="164"/><xf numFmtId="10"/><xf numFmtId="2"/></cellXfs></styleSheet>') });
    const xlsxInput = { ...input, rosterName: 'group.xlsx', groupKey, currencyColumn };
    const selected = { ...xlsxInput, sheetName: 'Line Items' };
    expect(await createStatementPack({ ...xlsxInput, roster: make() })).toMatchObject({ status: 'blocked', issues: [{ code: 'sheet-required' }] });
    expect(await createStatementPack({ ...xlsxInput, roster: seed, sheetName: 'Hidden' })).toMatchObject({ status: 'blocked', issues: [{ code: 'unknown-sheet' }] });
    const literal = make();
    expect(await createStatementPack({ ...selected, roster: literal })).toMatchObject({ status: 'ready', manifest: {
      sources: { rosterSha256: digest(literal), sheetName: 'Line Items' },
      documents: [{ documentId: '00123', sourceRowNumbers: [17] }],
    } });
    const cell = (xml: string, ref: string, content: string) => xml.replace(new RegExp(`<c r="${ref}17"[^>]*>.*?</c>`), content);
    const safe = make((xml) => cell(cell(cell(xml, 'A', '<c r="A17" s="1"><v>123</v></c>'), 'I',
      '<c r="I17" s="1"><v>7</v></c>'), 'G', '<c r="G17" s="3"><v>12.35</v></c>'));
    expect(await createStatementPack({ ...selected, roster: safe })).toMatchObject({ status: 'ready',
      documents: [{ documentId: '00123', grandTotalCents: '1992' }] });
    for (const [ref, content, column] of [
      ['A', '<c r="A17"><v>123</v></c>', groupKey],
      ['A', '<c r="A17" s="1"><v>9223372036854776</v></c>', groupKey],
      ['F', '<c r="F17"><f>1+1</f><v>2</v></c>', 'Qty'],
      ['G', '<c r="G17"><f>1+2</f></c>', 'Unit Price'],
      ['H', '<c r="H17" s="2"><v>0.15</v></c>', 'VAT %'],
      ['H', '<c r="H17" s="3"><v>0.155</v></c>', 'VAT %'],
      ['I', '<c r="I17"><v>7</v></c>', 'Item Code'],
      ['F', '<c r="F17" t="b"><v>1</v></c>', 'Qty'],
    ] as const) {
      expect(await createStatementPack({ ...selected, roster: make((xml) => cell(xml, ref, content)) })).toMatchObject({
        status: 'blocked', issues: [{ code: 'spreadsheet-value', column, sourceRowNumber: 17 }],
      });
    }
  }, 180_000);
});
