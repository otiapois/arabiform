import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import {
  COMMERCIAL_TEMPLATE_IDS, MENA_STARTER_IDS, P2_TEMPLATES, P2_MENA_TEMPLATE_IDS,
  buildCommercialPdf, createP2PdfDownload, createP2ZipDownload, displayToSource, inspectCustomTemplate,
  numberToChineseRmb, numberToEnglishWords, planCommercialDocument, sourceToDisplay, type CommercialPdfInput,
  type CommercialTemplateId,
} from '../../src/core/commercial';

const minimal = {
  'en-invoice': { lineItems: [{ description: 'Workshop supplies', unitPrice: '3175.20' }] },
  'en-receipt': { clientOrEmployee: 'Alex Morgan', amount: '3175.20' },
  'en-quotation': { lineItems: [{ description: 'Workshop supplies', unitPrice: '3175.20' }] },
  'en-payslip': { clientOrEmployee: 'Alex Morgan', baseSalary: '3175.20' },
  'zh-quotation': { lineItems: [{ description: '精密零件', unitPrice: '14464.00' }] },
  'zh-receipt': { clientOrEmployee: '张三', amount: '14464.00' },
  'zh-payslip': { clientOrEmployee: '张三', baseSalary: '14464.00' },
  'zh-certificate': { clientOrEmployee: '张三', position: '工程师' },
} satisfies Partial<Record<CommercialTemplateId, CommercialPdfInput>>;

async function localFonts() {
  const [arabic, latin] = await Promise.all([
    readFile('public/fonts/NotoNaskhArabic-Regular.ttf'),
    readFile('public/fonts/NotoSans-Regular.ttf'),
  ]);
  return { arabic, latin };
}

describe('commercial amounts', () => {
  it('converts exact English minor fractions and singular currency units', () => {
    expect(numberToEnglishWords('3175.20', 'USD')).toBe('Three thousand one hundred seventy-five US dollars and 20/100');
    expect(numberToEnglishWords('0001.01', ' usd ')).toBe('One US dollar and 01/100');
    expect(numberToEnglishWords('0.1', 'AED')).toBe('Zero UAE dirhams and 10/100');
    expect(numberToEnglishWords('900001001011.99', 'SAR')).toBe(
      'Nine hundred billion one million one thousand eleven Saudi riyals and 99/100');
    expect(() => numberToEnglishWords('10.00', 'GBP1')).toThrow('invalid-currency');
  });

  it.each([
    ['14464.00', '人民币壹万肆仟肆佰陆拾肆元整'], ['1250.05', '人民币壹仟贰佰伍拾元零伍分'],
    ['0.00', '人民币零元整'], ['0.05', '人民币伍分'], ['0.50', '人民币伍角'],
    ['1640.09', '人民币壹仟陆佰肆拾元零玖分'], ['100010001.10', '人民币壹亿零壹万零壹元壹角'],
    ['100100001.01', '人民币壹亿零壹拾万零壹元零壹分'],
  ])('writes %s in Simplified Chinese without adjacent zeros or unnecessary suffixes', (input, expected) => {
    expect(numberToChineseRmb(input)).toBe(expected);
  });

  it.each(['-0.00', '-1', 'NaN', '1e3', '1,234.00', '1.001', '', '1000000000000.00'])('rejects invalid money input %j', (input) => {
    expect(() => numberToEnglishWords(input, 'USD')).toThrow();
    expect(() => numberToChineseRmb(input)).toThrow();
  });
});

