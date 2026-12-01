import { readFile } from 'node:fs/promises';
import fontkit from '@pdf-lib/fontkit';
import fc from 'fast-check';
import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFRawStream } from 'pdf-lib';
import { expect, vi } from 'vitest';
import { calculateSaudiEosb } from '../../src/core/calculators/saudi-eosb';
import { buildBlankCustomPdf, createP2MergedPdf, createP2PdfDownload, numberToEnglishWords, planCommercialDocument,
  type BlankCustomPdfInput } from '../../src/core/commercial';
import { inspectTemplate } from '../../src/core/pdf';
import { readRoster } from '../../src/core/roster';
import { convertTafqeet } from '../../src/core/tafqeet/engine';
import { buildUploadedBatchResult, planUploadedMapping } from '../../src/web/p2/simple-batch-helpers';
import { buildP2RequestForBuiltin, computeTemplateSummary, findBuiltinTemplate } from '../../src/web/p2/simple-templates';
import { monochromeFixture, pageOperators, pdfOperators, textWidgetStream } from './m29-proof';

const encode = new TextEncoder();
const key = PDFName.of;
const serials = fc.noBias(fc.integer({ min: 100_000, max: 2_000_000_000 }));
const eosbTemplate = findBuiltinTemplate('eosb-settlement')!;
const invoiceTemplate = findBuiltinTemplate('en-invoice')!;
const decimal = (units: bigint, places = 2) => {
  const text = units.toString().padStart(places + 1, '0');
  return `${text.slice(0, -places)}.${text.slice(-places)}`;
};

function distinct(seen: Set<string>, candidate: unknown) {
  const value = fc.stringify(candidate);
  expect(seen.has(value), `Duplicate seeded execution: ${value}`).toBe(false);
  seen.add(value);
}

let publicFonts: Promise<{ arabic: Uint8Array; latin: Uint8Array }> | undefined;
function loadFonts() {
  return publicFonts ??= Promise.all([
    readFile('public/fonts/NotoNaskhArabic-Regular.ttf'), readFile('public/fonts/NotoSans-Regular.ttf'),
  ]).then(([arabic, latin]) => ({ arabic, latin }));
}

// Round by comparing exact distances to adjacent integers.
function roundNearestMinorUnit(numerator: bigint, denominator: bigint) {
  const lower = numerator / denominator;
  const upper = lower + 1n;
  return numerator - lower * denominator < upper * denominator - numerator ? lower : upper;
}

const serviceStart = fc.constantFrom([2000, 1, 29] as const, [2020, 1, 29] as const, [2019, 2, 1] as const,
  [2015, 0, 31] as const, [2012, 11, 31] as const, [2024, 5, 15] as const);
const yearBoundary = fc.constantFrom(2, 5, 10);
const serviceOffset = fc.oneof(fc.constantFrom(-1, 0, 1), fc.integer({ min: -360, max: 360 }));
const day = 86_400_000;
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);
type ServiceStart = readonly [number, number, number];

function settlementCase(wage: bigint, [year, month, date]: ServiceStart, years: number, offset: number,
  reason: 'resignation' | 'termination', deductionSeed: bigint) {
  const anniversary = (serviceYears: number) => {
    const targetYear = year + serviceYears;
    const target = Date.UTC(targetYear, month, date);
    return new Date(target).getUTCMonth() === month ? target : target - day;
  };
  const finish = anniversary(years) + offset * day;
  const completedYears = offset < 0 ? years - 1 : years;
  const partialDays = BigInt((finish - anniversary(completedYears)) / day);
  const yearLength = BigInt((anniversary(completedYears + 1) - anniversary(completedYears)) / day);
  const firstFive = BigInt(Math.min(5, completedYears));
  const later = BigInt(completedYears) - firstFive;
  // Art. 84 pays half a wage in each of the first five years and a full wage later.
  const article84 = wage * (firstFive * yearLength + 2n * later * yearLength
    + (finish < anniversary(5) ? partialDays : 2n * partialDays));
  const article85 = reason === 'termination' || finish >= anniversary(10) ? 3n
    : finish < anniversary(2) ? 0n : finish <= anniversary(5) ? 1n : 2n;
  const gross = roundNearestMinorUnit(article84 * article85, 6n * yearLength);
  const deductions = deductionSeed % (gross + 1n);
  const input = { monthlyWage: decimal(wage), startDate: iso(anniversary(0)), endDate: iso(finish), reason };
  const values = { ...eosbTemplate.defaults, ...input, settlementReason: reason, deductions: decimal(deductions) };
  return { input, values, completedYears, partialDays: Number(partialDays), gross, deductions, net: gross - deductions,
    exactlyFive: reason === 'resignation' && finish === anniversary(5) };
}

