import { readFile } from 'node:fs/promises';
import { unzipSync, zipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { parseCliArgs } from '../../src/core/cli/arguments';
import { dispatchCli } from '../../src/core/cli/dispatch';
import { authorFlatPdf } from '../../src/core/designer/author';
import { key } from '../../src/core/pdf/template';
import { readRoster } from '../../src/core/roster';
import { convertTafqeet, formatTafqeetAmount, spellTafqeetAmount } from '../../src/core/tafqeet/engine';
import { tafqeetSourceRow } from '../../src/core/tafqeet/fields';
import { generateMenaStarterTemplate, MENA_STARTER_IDS } from '../../src/core/templates/mena-starters';
import { createBatchProcessor } from '../../src/core/worker/batch';
import type { BatchPreflightResult, BatchZipResult } from '../../src/core/worker/protocol';
import { lookupWorkbook } from './m30-lookup-proof';

const fonts = {
  arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'),
  latin: await readFile('public/fonts/NotoSans-Regular.ttf'),
};
const encode = (value: string) => new TextEncoder().encode(value);
const noop = () => {};

describe('A5 exact Arabic amount-in-words', () => {
  it.each([
    ['0', 'SAR', 'صفر ريال سعودي'],
    ['1', 'SAR', 'ريال سعودي'],
    ['2', 'SAR', 'ريالان سعوديان'],
    ['3', 'SAR', 'ثلاثة ريالات سعودية'],
    ['10', 'SAR', 'عشرة ريالات سعودية'],
    ['11', 'USD', 'أحد عشر دولارًا أمريكيًا'],
    ['12', 'USD', 'اثنا عشر دولارًا أمريكيًا'],
    ['18', 'USD', 'ثمانية عشر دولارًا أمريكيًا'],
    ['21', 'AED', 'واحد وعشرون درهمًا إماراتيًا'],
    ['22', 'AED', 'اثنان وعشرون درهمًا إماراتيًا'],
    ['99', 'BHD', 'تسعة وتسعون دينارًا بحرينيًا'],
    ['100', 'EGP', 'مئة جنيه مصري'],
    ['200', 'EGP', 'مئتا جنيه مصري'],
    ['1000', 'QAR', 'ألف ريال قطري'],
    ['2000', 'QAR', 'ألفا ريال قطري'],
    ['2003', 'QAR', 'ألفان وثلاثة ريالات قطرية'],
    ['102000', 'QAR', 'مئة ألف وألفا ريال قطري'],
    ['200000', 'QAR', 'مئتا ألف ريال قطري'],
    ['1000000', 'QAR', 'مليون ريال قطري'],
    ['2000000000', 'QAR', 'مليارا ريال قطري'],
    ['1000002000', 'EGP', 'مليار وألفا جنيه مصري'],
    ['299.50', 'SAR', 'مئتان وتسعة وتسعون ريالًا سعوديًا وخمسون هللةً'],
    ['0.02', 'SAR', 'هللتان'],
    ['0.08', 'SAR', 'ثماني هللات'],
    ['0.10', 'SAR', 'عشر هللات'],
    ['0.11', 'SAR', 'إحدى عشرة هللةً'],
    ['0.12', 'SAR', 'اثنتا عشرة هللةً'],
    ['0.13', 'SAR', 'ثلاث عشرة هللةً'],
    ['0.18', 'SAR', 'ثماني عشرة هللةً'],
    ['0.21', 'SAR', 'إحدى وعشرون هللةً'],
    ['0.28', 'SAR', 'ثمانٍ وعشرون هللةً'],
    ['0.099', 'KWD', 'تسعة وتسعون فلسًا'],
    ['0.100', 'KWD', 'مئة فلس'],
    ['0.200', 'BHD', 'مئتا فلس'],
    ['0.002', 'OMR', 'بيستان'],
    ['0.125', 'OMR', 'مئة وخمس وعشرون بيسةً'],
    ['0.03', 'QAR', 'ثلاثة دراهم'],
    ['0.03', 'EGP', 'ثلاثة قروش'],
    ['0.03', 'USD', 'ثلاثة سنتات'],
  ])('spells %s %s in the correct form', (amount, currency, text) => {
    expect(convertTafqeet(amount, currency, { framed: false }).text).toBe(text);
    expect(convertTafqeet(amount, currency).text).toBe(`فقط ${text} لا غير`);
  });

  it('validates decimals, signs, range and formatted output exactly', () => {
    expect(convertTafqeet(' ۰۰۲٫۰١۵ ', ' kwd ')).toEqual({
      currency: 'KWD', formattedAmount: '2.015', text: 'فقط ديناران كويتيان وخمسة عشر فلسًا لا غير',
    });
    for (const amount of ['-0', '-1.00', '2e3', '2E-3', '1,234', '١٬٢٣٤', '1.2.3', '1.', '.01', '+1', '']) {
      expect(() => convertTafqeet(amount, 'SAR')).toThrow(expect.objectContaining({ code: 'tafqeet-invalid-amount' }));
    }
    expect(() => convertTafqeet('1', 'EUR')).toThrow(expect.objectContaining({ code: 'tafqeet-invalid-currency' }));
    expect(() => convertTafqeet('1.000', 'SAR')).toThrow(expect.objectContaining({ code: 'tafqeet-too-many-decimals' }));
    expect(() => convertTafqeet('1.0000', 'KWD')).toThrow(expect.objectContaining({ code: 'tafqeet-too-many-decimals' }));
    expect(() => convertTafqeet('1000000000000', 'SAR')).toThrow(expect.objectContaining({ code: 'tafqeet-out-of-range' }));
    expect(() => formatTafqeetAmount(-1n, 'SAR')).toThrow(expect.objectContaining({ code: 'tafqeet-invalid-amount' }));
    expect(() => spellTafqeetAmount({ currency: 'BHD', minorUnits: 1_000_000_000_000_000n }))
      .toThrow(expect.objectContaining({ code: 'tafqeet-out-of-range' }));
    expect(convertTafqeet('999999999999.999', 'BHD').formattedAmount).toBe('999999999999.999');
  });
});

describe('MENA local starter PDFs and batch derivation', () => {
  it.each(MENA_STARTER_IDS)('fills %s through the existing CLI and preserves exact AcroForm values', async (id) => {
    const starter = await generateMenaStarterTemplate(id, fonts);
    const { filename, pdfBytes, csvFilename, csv } = starter;
    expect([filename, csvFilename, csv.charCodeAt(0)]).toEqual([`${id}.pdf`, `${id}-synthetic-sample.csv`, 0xfeff]);
    expect(starter).toEqual(await generateMenaStarterTemplate(id, fonts));
    const source = await PDFDocument.load(pdfBytes);
    expect(source.getPage(0).getSize()).toEqual({ width: 595.28, height: 841.89 });
    const command = parseCliArgs(['--mode', 'fill', '--template', filename, '--roster', csvFilename, '--strict', '--out-dir', 'test']);
    if (command.mode !== 'fill') throw new Error('missing fill mode');
    const result = await dispatchCli({ mode: 'fill', command,
      sources: { template: pdfBytes, templateName: filename, roster: encode(csv), rosterName: csvFilename, fonts, date: '2026-11-30' } });
    expect(result.report).toMatchObject({ status: 'clean', ready: 2, flagged: 0 });
    const editableZip = result.artifacts.find(({ name }) => name === 'arabiform-editable.zip')!.data as Uint8Array;
    const readback = await Promise.all(Object.values(unzipSync(editableZip)).map((bytes) => PDFDocument.load(bytes)));
    const values = (name: string) => readback.map((doc) => doc.getForm().getTextField(name).getText());
    if (id === 'hr-certificate' || id === 'attendance-sheet' || id === 'leave-request') {
      expect(values('EmployeeID')).toEqual(['00123', '00007']);
      expect(values('Iqama Number')).toEqual(['0001234567', '0007654321']);
      const sheet = (await readRoster(encode(csv), csvFilename)).sheets[0]!;
      expect(source.getForm().getFields().map((field) => field.getName())).toEqual(sheet.headers);
      for (const field of sheet.headers) expect(values(field)).toEqual(sheet.rows.map(({ values: row }) => row[field]));
    } else if (id === 'delivery-note') {
      expect(values('DeliveryNo')).toEqual(['00123', '00007']);
      expect(values('ItemCode')).toEqual(['00007', '00109']);
      expect(values('{{HijriDate}}')).toEqual(['١ رمضان ١٤٤٥ هـ', '١ شوال ١٤٤٥ هـ']);
    } else {
      const name = id === 'purchase-order' || id === 'salary-payslip' ? '{{Tafqeet}}' : 'Tafqeet';
      const tafqeet = source.getForm().getTextField(name);
      expect(tafqeet.isMultiline()).toBe(true);
      expect(tafqeet.acroField.dict.lookup(key('Q'))?.toString()).toBe('2');
      expect(csv).not.toContain('Tafqeet');
      expect(values(name).every((text) => /^فقط .+ لا غير$/u.test(text!))).toBe(true);
    }
    if (id === 'receipt-voucher') expect(values('Tafqeet')).toEqual([
      'فقط مئتان وتسعة وتسعون ريالًا سعوديًا وخمسون هللةً لا غير', 'فقط ديناران كويتيان وخمسة عشر فلسًا لا غير',
    ]);
    if (id === 'tax-invoice') {
      expect(values('Subtotal')).toEqual(['241.24', '0.10']);
      expect(values('VatAmount')).toEqual(['36.19', '0.02']);
      expect(values('Amount')).toEqual(['277.43', '0.12']);
      expect(values('Tafqeet')).toEqual([
        'فقط مئتان وسبعة وسبعون ريالًا سعوديًا وثلاث وأربعون هللةً لا غير', 'فقط اثنتا عشرة هللةً لا غير',
      ]);
    }
    if (id === 'attendance-sheet') {
      expect(source.getForm().getFields()).toHaveLength(97);
      expect(values('Day01Status')).toEqual(['حَاضِرٌ', 'Present']);
      expect(values('Day31Status')).toEqual(['', 'Present']);
    }
    if (id === 'leave-request') {
      expect(source.getForm().getTextField('Reason').isMultiline()).toBe(true);
      expect(values('RequestedDays')).toEqual(['3', '2']);
    }
    if (id === 'eosb-settlement') {
      expect(values('EmployeeID')).toEqual(['00123', '00007']);
      expect(values('Amount')).toEqual(['4166.67', '6000.01']);
      expect(values('BoundaryNotice')[0]).toMatch(/1\/3.*2\/3 applies strictly after five years/);
    }
    if (id === 'purchase-order') expect(values('OrderNo')).toEqual(['PO-00123', 'PO-00007']);
    if (id === 'salary-payslip') {
      expect(values('EmployeeID')).toEqual(['00123', '00007']);
      expect(values('Amount')).toEqual(['7400.00', '900.000']);
      expect(values('{{HijriDate}}')).toEqual(['١ رمضان ١٤٤٥ هـ', '١ شوال ١٤٤٥ هـ']);
    }
  }, 15_000);

  it('recomputes edited source values for a reserved-only field and blocks the bad row in both preview and ZIP', async () => {
    const doc = await PDFDocument.create({ updateMetadata: false });
    doc.addPage();
    const template = await authorFlatPdf(await doc.save(), [{ name: '{{Tafqeet}}', kind: 'text', pageIndex: 0, rectPdf: [45, 50, 400, 50] }]);
    const roster = encode('Amount,Currency\n2,SAR\n1e3,SAR\n-1,USD\n9.000,SAR\n1000000000000,AED\n7,EUR\n');
    const { sheets: [sheet] } = await readRoster(roster, 'sample.csv');
    const rows = sheet!.rows.map(({ values }) => values);
    const once = async (Amount: string) => {
      const processBatch = createBatchProcessor();
      const checked = await processBatch({ phase: 'preflight', input: { template, roster, options: { fonts },
        rows: rows.map(() => ({})), tafqeetRows: rows.map((row, index) => tafqeetSourceRow(index ? row : { ...row, Amount })) } }, noop) as BatchPreflightResult;
      expect(checked.rows.map(({ status, diagnostics }) => [status, diagnostics[0]?.code])).toEqual([
        ['pass', undefined], ['flagged', 'tafqeet-invalid-amount'], ['flagged', 'tafqeet-invalid-amount'],
        ['flagged', 'tafqeet-too-many-decimals'], ['flagged', 'tafqeet-out-of-range'], ['flagged', 'tafqeet-invalid-currency'],
      ]);
      expect(await processBatch({ phase: 'preview', rowIndex: 1 }, noop)).toBeUndefined();
      const preview = await processBatch({ phase: 'preview', rowIndex: 0 }, noop) as Uint8Array;
      const zip = await processBatch({ phase: 'zip', filenames: rows.map((_, index) => `row-${index}.pdf`) }, noop) as BatchZipResult;
      expect(Object.keys(unzipSync(zip.bytes))).toEqual(['row-0.pdf']);
      const extract = async (bytes: Uint8Array) => (await PDFDocument.load(bytes)).getForm().getTextField('{{Tafqeet}}').getText();
      expect(await extract(unzipSync(zip.bytes)['row-0.pdf']!)).toBe(await extract(preview));
      return extract(preview);
    };
    expect(await once('2')).toBe('فقط ريالان سعوديان لا غير');
    expect(await once('3.07')).toBe('فقط ثلاثة ريالات سعودية وسبع هللات لا غير');
  });

  it('keeps intentionally supplied wording on ordinary templates and recomputes every tax output', async () => {
    const cases = [
      ['receipt-voucher', 'VoucherNo,Amount,Currency,Tafqeet\nRC-1,2,SAR,Original wording\n', 'Original wording'],
      ['tax-invoice', 'InvoiceNo,Subtotal,Currency,Amount,VatAmount,Tafqeet\nINV-1,0.10,SAR,7.01,5.00,Stale wording\n', 'فقط اثنتا عشرة هللةً لا غير'],
    ] as const;
    for (const [id, csv, expected] of cases) {
      const { pdfBytes } = await generateMenaStarterTemplate(id, fonts);
      const command = parseCliArgs(['--mode', 'fill', '--template', 'input.pdf', '--roster', 'input.csv', '--out-dir', 'test', '--strict']);
      if (command.mode !== 'fill') throw new Error('missing fill mode');
      const result = await dispatchCli({ mode: 'fill', command, sources: {
        template: pdfBytes, templateName: 'input.pdf', roster: encode(csv), rosterName: 'input.csv', date: '2026-11-30', fonts,
      } });
      expect(result.exitCode).toBe(0);
      const pdf = await PDFDocument.load(Object.values(unzipSync(result.artifacts[0]!.data as Uint8Array))[0]!);
      expect(pdf.getForm().getTextField('Tafqeet').getText()).toEqual(expected);
      if (id === 'tax-invoice') expect(pdf.getForm().getTextField('VatAmount').getText()).toBe('0.02');
    }
  });

  it('keeps an explicit blank mapping and a conditional clear on the reserved generic field', async () => {
    const { pdfBytes, csv: sampleCsv } = await generateMenaStarterTemplate('receipt-voucher', fonts);
    const roster = encode(sampleCsv);
    const work = createBatchProcessor();
    const check = await work({ phase: 'preflight', input: {
      template: pdfBytes, roster, rows: [{ Tafqeet: '' }, { Tafqeet: 'Existing value' }],
      tafqeetRows: [{ Amount: '2', Currency: 'SAR' }, { Amount: '3', Currency: 'SAR' }],
      options: { fonts }, conditional: { columns: ['Hide'], rows: [{ Hide: 'no' }, { Hide: 'yes' }], rules: [
        { field: 'Tafqeet', column: 'Hide', operator: 'equals', operand: 'yes', action: { type: 'clear-field' } },
      ] },
    } }, noop) as BatchPreflightResult;
    expect(check.rows.map(({ status, ruleApplied }) => [status, ruleApplied])).toEqual([
      ['pass', []], ['pass', [{ field: 'Tafqeet', ruleIndex: 1 }]],
    ]);
    for (let rowIndex = 0; rowIndex < 2; rowIndex++) {
      const bytes = await work({ phase: 'preview', rowIndex }, noop) as Uint8Array;
      expect((await PDFDocument.load(bytes)).getForm().getTextField('Tafqeet').getText()).toBe('');
    }
  });

  it('covers the derived words when a differently named field masks the physical amount column', async () => {
    const doc = await PDFDocument.create({ updateMetadata: false });
    doc.addPage();
    const template = await authorFlatPdf(await doc.save(), [
      { name: 'SensitiveValue', kind: 'text', pageIndex: 0, rectPdf: [45, 50, 400, 48] },
      { name: 'Tafqeet', kind: 'text', pageIndex: 0, rectPdf: [45, 110, 400, 48] },
    ]);
    const command = parseCliArgs(['--mode', 'fill', '--template', 'input.pdf', '--roster', 'input.csv',
      '--preset', 'preset.json', '--redact-field', 'SensitiveValue=full-mask', '--out-dir', 'test', '--strict']);
    if (command.mode !== 'fill') throw new Error('missing fill mode');
    const presetJson = JSON.stringify({ version: 1, mapping: { SensitiveValue: 'Amount' }, minFontSize: 8,
      filenamePattern: 'row.pdf', font: 'auto' });
    const result = await dispatchCli({ mode: 'fill', command, sources: {
      template, templateName: 'input.pdf', roster: encode('Amount,Currency\n13.02,SAR\n'), rosterName: 'input.csv',
      date: '2026-11-30', fonts, presetJson,
    } });
    expect(result.report).toMatchObject({ status: 'clean', ready: 1 });
    const form = (await PDFDocument.load(Object.values(unzipSync(result.artifacts[0]!.data as Uint8Array))[0]!)).getForm();
    expect(form.getTextField('SensitiveValue').getText()).toMatch(/^\*+$/);
    expect(form.getTextField('Tafqeet').getText()).toMatch(/^\*+$/);
  });

  it('preserves literal Iqama and employee identifiers in Excel and flags identifiers already stored as numbers', async () => {
    const workbook = lookupWorkbook('Roster', [
      { number: 1, values: ['EmployeeID', 'Iqama Number'] },
      { number: 2, values: ['00123', '0001234567'] },
      { number: 3, values: ['TO_NUM_ID', 'TO_NUM_IQAMA'] },
    ]);
    const files = unzipSync(workbook);
    const sheetPath = 'xl/worksheets/sheet2.xml';
    files[sheetPath] = encode(new TextDecoder().decode(files[sheetPath]!).replace(
      /<c r="([AB])3" t="inlineStr"><is><t xml:space="preserve">TO_NUM_(?:ID|IQAMA)<\/t><\/is><\/c>/g,
      (_, column: string) => `<c r="${column}3"><v>${column === 'A' ? '123' : '1234567'}</v></c>`,
    ));
    const { sheets: [sheet] } = await readRoster(zipSync(files), 'sample.xlsx');
    expect(sheet?.rows[0]?.values).toEqual({ EmployeeID: '00123', 'Iqama Number': '0001234567' });
    expect(sheet?.rows[1]?.warnings.map(({ column, code }) => [column, code])).toEqual([
      ['EmployeeID', 'excel-numeric-identifier-warning'], ['Iqama Number', 'excel-numeric-identifier-warning'],
    ]);
  });
});