describe('commercial templates', () => {
  it.each(Object.keys(minimal) as Array<keyof typeof minimal>)('keeps exactly two required fields and discards blanks for %s', (id) => {
    const input = minimal[id];
    const plan = planCommercialDocument(id, input);
    const blanks = planCommercialDocument(id, { ...input, companyName: '', notes: '  ', taxId: '', signerRight: '',
      taxRatePct: '0.00', allowances: [{ description: 'Never prints', amount: '0' }], deductions: [{ amount: '' }] });
    expect(plan.definition.requiredFields).toHaveLength(2);
    expect(blanks).toEqual(plan);
    expect(plan.signatureFields).toEqual([]);
    expect(plan.filename).toMatch(/\.pdf$/);
    expect(() => planCommercialDocument(id, {})).toThrow('required-field');
  });

  it('uses integer arithmetic and rounds line extensions and the tax once at their respective boundaries', () => {
    const plan = planCommercialDocument('en-invoice', {
      lineItems: [{ description: 'Time', quantity: '0.500', unitPrice: '0.03' }],
      taxRatePct: 25,
    });
    expect(plan.rows[0]).toMatchObject({ quantity: '0.5', unitPrice: '$0.03', amount: '$0.02' });
    expect(plan.totals.map(({ value }) => value)).toEqual(['$0.02', '25%', '$0.01', '$0.03']);
    expect(plan.amountInWords).toBe('Zero US dollars and 03/100');
    expect(() => planCommercialDocument('en-payslip', { ...minimal['en-payslip'], deductions: [{ amount: '3175.21' }] }))
      .toThrow('negative-net-pay');
  });

  it('validates language and requires the Chinese font only for Chinese output', async () => {
    const loadCjkFont = vi.fn(async () => new Uint8Array());
    await expect(buildCommercialPdf('en-receipt', { ...minimal['en-receipt'], notes: 'مرحبا' }, { loadCjkFont }))
      .rejects.toMatchObject({ code: 'invalid-text', field: 'notes' });
    await expect(buildCommercialPdf('en-receipt', { ...minimal['en-receipt'], notes: '中' }, { loadCjkFont }))
      .rejects.toMatchObject({ code: 'invalid-text', field: 'notes' });
    await expect(buildCommercialPdf('zh-receipt', { ...minimal['zh-receipt'], notes: '١٢٣' }))
      .rejects.toMatchObject({ code: 'invalid-text', field: 'notes' });
    await expect(buildCommercialPdf('en-receipt', minimal['en-receipt'], { loadCjkFont })).resolves.toMatchObject({ mimeType: 'application/pdf' });
    expect(loadCjkFont).not.toHaveBeenCalled();
    await expect(buildCommercialPdf('zh-receipt', minimal['zh-receipt'])).rejects.toMatchObject({ code: 'missing-cjk-font' });
    await expect(buildCommercialPdf('zh-receipt', minimal['zh-receipt'], { loadCjkFont }))
      .rejects.toMatchObject({ code: 'invalid-cjk-font' });
    expect(loadCjkFont).toHaveBeenCalledTimes(1);
  });

  it('compacts hidden footer sections, repeats table headers across pages and keeps drawn blocks inside A4', async () => {
    const item = { description: 'Calibrated fitting and final assembly', unitPrice: '9.01' };
    const [full, bare, long] = await Promise.all([
      buildCommercialPdf('en-invoice', { lineItems: [item], companyName: 'Workshop Ltd.', notes: 'Please retain this invoice',
        docNo: 'INV-001', taxRatePct: '10', signerRight: 'Alex Morgan', stamp: { mode: 'blank-slot' } }),
      buildCommercialPdf('en-invoice', { lineItems: [item], taxRatePct: '0', stamp: { mode: 'image' } }),
      buildCommercialPdf('en-invoice', { lineItems: Array.from({ length: 64 }, () => item) }),
    ]);
    const fullElements = full.layout.pages[0]!.elements;
    const bareElements = bare.layout.pages[0]!.elements;
    expect(fullElements.map(({ key }) => key)).toEqual(expect.arrayContaining(['companyName', 'taxRatePct', 'stamp', 'signerRight']));
    expect(bareElements.map(({ key }) => key)).not.toEqual(expect.arrayContaining(['taxRatePct']));
    expect(bareElements.some(({ key }) => ['amountInWords', 'total'].includes(key))).toBe(true);
    expect(bareElements.some(({ key }) => ['companyName', 'stamp', 'signerRight'].includes(key))).toBe(false);
    expect(bareElements.find(({ key }) => key === 'total')!.bounds.y).toBeGreaterThan(
      fullElements.find(({ key }) => key === 'total')!.bounds.y);
    expect(full.filename).toBe('Invoice-INV-001.pdf');
    const doc = await PDFDocument.load(long.bytes);
    expect(doc.getPageCount()).toBe(long.layout.pages.length);
    expect(doc.getPageCount()).toBeGreaterThan(1);
    expect(doc.getPage(0).getSize()).toEqual({ width: 595.28, height: 841.89 });
    expect(long.layout.pages[1]!.elements.some(({ key }) => key === 'itemHeader')).toBe(true);
    for (const page of long.layout.pages) {
      for (const { bounds: { x, y, width, height } } of page.elements) {
        expect(x).toBeGreaterThan(0);
        expect(y).toBeGreaterThan(0);
        expect(x + width).toBeLessThan(595.28);
        expect(y + height).toBeLessThan(841.89);
      }
    }
  });
});