export function eosbDeductionsProperty() {
  const seen = new Set<string>();
  return fc.asyncProperty(serials, serviceStart, yearBoundary, serviceOffset, fc.boolean(), serials, async (wageSeed, start, years, offset, resign, deduction) => {
    const wage = BigInt(wageSeed) + 10_000_000n;
    const scenario = settlementCase(wage, start, years, offset, resign ? 'resignation' : 'termination', BigInt(deduction));
    const { input, values, gross, deductions, net, exactlyFive, completedYears, partialDays } = scenario;
    distinct(seen, { input, deductions: values.deductions });
    expect(calculateSaudiEosb(input)).toMatchObject({ amountHalala: gross, completedYears, partialDays });
    expect(computeTemplateSummary(eosbTemplate, values)).toMatchObject({ subtotal: Number(gross) / 100, total: Number(net) / 100,
      eosb: { deductions: Number(deductions) / 100, fiveYearBoundary: exactlyFive } });
    for (const delta of [-1, 0, 1]) {
      // The exact anniversary gets one third. These cases also include February 29 starts.
      const edge = settlementCase(wage, start, 5, delta, 'resignation', BigInt(deduction));
      const estimate = calculateSaudiEosb(edge.input);
      expect(estimate.amountHalala).toBe(edge.gross);
      expect(Boolean(estimate.boundaryNotice)).toBe(delta === 0);
      expect(computeTemplateSummary(eosbTemplate, edge.values).total).toBe(Number(edge.net) / 100);
    }
    expect(computeTemplateSummary(eosbTemplate, { ...values, deductions: decimal(gross + 1n) }))
      .toMatchObject({ invalidField: 'deductions', invalidCode: 'negative-net-pay' });
    expect(computeTemplateSummary(eosbTemplate, { ...values, deductions: `${values.deductions}1` }))
      .toMatchObject({ invalidField: 'deductions', invalidCode: 'invalid-amount' });
    expect(computeTemplateSummary(eosbTemplate, { ...values, deductions: `-${values.deductions}` }))
      .toMatchObject({ invalidField: 'deductions', invalidCode: 'invalid-amount' });
    expect(computeTemplateSummary(eosbTemplate, { ...values, startDate: '' }))
      .toMatchObject({ invalidField: 'startDate', invalidCode: 'invalid-date' });
    expect(computeTemplateSummary(eosbTemplate, { ...values, endDate: '' }))
      .toMatchObject({ invalidField: 'endDate', invalidCode: 'invalid-date' });
    expect(() => calculateSaudiEosb({ ...input, endDate: input.startDate.slice(0, 4) + '-02-30' }))
      .toThrow(expect.objectContaining({ code: 'eosb-invalid-service-date' }));
    expect(() => calculateSaudiEosb({ ...input, startDate: input.endDate, endDate: input.startDate }))
      .toThrow(expect.objectContaining({ code: 'eosb-reversed-service-dates' }));
  });
}

