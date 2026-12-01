import { readFile } from 'node:fs/promises';
import fontkit from '@pdf-lib/fontkit';
import { degrees, PDFDict, PDFDocument, PDFHexString, PDFName, PDFRawStream, PDFRef, PDFString } from 'pdf-lib';
import { beforeAll, expect, it, vi } from 'vitest';
import {
  buildBlankCustomPdf,
  buildCommercialPdf,
  createP2MergedPdf,
  createP2PdfDownload,
  planCommercialDocument,
  type P2ControllerOptions,
} from '../../src/core/commercial';
import { encodeCustomTemplatePdf } from '../../src/core/custom-template/template-store';
import { inspectTemplate } from '../../src/core/pdf';
import { embeddedCustomProgram } from '../../src/core/pdf/custom-font';
import { readRoster } from '../../src/core/roster';
import { convertTafqeet } from '../../src/core/tafqeet/engine';
import { materializeCustomTemplate } from '../../src/web/p2/custom-template-library';
import { buildUploadedBatchResult, planUploadedMapping } from '../../src/web/p2/simple-batch-helpers';
import { buildP2RequestForBuiltin, buildP2RequestForCustom, computeTemplateSummary, findBuiltinTemplate } from '../../src/web/p2/simple-templates';
import { pageOperators, pdfOperators } from './m29-proof';

let fontOptions: P2ControllerOptions;
const readFont = (name: string) => readFile(new URL(`../../public/fonts/${name}`, import.meta.url));

beforeAll(async () => {
  const [arabic, latin, cjkFont] = await Promise.all([
    readFont('NotoNaskhArabic-Regular.ttf'),
    readFont('NotoSans-Regular.ttf'),
    readFont('NotoSansSC-Subset-Regular.ttf'),
  ]);
  fontOptions = { fonts: { arabic, latin }, cjkFont };
});

async function roster(text: string) {
  return (await readRoster(new TextEncoder().encode(text), 'sample.tsv')).sheets[0]!;
}

it('AF-R1-01 preserves each resignation boundary halala in the live summary, PDF and Tafqeet', async () => {
  const template = findBuiltinTemplate('eosb-settlement')!;
  // SAR 6000 for five years gives 15000 before the resignation fraction.
  // One additional day adds 6000/365 before the 2/3 fraction. Deduct 0.01 in both cases.
  for (const [endDate, gross, net] of [
    ['2026-01-01', 5000, '4999.99'],
    ['2026-01-02', 10010.96, '10010.95'],
  ] as const) {
    const values = { ...template.defaults, monthlyWage: '6000.00', startDate: '2021-01-01',
      endDate, deductions: '٠٫٠١', settlementReason: 'resignation' };
    expect(computeTemplateSummary(template, values)).toMatchObject({ subtotal: gross, total: Number(net) });
    const request = buildP2RequestForBuiltin(template, values, { mode: 'hidden' });
    const downloaded = await createP2PdfDownload(request, fontOptions);
    const form = (await PDFDocument.load(downloaded.bytes)).getForm();
    expect(form.getTextField('Amount').getText()).toBe(net);
    expect(form.getTextField('Tafqeet').getText()).toBe(convertTafqeet(net, 'SAR').text);
  }
}, 25_000);

it('AF-R1-01 clearing a service date blocks the estimate and direct PDF request', async () => {
  const template = findBuiltinTemplate('eosb-settlement')!;
  const values = { ...template.defaults, startDate: '' };
  expect(computeTemplateSummary(template, values)).toMatchObject({ invalidField: 'startDate', invalidCode: 'invalid-date' });
  const request = buildP2RequestForBuiltin(template, values, { mode: 'hidden' });
  await expect(createP2PdfDownload(request, fontOptions)).rejects.toMatchObject({ code: 'eosb-invalid-service-date' });
}, 15_000);

it('AF-R1-02 honors an arbitrary selection and accepts the Arabic decimal shown in the preview', async () => {
  const input = {
    title: 'نموذج مخصص',
    docLang: 'ar',
    sections: { header: false, party: true, items: false, totals: true, stamp: false },
    fields: [{ key: 'clientOrEmployee', label: 'العميل' }, { key: 'unitPrice', label: 'الإجمالي' }],
    values: { companyName: 'شركة النور', clientOrEmployee: 'مريم سالم', itemDescription: 'بند آخر',
      unitPrice: '٥٠٫٢٥', signerRight: 'اسم آخر' },
  } as const;
  const rendered = await buildBlankCustomPdf(input, fontOptions);
  const elements = rendered.layout.pages.flatMap(({ elements }) => elements);
  expect(elements).toEqual(expect.arrayContaining([
    expect.objectContaining({ key: 'clientOrEmployee', text: 'مريم سالم' }),
    expect.objectContaining({ key: 'total', text: '50.25 SAR' }),
    expect.objectContaining({ key: 'amountInWords', text: convertTafqeet('50.25', 'SAR').text }),
  ]));
  expect(elements.filter(({ key }) => ['companyName', 'itemDescription', 'signerRight', 'stamp'].includes(key))).toEqual([]);
}, 15_000);