describe('P2 downloads', () => {
  it('lists all twelve priority templates without removing the ten legacy IDs and archives distinct actual PDFs', async () => {
    expect(new Set(P2_TEMPLATES.map(({ id }) => id))).toEqual(new Set([...P2_MENA_TEMPLATE_IDS, ...COMMERCIAL_TEMPLATE_IDS]));
    expect(MENA_STARTER_IDS).toHaveLength(10);
    const request = { kind: 'commercial', templateId: 'en-receipt', input: { ...minimal['en-receipt'], docNo: '0007' } } as const;
    const result = await createP2ZipDownload([request, request]);
    const files = unzipSync(result.bytes);
    expect(result.mimeType).toBe('application/zip');
    expect(Object.keys(files)).toEqual(['Receipt-0007.pdf', 'Receipt-0007-2.pdf']);
    for (const bytes of Object.values(files)) expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });

  it('roundtrips custom display geometry, authors a form on a flat source and fills exact values', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([400, 500]);
    page.setCropBox(20, 30, 300, 420);
    const bytes = await doc.save();
    const source = await inspectCustomTemplate(bytes);
    expect(source.kind).toBe('flat');
    if (source.kind !== 'flat') throw new Error('expected flat source');
    const frame = source.metadata.pages[0]!;
    const rect = [60, 310, 160, 28] as const;
    const roundtripped = displayToSource(sourceToDisplay(rect, frame), frame);
    roundtripped.forEach((value, index) => expect(value).toBeCloseTo(rect[index]!));
    const result = await createP2PdfDownload({ kind: 'custom', input: { bytes, filename: 'Staff.pdf',
      fields: [{ name: 'EmployeeID', kind: 'text', rectPdf: rect, pageIndex: 0 }], values: { EmployeeID: '00123' } } },
    { loadFonts: localFonts });
    const filled = await PDFDocument.load(result.bytes);
    expect(filled.getForm().getTextField('EmployeeID').getText()).toBe('00123');
    expect(result.filename).toBe('Staff.pdf');
    expect((await inspectCustomTemplate(result.bytes)).kind).toBe('editable');
  });

  it('fills native Arabic starter fields and attaches a real default stamp slot without changing the legacy file', async () => {
    const fonts = await localFonts();
    const values = { PartyName: 'مريم ياسين', Amount: '150.05', VoucherNo: '00123' };
    const editable = await createP2PdfDownload({ kind: 'mena', templateId: 'receipt-voucher', input: { values, stamp: { mode: 'hidden' } } }, { fonts });
    const withSlot = await createP2PdfDownload({ kind: 'mena', templateId: 'receipt-voucher', input: { values } }, { fonts });
    const native = await PDFDocument.load(editable.bytes);
    const stamped = await PDFDocument.load(withSlot.bytes);
    expect(native.getForm().getTextField('PartyName').getText()).toBe(values.PartyName);
    expect(native.getForm().getTextField('VoucherNo').getText()).toBe('00123');
    expect(native.getForm().getTextField('Tafqeet').getText()).toContain('ريال');
    expect(stamped.getPageCount()).toBe(native.getPageCount() + 1);
    expect(stamped.getPage(1).node.Contents()).toBeDefined();
  }, 15_000);
});