export async function eosbPdfProperty() {
  const fonts = await loadFonts();
  const seen = new Set<string>();
  return fc.asyncProperty(serials, serviceStart, fc.constantFrom(-1, 0, 1), fc.boolean(), async (wageSeed, start, delta, fullDeduction) => {
    const wage = BigInt(wageSeed % 6_000_000 + 120_001);
    const { values, gross, net } = settlementCase(wage, start, 5, delta, 'resignation', BigInt(wageSeed % 10_000));
    const finalized = { ...values, ...(fullDeduction && { deductions: decimal(gross) }) };
    distinct(seen, finalized);
    const artifact = await createP2PdfDownload(buildP2RequestForBuiltin(eosbTemplate, finalized, { mode: 'hidden' }), { fonts });
    const form = (await PDFDocument.load(artifact.bytes)).getForm();
    const amount = decimal(fullDeduction ? 0n : net);
    expect(form.getTextField('Amount').getText()).toBe(amount);
    expect(form.getTextField('Tafqeet').getText()).toBe(convertTafqeet(amount, 'SAR').text);
    expect(Boolean(form.getTextField('BoundaryNotice').getText())).toBe(delta === 0);
  });
}

function asciiPaint(program: string) {
  return [...program.matchAll(/<([0-9a-f]+)>\s*Tj/giu)].map(([, hex]) => Buffer.from(hex!, 'hex').toString('latin1'));
}

export function blankCustomPdfProperty() {
  const seen = new Set<string>();
  const fields = [{ key: 'companyName', label: 'Organization' }, { key: 'clientOrEmployee', label: 'For' },
    { key: 'itemDescription', label: 'Requested item' }, { key: 'unitPrice', label: 'Approved amount' },
    { key: 'signerRight', label: 'Authorized by' }] as const;
  return fc.asyncProperty(serials, fc.integer({ min: 0, max: 31 }), fc.integer({ min: 0, max: 31 }),
    async (serial, sectionsMask, blanksMask) => {
      const title = `Private form ${serial}`;
      const sectionNames = ['header', 'party', 'items', 'totals', 'stamp'] as const;
      const sections = Object.fromEntries(sectionNames.map((section, index) => [section, Boolean(sectionsMask & (1 << index))])) as BlankCustomPdfInput['sections'];
      const amount = decimal(BigInt(serial % 50_000));
      const supplied = [`Org ${serial}`, `Party ${serial}`, `Item ${serial}`, amount, `Signer ${serial}`];
      const values = Object.fromEntries(fields.map(({ key: field }, index) => [field, blanksMask & (1 << index) ? '  ' : supplied[index]!]));
      const input = { title, docLang: 'en', sections, fields, values, stamp: { mode: 'hidden' } } as const;
      distinct(seen, input);
      const result = await buildBlankCustomPdf(input);
      const doc = await PDFDocument.load(result.bytes);
      const expected = [title];
      const layoutTexts = result.layout.pages[0]!.elements.filter(({ kind }) => kind === 'text');
      fields.forEach(({ label }, index) => {
        if (!sections[sectionNames[index]!] || blanksMask & (1 << index)) return;
        if (index !== 0) expected.push(label);
        expected.push(index === 3 ? `$${amount}` : supplied[index]!);
        if (index === 3) expected.push('Amount in words', numberToEnglishWords(amount, 'USD'));
      });
      expect(layoutTexts.map(({ text }) => text)).toEqual(expected);
      expect(asciiPaint(pageOperators(doc))).toEqual(expected);
      expect(doc.getTitle()).toBe(title);
      expect(doc.catalog.has(key('AcroForm'))).toBe(false);
      expect(result.layout.pages[0]!.elements.some(({ kind }) => kind === 'stamp')).toBe(false);
    });
}