it('AF-R1-02 holds a blank custom PDF whose selected text extends beyond the page', async () => {
  const error = await buildBlankCustomPdf({
    title: 'Custom note',
    docLang: 'en',
    sections: { header: false, party: false, items: true, totals: false, stamp: false },
    fields: [{ key: 'itemDescription', label: 'Note' }],
    values: { itemDescription: 'Additional details\n'.repeat(60) },
  }).then(() => undefined, (cause: unknown) => cause);
  expect(error).toMatchObject({ code: 'layout-overflow', field: 'itemDescription' });
}, 15_000);

it('AF-R1-04 maps only reciprocal unique exact and alias matches, regardless of PDF field order', () => {
  const names = (fields: string[]) => fields.map((name) => ({ name }));
  expect(planUploadedMapping(names(['Name', 'ID', 'Region code']), ['Paid', 'ID', 'Employee Name', 'Region'])).toEqual({
    mapping: { ID: 'ID', Name: 'Employee Name', 'Region code': 'Region' },
    matchKinds: { ID: 'exact', Name: 'alias', 'Region code': 'suggested' },
    needsConfirmation: true,
  });

  for (const fields of [['ID', 'I-D', 'Region'], ['Region', 'I-D', 'ID'], ['Name', 'Full Name', 'Region']]) {
    const conflictingAlias = fields.includes('Name');
    const result = planUploadedMapping(names(fields), [conflictingAlias ? 'Employee Name' : 'ID', 'Region']);
    expect(result.mapping).toEqual({ Region: 'Region' });
    expect(result.matchKinds[fields.find((name) => name !== 'Region')!]).toBe('unmapped');
    expect(result.needsConfirmation).toBe(true);
  }
  const conflictingHeaders = planUploadedMapping(names(['Employee ID', 'Region']), ['ID', 'I-D', 'Region']);
  expect(conflictingHeaders.mapping).toEqual({ Region: 'Region' });
  expect(conflictingHeaders.needsConfirmation).toBe(true);
});

it('AF-R1-05 and AF-R1-06 preserve quoted cells for exact choice matching and block blanks and ambiguous choices', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  const form = doc.getForm();
  const name = form.createTextField('Name');
  name.addToPage(page, { x: 42, y: 620, width: 360, height: 40 });
  name.enableMultiline();
  name.setText('Previous example');
  const office = form.createDropdown('Office');
  office.addOptions(['Riyadh', ' Riyadh ', ' Riyadh  ', 'Jeddah']);
  office.addToPage(page, { x: 42, y: 570, width: 240, height: 26 });
  office.select('Jeddah');
  const bytes = await doc.save();
  const { fields } = await inspectTemplate(bytes);
  const sheet = await roster('\uFEFFName\tOffice\r\n" Sample A\tEast\r\nWest "\t" Riyadh "\r\n\r\nSample B\t\r\nSample C\t"   Riyadh   "\r\n');
  expect(sheet.rows.map(({ sourceRowNumber }) => sourceRowNumber)).toEqual([2, 5, 6]);

  const result = buildUploadedBatchResult({ bytes, name: 'sample.pdf', fields }, sheet, { Name: 'Name', Office: 'Office' }, 'en');
  expect(result.rows[0]?.request?.input).toMatchObject({ values: { Name: ' Sample A\tEast\r\nWest ', Office: ' Riyadh ' } });
  expect(result.rows[1]).toMatchObject({ rowNumber: 5, ready: false, issue: 'cannot-clear' });
  const filled = await createP2PdfDownload(result.rows[0]!.request!, fontOptions);
  const filledForm = (await PDFDocument.load(filled.bytes)).getForm();
  expect(filledForm.getTextField('Name').getText()).toBe(' Sample A\tEast\r\nWest ');
  expect(filledForm.getDropdown('Office').getSelected()).toEqual([' Riyadh ']);
  await expect(createP2PdfDownload(result.rows[2]!.request!, fontOptions)).rejects.toMatchObject({
    diagnostics: [expect.objectContaining({ field: 'Office', code: 'invalid-choice' })],
  });
}, 20_000);

it('AF-R1-06 rejects unfinished and malformed quoted TSV records with a CRLF source', async () => {
  for (const field of ['"North\tSouth', '"North"South', '"North"\tSouth']) {
    await expect(roster(`Name\tRegion\r\nRow1\t${field}\r\n`)).rejects.toThrow('invalid-csv');
  }
});