export function uploadedHeaderProperty() {
  const seen = new Set<string>();
  const modes = fc.constantFrom('exact', 'claimed-by-exact', 'alias', 'token', 'ambiguous-normalized', 'ambiguous-alias',
    'shared-exact', 'shared-alias', 'shared-token', 'ambiguous-only', 'unrelated', 'positional');
  return fc.asyncProperty(serials, modes, fc.boolean(), fc.boolean(), async (serial, mode, reverseHeaders, reverseFields) => {
    const anchor = `Code-${serial}`;
    const anchorColumn = ` CODE _ ${serial} `;
    const target = `Cost Center ${serial}`;
    const scenarios = {
      exact: { fields: ['Name', 'ID'], headers: ['Paid', 'EmployeeID', 'Name', '姓名', ' I-D '],
        matches: { Name: 'Name', ID: ' I-D ' }, kinds: { Name: 'exact', ID: 'exact' } },
      'claimed-by-exact': { fields: ['EmployeeID', 'ID'], headers: ['ID', '工号'],
        matches: { EmployeeID: '工号', ID: 'ID' }, kinds: { EmployeeID: 'alias', ID: 'exact' } },
      alias: { fields: ['EmployeeID', 'CustomerName'], headers: ['工号', 'اسم العميل', 'Paid'],
        matches: { EmployeeID: '工号', CustomerName: 'اسم العميل' }, kinds: { EmployeeID: 'alias', CustomerName: 'alias' } },
      token: { fields: [target], headers: [`Center ${serial} Oregon`, 'Other'],
        matches: { [target]: `Center ${serial} Oregon` }, kinds: { [target]: 'suggested' } },
      'ambiguous-normalized': { fields: ['ID'], headers: ['id', 'I-D', 'EmployeeID'], matches: {}, kinds: { ID: 'unmapped' } },
      'ambiguous-alias': { fields: ['Department'], headers: ['Dept', 'القسم'], matches: {}, kinds: { Department: 'unmapped' } },
      'shared-exact': { fields: ['ID', 'I-D'], headers: ['Id'], matches: {}, kinds: { ID: 'unmapped', 'I-D': 'unmapped' } },
      'shared-alias': { fields: ['ID', 'EmployeeID'], headers: ['StaffID'], matches: {}, kinds: { ID: 'unmapped', EmployeeID: 'unmapped' } },
      'shared-token': { fields: ['Warehouse Location', 'Store Location'], headers: ['Location code'], matches: {},
        kinds: { 'Warehouse Location': 'unmapped', 'Store Location': 'unmapped' } },
      unrelated: { fields: ['ID'], headers: ['Paid'], matches: {}, kinds: { ID: 'unmapped' } },
    };
    if (mode === 'positional') {
      const fields = [{ name: anchor }, { name: 'Phone' }];
      const headers = [`Ref${serial}`, 'Info'];
      if (reverseHeaders) headers.reverse();
      if (reverseFields) fields.reverse();
      distinct(seen, { fields, headers });
      const plan = planUploadedMapping(fields, headers);
      expect(plan.mapping).toEqual(Object.fromEntries(fields.map(({ name }, index) => [name, headers[index]])));
      expect(plan.matchKinds).toEqual({ [anchor]: 'suggested', Phone: 'suggested' });
      expect(plan.needsConfirmation).toBe(true);
      return;
    }
    if (mode === 'ambiguous-only') {
      const fields = [{ name: `North Location ${serial}` }, { name: `South Location ${serial}` }];
      const headers = [`Location ${serial}`, 'Schedule'];
      if (reverseHeaders) headers.reverse();
      if (reverseFields) fields.reverse();
      distinct(seen, { fields, headers });
      expect(planUploadedMapping(fields, headers)).toEqual({ mapping: {}, needsConfirmation: true,
        matchKinds: Object.fromEntries(fields.map(({ name }) => [name, 'unmapped'])) });
      return;
    }
    const scenario = scenarios[mode];
    const fields = [anchor, ...scenario.fields].map((name) => ({ name }));
    const headers = [anchorColumn, ...scenario.headers];
    if (reverseHeaders) headers.reverse();
    if (reverseFields) fields.reverse();
    distinct(seen, { fields, headers });
    const plan = planUploadedMapping(fields, headers);
    expect(plan.mapping).toEqual({ [anchor]: anchorColumn, ...scenario.matches });
    expect(plan.matchKinds).toEqual({ [anchor]: 'exact', ...scenario.kinds });
    expect(plan.needsConfirmation).toBe(mode === 'token' || mode.startsWith('ambiguous-') || mode.startsWith('shared-'));
  });
}

export async function uploadedBlankPdfProperty() {
  const fonts = await loadFonts();
  const source = await PDFDocument.create({ updateMetadata: false });
  const page = source.addPage([450, 500]);
  const sourceForm = source.getForm();
  for (const [index, [name, value]] of [['Name', 'PRIOR PERSON'], ['Reference', 'PRIOR REF 00007'], ['OfficeCode', 'KEEP 00109']].entries()) {
    const field = sourceForm.createTextField(name!);
    field.setText(value!);
    if (name === 'Name') field.enableRequired();
    field.addToPage(page, { x: 40, y: 360 - index * 40, width: 260, height: 28 });
    if (name === 'Reference') {
      field.acroField.dict.set(key('DV'), PDFHexString.fromText('PRIOR DEFAULT 00007'));
      field.acroField.dict.set(key('RV'), PDFHexString.fromText('PRIOR RICH 00007'));
    }
  }
  const checkbox = sourceForm.createCheckBox('Approved');
  checkbox.check();
  checkbox.addToPage(page, { x: 40, y: 200, width: 20, height: 20 });
  const bytes = await source.save();
  const pdf = { name: 'prefilled.pdf', bytes, fields: (await inspectTemplate(bytes)).fields };
  const original = await PDFDocument.load(bytes);
  const originalOfficeAppearance = textWidgetStream(original, 'OfficeCode').getContents();
  const seen = new Set<string>();
  return fc.asyncProperty(serials, fc.constantFrom('', '  ', '\t', '\u00a0'), async (serial, blank) => {
    const name = ` 00${serial} `;
    const mapping = { Name: 'Person', Reference: 'Ref' };
    const row = { sourceRowNumber: 2 + serial % 1000, warnings: [], values: { Person: name, Ref: blank } };
    distinct(seen, row);
    const sheet = { name: 'roster.tsv', headers: ['Person', 'Ref'], rows: [row] };
    const result = buildUploadedBatchResult(pdf, sheet, mapping, 'en');
    expect(result).toMatchObject({ readyCount: 1, skippedCount: 0, unmappedFieldsWithValue: expect.arrayContaining(['OfficeCode']) });
    expect(result.rows[0]).toMatchObject({ rowNumber: row.sourceRowNumber, ready: true });
    const request = result.rows[0]!.request!;
    expect(request.input).toMatchObject({ values: { Name: name, Reference: '' } });
    if (request.kind !== 'custom') throw new Error('Expected a real custom AcroForm fill request');
    expect(request.input.values).not.toHaveProperty('OfficeCode');
    const output = await createP2PdfDownload(request, { fonts });
    const doc = await PDFDocument.load(output.bytes);
    const form = doc.getForm();
    expect(form.getTextField('Name').getText()).toBe(name);
    const cleared = form.getTextField('Reference').acroField.dict;
    expect(cleared.lookup(key('V'), PDFHexString).decodeText()).toBe('');
    expect(cleared.has(key('DV'))).toBe(false);
    expect(cleared.has(key('RV'))).toBe(false);
    expect(pdfOperators(textWidgetStream(doc, 'Reference'))).not.toMatch(/\b(?:Tj|TJ|ActualText)\b/u);
    expect(form.getTextField('OfficeCode').getText()).toBe('KEEP 00109');
    expect(textWidgetStream(doc, 'OfficeCode').getContents()).toEqual(originalOfficeAppearance);
    expect(form.getCheckBox('Approved').isChecked()).toBe(true);
    expect(buildUploadedBatchResult(pdf, sheet, { Name: 'Person', Approved: 'Ref' }, 'en').rows[0])
      .toMatchObject({ ready: false, issue: 'cannot-clear' });
    expect(buildUploadedBatchResult(pdf, sheet, { Name: 'Ref', OfficeCode: 'Person' }, 'en').rows[0])
      .toMatchObject({ ready: false, issue: 'missing-required' });
  });
}