it('AF-R1-05 mapped blank erases prior default and rich values as well as the normal widget appearance', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  const form = doc.getForm();
  const name = form.createTextField('Name');
  name.addToPage(page, { x: 42, y: 620, width: 310, height: 28 });
  const reference = form.createTextField('Reference');
  reference.addToPage(page, { x: 42, y: 570, width: 310, height: 28 });
  reference.setText('Previous contact');
  reference.acroField.dict.set(PDFName.of('DV'), PDFHexString.fromText('Previous contact default'));
  reference.acroField.dict.set(PDFName.of('RV'), PDFHexString.fromText('Previous contact alternate'));
  const office = form.createTextField('Office');
  office.addToPage(page, { x: 42, y: 520, width: 310, height: 28 });
  office.setText('KEEP 00109');
  const bytes = await doc.save();
  const getAppearance = (field: typeof office) => {
    const normal = field.doc.context.lookup(field.acroField.getWidgets()[0]!.getNormalAppearance());
    if (!(normal instanceof PDFRawStream)) throw new Error('Missing normal widget appearance');
    return normal;
  };
  const before = (await PDFDocument.load(bytes)).getForm();

  const sheet = await roster('Name\tReference\nCurrent record\t\n');
  const { fields } = await inspectTemplate(bytes);
  const batch = buildUploadedBatchResult({ bytes, name: 'sample.pdf', fields }, sheet, { Name: 'Name', Reference: 'Reference' }, 'en');
  expect(batch.unmappedFieldsWithValue).toEqual(['Office']);
  const artifact = await createP2PdfDownload(batch.rows[0]!.request!, fontOptions);
  const after = (await PDFDocument.load(artifact.bytes)).getForm();
  const cleared = after.getTextField('Reference');
  expect(cleared.acroField.dict.lookup(PDFName.of('V'), PDFHexString).decodeText()).toBe('');
  expect(pdfOperators(getAppearance(cleared))).not.toContain(' Tj');
  expect(cleared.acroField.dict.has(PDFName.of('DV'))).toBe(false);
  expect(cleared.acroField.dict.has(PDFName.of('RV'))).toBe(false);
  const unchanged = after.getTextField('Office');
  expect(unchanged.getText()).toBe('KEEP 00109');
  expect(getAppearance(unchanged).getContents()).toEqual(getAppearance(before.getTextField('Office')).getContents());
}, 15_000);

it('AF-R1-05 single AcroForm input tracks deliberate empty edits separately from untouched fields', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  const fields = [
    { key: 'Reference', label: 'Reference', required: true },
    { key: 'Office', label: 'Office', required: true },
    { key: 'Recipient', label: 'Recipient', required: false },
  ];
  for (const [index, { key }] of fields.entries()) {
    const field = doc.getForm().createTextField(key);
    field.addToPage(page, { x: 30, y: 750 - index * 40, width: 220, height: 25 });
    if (key === 'Recipient') field.enableRequired();
    else field.setText(key === 'Reference' ? 'Old record 00017' : 'KEEP 00109');
  }
  const template = await materializeCustomTemplate({
    schemaVersion: 1, id: 'custom:filled', kind: 'acroform', name: 'Sample form',
    docLang: 'en', direction: 'ltr', pdfBase64: encodeCustomTemplatePdf(await doc.save()), fields,
  });
  expect(Object.hasOwn(template.defaults, 'Reference')).toBe(false);
  expect(Object.hasOwn(template.defaults, 'Office')).toBe(false);
  const required = template.fields.map(({ required }) => required);
  expect(required).toEqual([false, false, true]);
  const request = buildP2RequestForCustom(template, { ...template.defaults, Reference: '', Recipient: 'Current record' }, { mode: 'hidden' });
  if (request.kind !== 'custom') throw new Error('Expected custom PDF request');
  expect(request.input.values).toEqual({ Reference: '', Recipient: 'Current record' });
  const { bytes } = await createP2PdfDownload(request, fontOptions);
  const result = (await PDFDocument.load(bytes)).getForm();
  expect(result.getTextField('Reference').getText() ?? '').toBe('');
  expect(result.getTextField('Office').getText()).toBe('KEEP 00109');
  expect(result.getTextField('Recipient').getText()).toBe('Current record');
});

it('AF-R1-07 uses the same Money half-up amount in preview and rendered invoice', async () => {
  const template = findBuiltinTemplate('en-invoice')!;
  const values = { ...template.defaults, unitPrice: '1.00', quantity: '1.005', taxRatePct: '15' };
  const request = buildP2RequestForBuiltin(template, values, { mode: 'hidden' });
  if (request.kind !== 'commercial') throw new Error('Expected a commercial invoice');
  const rendered = await buildCommercialPdf(request.templateId, request.input, fontOptions);
  expect(rendered.layout.pages.flatMap(({ elements }) => elements).map(({ text }) => text)).toContain('$1.16');
  expect(computeTemplateSummary(template, values, undefined, planCommercialDocument)).toMatchObject({ totalPlain: '1.16', total: 1.16 });
});