export function quotedTsvProperty() {
  const seen = new Set<string>();
  const quote = (text: string) => `"${text.replaceAll('"', '""')}"`;
  return fc.asyncProperty(serials, fc.constantFrom('utf8-bom', 'utf8', 'utf16le'), fc.constantFrom('\n', '\r\n'),
    fc.constantFrom('extra-column', 'unterminated', 'duplicate-header'), fc.boolean(),
    async (serial, encoding, newline, malformed, footer) => {
      const id = `000${serial}`;
      const detail = `Summary "مرحبا ${id}"\t中文${newline}next, line`;
      const tags = `Heading\t"quoted"- ${id}`;
      const header = 'ID\tDetails\tTags';
      const cells = `${id}\t${quote(detail)}\t${quote(tags)}`;
      const tsv = [header, cells, '', `${id}-tail\t"last"`, ...(footer ? [''] : [])].join(newline);
      distinct(seen, { tsv, encoding });
      const bytes = (text: string) => encoding === 'utf16le' ? Buffer.from('\uFEFF' + text, 'utf16le')
        : encode.encode((encoding === 'utf8-bom' ? '\uFEFF' : '') + text);
      expect((await readRoster(bytes(tsv), 'proof.TSV')).sheets).toEqual([{ name: 'TSV', headers: ['ID', 'Details', 'Tags'], rows: [
        { sourceRowNumber: 2, values: { ID: id, Details: detail, Tags: tags }, warnings: [] },
        { sourceRowNumber: 5, values: { ID: `${id}-tail`, Details: 'last', Tags: '' }, warnings: [] },
      ] }]);
      const invalid = {
        'extra-column': `${header}${newline}${cells}\textra${newline}`,
        unterminated: `${header}${newline}${id}\t"a\t${id}${newline}unterminated`,
        'duplicate-header': `ID\tI-D\tTags${newline}${cells}`,
      }[malformed];
      await expect(readRoster(bytes(invalid), 'invalid.tsv'))
        .rejects.toThrow(malformed === 'duplicate-header' ? 'invalid-roster-headers' : 'invalid-csv');
    });
}

const invoiceQuantities = fc.oneof(fc.constantFrom(1_001, 1_125, 1_375, 1_499, 1_500, 1_501, 1_875), fc.integer({ min: 1, max: 9_999 }));
const invoiceRates = fc.oneof(fc.constantFrom(1, 500, 1_500, 2_500, 5_000, 7_500, 10_000), fc.integer({ min: 1, max: 10_000 }));

function invoiceCase(price: bigint, quantity: number, rate: number) {
  const values = { ...invoiceTemplate.defaults, unitPrice: decimal(price), quantity: decimal(BigInt(quantity), 3), taxRatePct: decimal(BigInt(rate)) };
  const subtotal = roundNearestMinorUnit(price * BigInt(quantity), 1_000n);
  const tax = roundNearestMinorUnit(subtotal * BigInt(rate), 10_000n);
  const total = subtotal + tax;
  const request = buildP2RequestForBuiltin(invoiceTemplate, values, { mode: 'hidden' });
  if (request.kind !== 'commercial') throw new Error('Expected the built-in commercial invoice');
  return { values, request, subtotal, tax, total };
}

export function exactInvoiceProperty() {
  const seen = new Set<string>();
  return fc.asyncProperty(serials, invoiceQuantities, invoiceRates, fc.constantFrom('line-tie', 'tax-tie', 'arbitrary'),
    async (price, quantity, rate, mode) => {
      // An odd price yields an exact half cent at quantity 1.500, or at 50% tax on one unit.
      const oddPrice = 2n * BigInt(price) + 1n;
      const { values, request, subtotal, tax, total } = mode === 'line-tie' ? invoiceCase(oddPrice, 1_500, rate)
        : mode === 'tax-tie' ? invoiceCase(oddPrice, 1_000, 5_000) : invoiceCase(BigInt(price), quantity, rate);
      distinct(seen, request.input);
      const expected = { subtotal: Number(subtotal) / 100, taxAmount: Number(tax) / 100, total: Number(total) / 100 };
      expect(computeTemplateSummary(invoiceTemplate, values)).toMatchObject(expected);
      expect(computeTemplateSummary(invoiceTemplate, values, undefined, planCommercialDocument)).toMatchObject(expected);
      const plan = planCommercialDocument(request.templateId, request.input);
      expect(plan.rows[0]!.amount).toBe(`$${decimal(subtotal)}`);
      expect(Object.fromEntries(plan.totals.map(({ key: name, value }) => [name, value])))
        .toMatchObject({ subtotal: `$${decimal(subtotal)}`, tax: `$${decimal(tax)}`, total: `$${decimal(total)}` });
      expect(computeTemplateSummary(invoiceTemplate, { ...values, quantity: '0' }))
        .toMatchObject({ invalidField: 'quantity', invalidCode: 'invalid-quantity' });
    });
}