it('AF-R1-11 and AF-R1-13 preserve mixed value appearances and rotated page metadata through merge', async () => {
  const source = await PDFDocument.create();
  const page = source.addPage([450, 590]);
  page.setCropBox(17, 29, 410, 520);
  page.setRotation(degrees(270));
  const field = source.getForm().createTextField('Name');
  field.addToPage(page, { x: 39, y: 470, width: 260, height: 20 });
  const bytes = await source.save();
  const input = { bytes, values: { Name: 'مُحَمَّد 张三 X100000' } };
  const loadCjkFont = vi.fn(async () => fontOptions.cjkFont!);
  const options = { fonts: fontOptions.fonts, loadCjkFont };
  const merged = await createP2MergedPdf([{ kind: 'custom', input }], options);
  expect(loadCjkFont).toHaveBeenCalledTimes(1);
  const pdf = await PDFDocument.load(merged.bytes);
  const flatPage = pdf.getPage(0);
  expect(flatPage.getRotation().angle).toBe(270);
  expect(flatPage.getCropBox()).toEqual({ x: 17, y: 29, width: 410, height: 520 });
  expect(flatPage.node.Annots()?.size() ?? 0).toBe(0);
  expect(pdf.catalog.has(PDFName.of('AcroForm'))).toBe(false);
  const xobjects = flatPage.node.Resources()?.lookup(PDFName.of('XObject'), PDFDict);
  const draw = /\/([^\s]+) Do/u.exec(pageOperators(pdf))?.[1];
  const appearance = draw ? xobjects?.lookup(PDFName.of(draw)) : undefined;
  if (!(appearance instanceof PDFRawStream)) throw new Error('Missing painted widget appearance');
  const text = /\/ActualText <([A-Fa-f\d]+)>/u.exec(pdfOperators(appearance))?.[1];
  expect(PDFHexString.of(text!).decodeText()).toBe(input.values.Name);

  // The painted CJK CID values must still address the original packaged glyph IDs.
  const appFonts = appearance.dict.lookup(PDFName.of('Resources'), PDFDict).lookup(PDFName.of('Font'), PDFDict);
  const cjk = appFonts.entries().find(([name]) => name.decodeText().startsWith('ArabiFormCustom'))?.[1];
  if (!(cjk instanceof PDFRef)) throw new Error('Missing CJK appearance font');
  const embedded = embeddedCustomProgram(pdf, cjk, false).bytes;
  expect(Buffer.compare(Buffer.from(embedded), fontOptions.cjkFont!)).toBe(0);
  const face = fontkit.create(embedded);
  for (const ch of '张三') expect(face.glyphForCodePoint(ch.codePointAt(0)!).path.toSVG()).toMatch(/^M/u);

  await expect(createP2PdfDownload({ kind: 'custom', input: { ...input, values: { Name: 'مريم 𰻞' } } }, options))
    .rejects.toMatchObject({ diagnostics: [expect.objectContaining({ code: 'unsupported-glyph' })] });
}, 25_000);

it('AF-R1-11 loads CJK for a dropdown label selected by its ASCII export value', async () => {
  const source = await PDFDocument.create();
  const field = source.getForm().createDropdown('Office');
  field.addOptions(['Default']);
  field.addToPage(source.addPage(), { x: 30, y: 750, width: 180, height: 25 });
  field.acroField.dict.set(PDFName.of('Opt'), source.context.obj([
    [PDFString.of('CN'), PDFHexString.fromText('北京')],
    [PDFString.of('SA'), PDFString.of('Riyadh')],
  ]));
  const bytes = await source.save({ updateFieldAppearances: false });
  const loadCjkFont = vi.fn(async () => fontOptions.cjkFont!);
  const options = { fonts: fontOptions.fonts, loadCjkFont };
  const { bytes: output } = await createP2PdfDownload({ kind: 'custom', input: { bytes, values: { Office: 'CN' } } }, options);
  expect(loadCjkFont).toHaveBeenCalledOnce();
  const pdf = await PDFDocument.load(output);
  const filled = pdf.getForm().getDropdown('Office');
  expect(filled.acroField.dict.lookup(PDFName.of('V'), PDFString).decodeText()).toBe('CN');
  const normal = pdf.context.lookup(filled.acroField.getWidgets()[0]!.getNormalAppearance());
  if (!(normal instanceof PDFRawStream)) throw new Error('Missing normal dropdown appearance');
  expect(pdfOperators(normal)).toContain(PDFHexString.fromText('北京').toString());
}, 15_000);