export function invoicePdfProperty() {
  const seen = new Set<string>();
  return fc.asyncProperty(serials, invoiceQuantities, invoiceRates, async (price, quantity, rate) => {
    // Odd prices multiplied by 1.500 always land on the half-cent line boundary.
    const scenario = invoiceCase(2n * BigInt(price % 45_000) + 1n, price % 2 === 0 ? 1_500 : quantity, rate);
    const { request, values, subtotal, tax, total } = scenario;
    distinct(seen, request.input);
    const artifact = await createP2PdfDownload(request);
    const doc = await PDFDocument.load(artifact.bytes);
    const text = asciiPaint(pageOperators(doc));
    expect(text.slice(text.indexOf('Subtotal'), text.indexOf('Total') + 2)).toEqual([
      'Subtotal', `$${decimal(subtotal)}`, 'Tax rate', expect.stringMatching(/%$/u), 'Tax', `$${decimal(tax)}`, 'Total', `$${decimal(total)}`,
    ]);
    expect(computeTemplateSummary(invoiceTemplate, values).total).toBe(Number(total) / 100);
  });
}

function actualText(program: string) {
  return [...program.matchAll(/\/ActualText <([0-9a-f]+)>/giu)].map(([, hex]) => PDFHexString.of(hex!).decodeText());
}

export async function mixedCjkPdfProperty() {
  const fonts = await loadFonts();
  const cjk = await readFile('public/fonts/NotoSansSC-Subset-Regular.ttf');
  const originalCjk = fontkit.create(cjk);
  const fixture = await monochromeFixture();
  const seen = new Set<string>();
  return fc.asyncProperty(serials, fc.constantFrom('张三', '王小明', '华星', '培训', '贸易'),
    fc.constantFrom('مُحَمَّد', 'سَالِم', 'نُور', 'العَرَبِيَّة'), fc.boolean(), async (serial, han, arabic, hanFirst) => {
      const latin = `X${serial}`;
      const mixed = hanFirst ? `${han} ${arabic} ${latin}` : `${arabic} ${han} ${latin}`;
      distinct(seen, mixed);
      const loadCjkFont = vi.fn(async () => cjk);
      const options = { fonts, loadCjkFont };
      const plainText = hanFirst ? `${arabic} ${latin}` : latin;
      const plain = await createP2PdfDownload({ kind: 'custom', input: { bytes: fixture, values: { Name: plainText } } }, options);
      expect(loadCjkFont).not.toHaveBeenCalled();
      const plainDoc = await PDFDocument.load(plain.bytes);
      const plainOperators = pdfOperators(textWidgetStream(plainDoc, 'Name'));
      expect(actualText(plainOperators)).toEqual([plainText]);
      expect(plainOperators).not.toContain('/ArabiFormCustom');
      const output = await createP2PdfDownload({ kind: 'custom', input: { bytes: fixture, values: { Name: mixed } } }, options);
      expect(loadCjkFont).toHaveBeenCalledTimes(1);
      const doc = await PDFDocument.load(output.bytes);
      expect(doc.getForm().getTextField('Name').getText()).toBe(mixed);
      const appearance = textWidgetStream(doc, 'Name');
      const operators = pdfOperators(appearance);
      expect(actualText(operators)).toEqual([mixed]);
      const resources = appearance.dict.lookup(key('Resources'), PDFDict).lookup(key('Font'), PDFDict);
      const painted = new Map<string, { face: ReturnType<typeof fontkit.create>; glyphs: number[] }>();
      let current: { face: ReturnType<typeof fontkit.create>; glyphs: number[] } | undefined;
      for (const line of operators.split('\n')) {
        const [, font] = /^\/(\S+) [\d.]+ Tf$/u.exec(line) ?? [];
        if (font) {
          if (!painted.has(font)) {
            const cid = resources.lookup(key(font), PDFDict).lookup(key('DescendantFonts'), PDFArray).lookup(0, PDFDict);
            expect(cid.lookup(key('CIDToGIDMap'))).toBe(key('Identity'));
            const program = cid.lookup(key('FontDescriptor'), PDFDict).lookup(key('FontFile2'));
            if (!(program instanceof PDFRawStream)) throw new Error(`Missing embedded font program for ${font}`);
            painted.set(font, { face: fontkit.create(decodePDFRawStream(program).decode()), glyphs: [] });
          }
          current = painted.get(font);
        }
        const [, hex] = /^<([0-9a-f]{4})> Tj$/iu.exec(line) ?? [];
        if (!hex) continue;
        const glyphId = Number.parseInt(hex, 16);
        expect(glyphId).toBeGreaterThan(0);
        expect(glyphId).toBeLessThan(current!.face.numGlyphs);
        const { minX, maxX, minY, maxY } = current!.face.getGlyph(glyphId).bbox;
        expect(maxX).toBeGreaterThan(minX);
        expect(maxY).toBeGreaterThan(minY);
        current!.glyphs.push(glyphId);
      }
      expect([...painted.keys()].map((font) => font.replace(/-\d+$/u, '')).sort())
        .toEqual(['ArabiFormCustom', 'ArabiFormNaskh', 'ArabiFormSans']);
      const cjkPaint = [...painted.entries()].find(([font]) => font.startsWith('ArabiFormCustom'))![1];
      expect(cjkPaint.glyphs.map((id) => cjkPaint.face.getGlyph(id).path.toSVG()).sort()).toEqual(
        [...han].map((symbol) => originalCjk.glyphForCodePoint(symbol.codePointAt(0)!).path.toSVG()).sort(),
      );
    });
}

export async function rotatedFlattenProperty() {
  const fonts = await loadFonts();
  const fixtures = await Promise.all([0, 90, 180, 270].map((rotation) => monochromeFixture({ rotation })));
  const seen = new Set<string>();
  return fc.asyncProperty(serials, fc.integer({ min: 0, max: 3 }), fc.constantFrom('Ali', 'سالم', 'مُحَمَّد'),
    async (serial, quarterTurns, name) => {
      const first = { Name: `${name} ${serial}`, ID: `000${serial}` };
      const second = { Name: `${name} ${serial + 1}`, ID: `001${serial}` };
      distinct(seen, { first, second, quarterTurns });
      const records = [first, second].map((values, index) => ({
        kind: 'custom' as const, input: { bytes: fixtures[(quarterTurns + index) % fixtures.length]!, values },
      }));
      const merged = await createP2MergedPdf(records, { fonts });
      const doc = await PDFDocument.load(merged.bytes);
      expect(doc.getPageCount()).toBe(2);
      expect(doc.catalog.has(key('AcroForm'))).toBe(false);
      expect(doc.context.enumerateIndirectObjects().some(([, object]) => object instanceof PDFDict
        && object.get(key('Subtype')) === key('Widget'))).toBe(false);
      for (const [index, page] of doc.getPages().entries()) {
        expect(page.getRotation().angle).toBe((quarterTurns + index) % fixtures.length * 90);
        expect(page.getCropBox()).toEqual({ x: 8, y: 10, width: 384, height: 500 });
        const annotations = page.node.Annots()?.asArray() ?? [];
        expect(annotations.some((entry) => doc.context.lookup(entry, PDFDict).get(key('Subtype')) === key('Widget'))).toBe(false);
        const xobjects = page.node.Resources()!.lookup(key('XObject'), PDFDict);
        const texts = [...pageOperators(doc, index).matchAll(/\/([^\s]+) Do/gu)].flatMap(([, symbol]) => {
          const stream = xobjects.lookup(key(symbol!));
          return stream instanceof PDFRawStream ? actualText(pdfOperators(stream)) : [];
        });
        expect(texts.sort()).toEqual(Object.values(index === 0 ? first : second).sort());
      }
    });
}
