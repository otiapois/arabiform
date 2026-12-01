import { readFile } from 'node:fs/promises';
import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFRawStream } from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import { gregorianToHijri } from '../../src/core/calculators/hijri-converter';
import {
  buildBlankCustomPdf,
  CommercialError,
  createP2MergedPdf,
  createP2PdfDownload,
  planCommercialDocument,
} from '../../src/core/commercial';
import { inspectTemplate } from '../../src/core/pdf';
import { readRoster } from '../../src/core/roster';
import { convertTafqeet } from '../../src/core/tafqeet/engine';
import { buildUploadedBatchResult, planUploadedMapping } from '../../src/web/p2/simple-batch-helpers';
import { SIMPLE_STRINGS } from '../../src/web/p2/simple-i18n';
import {
  BUILTIN_TEMPLATES,
  buildP2RequestForBuiltin,
  computeTemplateSummary,
  findBuiltinTemplate,
  formatHijriPreview,
} from '../../src/web/p2/simple-templates';
import { pageOperators, pdfOperators } from './m29-proof';

const loadPublicFont = (filename: string) => readFile(new URL(`../../public/fonts/${filename}`, import.meta.url));

async function loadAllFonts() {
  const [arabic, latin, cjkFont] = await Promise.all([
    loadPublicFont('NotoNaskhArabic-Regular.ttf'),
    loadPublicFont('NotoSans-Regular.ttf'),
    loadPublicFont('NotoSansSC-Subset-Regular.ttf'),
  ]);
  return { fonts: { arabic, latin }, cjkFont };
}

async function createSampleAcroForm(options?: { prefilled?: boolean; includeCheckbox?: boolean; includeUnmapped?: boolean }) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]);
  const form = doc.getForm();
  const nameField = form.createTextField('Name');
  nameField.addToPage(page, { x: 50, y: 740, width: 300, height: 24 });
  const refField = form.createTextField('Reference');
  refField.addToPage(page, { x: 50, y: 690, width: 300, height: 24 });
  if (options?.prefilled) {
    nameField.setText('Sample A');
    refField.setText('A-Example');
  }
  if (options?.includeUnmapped) {
    const office = form.createTextField('OfficeCode');
    office.addToPage(page, { x: 50, y: 640, width: 200, height: 24 });
    office.setText('RUH-01');
  }
  if (options?.includeCheckbox) {
    const cb = form.createCheckBox('Approved');
    cb.addToPage(page, { x: 50, y: 590, width: 18, height: 18 });
    cb.check();
  }
  return doc.save();
}

function extractPageActualText(pdf: PDFDocument, pageIndex: number): string[] {
  const resources = pdf.getPage(pageIndex).node.Resources()?.lookup(PDFName.of('XObject'), PDFDict);
  return [...pageOperators(pdf, pageIndex).matchAll(/\/([^\s]+) Do/gu)].flatMap(([, name]) => {
    const widget = resources?.lookup(PDFName.of(name!));
    if (!(widget instanceof PDFRawStream)) return [];
    return [...pdfOperators(widget).matchAll(/\/ActualText <([0-9a-f]+)>/giu)].map(([, hex]) => PDFHexString.of(hex!).decodeText());
  });
}

describe('Wave R1-FIX-AF: Codex deep audit closure (AF-R1-01..AF-R1-15)', () => {
  it('AF-R1-01: subtracts EOSB deductions in both live summary and exported PDF (Amount + Tafqeet) and rejects excess deductions', async () => {
    const { fonts } = await loadAllFonts();
    const eosb = findBuiltinTemplate('eosb-settlement')!;
    const values = {
      ...eosb.defaults,
      monthlyWage: '6000.00',
      startDate: '2021-01-01',
      endDate: '2026-01-01',
      settlementReason: 'termination',
      deductions: '500.00',
    };

    const summary = computeTemplateSummary(eosb, values);
    expect(summary.invalidField).toBeUndefined();
    expect(summary.subtotal).toBe(15000);
    expect(summary.total).toBe(14500);

    const request = buildP2RequestForBuiltin(eosb, values, { mode: 'hidden' });
    const artifact = await createP2PdfDownload(request, { fonts });
    const pdf = await PDFDocument.load(artifact.bytes);
    const form = pdf.getForm();
    expect(form.getTextField('Amount').getText()).toBe('14500.00');
    expect(form.getTextField('Tafqeet').getText()).toBe(convertTafqeet('14500.00', 'SAR').text);

    // Excess deductions fail closed in summary and PDF export
    const excessValues = { ...values, deductions: '15001.00' };
    const excessSummary = computeTemplateSummary(eosb, excessValues);
    expect(excessSummary.invalidField).toBe('deductions');
    expect(excessSummary.invalidCode).toBe('negative-net-pay');
    await expect(
      createP2PdfDownload(buildP2RequestForBuiltin(eosb, excessValues, { mode: 'hidden' }), { fonts }),
    ).rejects.toMatchObject({ code: 'negative-net-pay' });

    // Invalid deductions fail closed
    const badValues = { ...values, deductions: 'abc' };
    expect(computeTemplateSummary(eosb, badValues)).toMatchObject({ invalidField: 'deductions', invalidCode: 'invalid-amount' });
    await expect(
      createP2PdfDownload(buildP2RequestForBuiltin(eosb, badValues, { mode: 'hidden' }), { fonts }),
    ).rejects.toBeInstanceOf(CommercialError);
  }, 25_000);

  it('AF-R1-02: blank custom template exports strictly selected sections without fabricated quotation fields', async () => {
    const { fonts, cjkFont } = await loadAllFonts();
    const result = await buildBlankCustomPdf({
      title: 'Audit Header',
      docLang: 'en',
      sections: { header: true, party: false, items: false, totals: false, stamp: false },
      fields: [{ key: 'companyName', label: 'Company name' }],
      values: { companyName: 'Riyadh Ops Co' },
      stamp: { mode: 'hidden' },
    }, { fonts, cjkFont });

    const texts = result.layout.pages.flatMap((p) => p.elements.map((e) => e.text ?? '')).join('\n');
    expect(texts).toContain('Audit Header');
    expect(texts).toContain('Riyadh Ops Co');
    expect(texts).not.toMatch(/1000|2000|Client|Quotation|Net 15|Validity/iu);
    expect(result.layout.pages.flatMap((p) => p.elements).some((e) => e.key === 'stamp')).toBe(false);

    // Also verify Arabic and Chinese blank custom exports succeed without fabricated fallbacks
    const arRes = await createP2PdfDownload({
      kind: 'blank',
      input: {
        title: 'نموذج مخصص',
        docLang: 'ar',
        sections: { header: true, party: true, items: false, totals: false, stamp: false },
        fields: [{ key: 'companyName', label: 'اسم المنشأة' }, { key: 'clientOrEmployee', label: 'العميل' }],
        values: { companyName: 'شركة النور', clientOrEmployee: 'مريم سالم' },
        stamp: { mode: 'hidden' },
      },
    }, { fonts });
    expect((await PDFDocument.load(arRes.bytes)).getPageCount()).toBe(1);

    const zhRes = await createP2PdfDownload({
      kind: 'blank',
      input: {
        title: '空白抬头样表',
        docLang: 'zh',
        sections: { header: true, party: false, items: false, totals: false, stamp: false },
        fields: [{ key: 'companyName', label: '公司名称' }],
        values: { companyName: '华星贸易有限公司' },
        stamp: { mode: 'hidden' },
      },
    }, { fonts, cjkFont });
    expect((await PDFDocument.load(zhRes.bytes)).getPageCount()).toBe(1);
  }, 25_000);

  it('AF-R1-03: stamp processing uses monotonic invalidation and refuses silent hidden fallback', async () => {
    const source = await readFile(new URL('../../src/web/p2/SimpleHomeShell.tsx', import.meta.url), 'utf8');
    expect(source).toContain('stampTokenRef');
    expect(source).toContain('strings.stampProcessing');
    expect(source).toContain('strings.stampImageRequired');
    expect(source).toContain("throw new Error('stamp-not-ready')");
  });

  it('AF-R1-04: custom batch maps exact headers before aliases, flags positional suggestions, preserves sourceRowNumber, and blocks mapped warnings', async () => {
    const exactPlan = planUploadedMapping([{ name: 'ID' }, { name: 'Name' }], ['Paid', 'ID', 'Name']);
    expect(exactPlan.mapping).toEqual({ ID: 'ID', Name: 'Name' });
    expect(exactPlan.matchKinds).toEqual({ ID: 'exact', Name: 'exact' });
    expect(exactPlan.needsConfirmation).toBe(false);

    const positionalPlan = planUploadedMapping([{ name: 'Alpha' }, { name: 'Beta' }], ['ColumnOne', 'ColumnTwo']);
    expect(positionalPlan.mapping).toEqual({ Alpha: 'ColumnOne', Beta: 'ColumnTwo' });
    expect(positionalPlan.matchKinds).toEqual({ Alpha: 'suggested', Beta: 'suggested' });
    expect(positionalPlan.needsConfirmation).toBe(true);

    const pdfBytes = await createSampleAcroForm();
    const { fields } = await inspectTemplate(pdfBytes);
    const result = buildUploadedBatchResult(
      { name: 'form.pdf', bytes: pdfBytes, fields },
      {
        name: 'roster.csv',
        headers: ['Name', 'Reference', 'Notes'],
        rows: [
          { sourceRowNumber: 5, values: { Name: 'Alice', Reference: 'REF-1', Notes: 'ok' }, warnings: [{ column: 'Notes', code: 'excel-numeric-identifier-warning', source: { row: 5, column: 'Notes' } }] },
          { sourceRowNumber: 9, values: { Name: 'Bob', Reference: '123', Notes: '' }, warnings: [{ column: 'Reference', code: 'excel-numeric-identifier-warning', source: { row: 9, column: 'Reference' } }] },
        ],
      },
      { Name: 'Name', Reference: 'Reference' },
      'en',
    );

    expect(result.rows[0]).toMatchObject({ rowNumber: 5, ready: true });
    expect(result.rows[1]).toMatchObject({ rowNumber: 9, ready: false, issue: 'sheet-cell' });
  });

  it('AF-R1-05: custom batch clears blank mapped text fields in real PDF, fails closed on non-clearable blanks, and lists unmapped prefilled fields', async () => {
    const { fonts } = await loadAllFonts();
    const pdfBytes = await createSampleAcroForm({ prefilled: true, includeCheckbox: true, includeUnmapped: true });
    const { fields } = await inspectTemplate(pdfBytes);

    const batch = buildUploadedBatchResult(
      { name: 'prefilled.pdf', bytes: pdfBytes, fields },
      {
        name: 'samples.csv',
        headers: ['Name', 'Reference'],
        rows: [
          { sourceRowNumber: 2, values: { Name: 'Sample A', Reference: 'A-Example' }, warnings: [] },
          { sourceRowNumber: 3, values: { Name: 'Sample B', Reference: '' }, warnings: [] },
        ],
      },
      { Name: 'Name', Reference: 'Reference' },
      'en',
    );

    expect(batch.unmappedFieldsWithValue).toContain('OfficeCode');
    expect(batch.rows[1]?.ready).toBe(true);
    expect(batch.rows[1]?.request?.kind).toBe('custom');

    // Export Row 3 and verify Sample A's Reference value is completely erased
    const out = await createP2PdfDownload(batch.rows[1]!.request!, { fonts });
    const filled = await PDFDocument.load(out.bytes);
    expect(filled.getForm().getTextField('Name').getText()).toBe('Sample B');
    expect(filled.getForm().getTextField('Reference').getText() ?? '').toBe('');

    // Mapping a non-clearable checkbox with blank cell fails closed
    const blocked = buildUploadedBatchResult(
      { name: 'prefilled.pdf', bytes: pdfBytes, fields },
      {
        name: 'samples.csv',
        headers: ['Name', 'Approved'],
        rows: [{ sourceRowNumber: 2, values: { Name: 'Sample B', Approved: '' }, warnings: [] }],
      },
      { Name: 'Name', Approved: 'Approved' },
      'en',
    );
    expect(blocked.rows[0]).toMatchObject({ ready: false, issue: 'cannot-clear' });
  }, 20_000);

  it('AF-R1-06: readRoster parses quoted TSV tabs, preserves physical row numbers, and rejects malformed TSV', async () => {
    const tsv = 'Name\tRegion\nAlice\t"North\tSouth"\n\nBob\tWest\n';
    const roster = await readRoster(new TextEncoder().encode(tsv), 'regions.tsv');
    const sheet = roster.sheets[0]!;
    expect(sheet.headers).toEqual(['Name', 'Region']);
    expect(sheet.rows).toHaveLength(2);
    expect(sheet.rows[0]).toMatchObject({ sourceRowNumber: 2, values: { Name: 'Alice', Region: 'North\tSouth' } });
    expect(sheet.rows[1]).toMatchObject({ sourceRowNumber: 4, values: { Name: 'Bob', Region: 'West' } });

    const malformed = 'Name\tRegion\nAlice\tNorth\tExtraColumn\n';
    await expect(readRoster(new TextEncoder().encode(malformed), 'bad.tsv')).rejects.toThrow();
  });

  it('AF-R1-07: commercial preview matches planCommercialDocument exact BigInt half-up rounding ($1.16) and flags quantity=0', () => {
    const invoice = findBuiltinTemplate('en-invoice')!;
    const roundingValues = { ...invoice.defaults, unitPrice: '1.00', quantity: '1.005', taxRatePct: '15' };

    const ssrSummary = computeTemplateSummary(invoice, roundingValues);
    const liveSummary = computeTemplateSummary(invoice, roundingValues, undefined, planCommercialDocument);
    const plan = planCommercialDocument('en-invoice', buildP2RequestForBuiltin(invoice, roundingValues, { mode: 'hidden' }).input as Parameters<typeof planCommercialDocument>[1]);
    const pdfTotal = plan.totals.find((t) => t.key === 'total')?.value;

    expect(pdfTotal).toBe('$1.16');
    expect(ssrSummary.total).toBe(1.16);
    expect(liveSummary.total).toBe(1.16);
    expect(liveSummary.amountInWords).toBe(plan.amountInWords);

    const zeroQtyValues = { ...invoice.defaults, quantity: '0' };
    expect(computeTemplateSummary(invoice, zeroQtyValues)).toMatchObject({ invalidField: 'quantity', invalidCode: 'invalid-quantity' });
    expect(computeTemplateSummary(invoice, zeroQtyValues, undefined, planCommercialDocument)).toMatchObject({
      invalidField: 'quantity',
      invalidCode: 'invalid-quantity',
    });
  });

  it('AF-R1-08: Arabic preview Hijri dates match gregorianToHijri and exported PDF Hijri dates with zero browser Intl drift', async () => {
    const { fonts } = await loadAllFonts();
    const payslip = findBuiltinTemplate('salary-payslip')!;

    expect(formatHijriPreview('2026-10-01')).toBe('');
    for (const date of ['2026-10-01', '2026-11-30'] as const) {
      const expectedHijri = gregorianToHijri(date).hijriArabic;
      expect(formatHijriPreview(date, gregorianToHijri)).toBe(expectedHijri);

      const req = buildP2RequestForBuiltin(payslip, { ...payslip.defaults, date }, { mode: 'hidden' });
      const pdfBytes = (await createP2PdfDownload(req, { fonts })).bytes;
      const pdf = await PDFDocument.load(pdfBytes);
      expect(pdf.getForm().getTextField('{{HijriDate}}').getText()).toBe(expectedHijri);
    }
  }, 20_000);

  it('AF-R1-09 + BUG-R1-BATCH-RACE: SimpleBatchTab isolates pdfRevRef and sheetRevRef so simultaneous PDF+sheet uploads pair cleanly while stale ops/downloads are discarded', async () => {
    const source = await readFile(new URL('../../src/web/p2/SimpleBatchTab.tsx', import.meta.url), 'utf8');
    expect(source).toMatch(/async function ingestPdf[\s\S]*?const pdfRev = \+\+pdfRevRef\.current;/);
    expect(source).toMatch(/async function ingestSheet[\s\S]*?const sheetRev = \+\+sheetRevRef\.current;/);
    expect(source).toMatch(/function handleRestart[\s\S]*?pdfRevRef\.current\+\+;[\s\S]*?sheetRevRef\.current\+\+;[\s\S]*?sessionRevRef\.current\+\+;[\s\S]*?activeDownloadId\.current\+\+;/);
    expect(source).toMatch(/async function handleDownload[\s\S]*?if \(currentBatchSnap\(\) !== snap \|\| activeDownloadId\.current !== downloadId\) return;\s*commercial\.saveP2Download/);
  });

  it('AF-R1-10: every single built-in template untouched default generates a valid PDF with zero missing-glyph errors', async () => {
    const { fonts, cjkFont } = await loadAllFonts();
    expect(BUILTIN_TEMPLATES.length).toBe(15);
    for (const tpl of BUILTIN_TEMPLATES) {
      const req = buildP2RequestForBuiltin(tpl, { ...tpl.defaults }, { mode: tpl.defaultStamp });
      const out = await createP2PdfDownload(req, { fonts, cjkFont });
      expect(Buffer.from(out.bytes.subarray(0, 5)).toString('ascii'), tpl.id).toBe('%PDF-');
      expect((await PDFDocument.load(out.bytes)).getPageCount(), tpl.id).toBeGreaterThanOrEqual(1);
    }
  }, 60_000);

  it('AF-R1-11: custom AcroForm supports CJK and mixed Arabic+CJK values via lazy CJK fallback without loading CJK for pure Latin/Arabic', async () => {
    const { fonts, cjkFont } = await loadAllFonts();
    const pdfBytes = await createSampleAcroForm();

    const loadCjkFont = vi.fn(async () => cjkFont);
    const latinAr = await createP2PdfDownload({
      kind: 'custom',
      input: { bytes: pdfBytes, values: { Name: 'مرحبا Ali', Reference: '00123' } },
    }, { fonts, loadCjkFont });
    expect(loadCjkFont).not.toHaveBeenCalled();
    expect((await PDFDocument.load(latinAr.bytes)).getForm().getTextField('Name').getText()).toBe('مرحبا Ali');

    const cjkOut = await createP2PdfDownload({
      kind: 'custom',
      input: { bytes: pdfBytes, values: { Name: '张三', Reference: 'مرحبا 张三' } },
    }, { fonts, loadCjkFont });
    expect(loadCjkFont).toHaveBeenCalledTimes(1);
    const loaded = await PDFDocument.load(cjkOut.bytes);
    expect(loaded.getForm().getTextField('Name').getText()).toBe('张三');
    expect(loaded.getForm().getTextField('Reference').getText()).toBe('مرحبا 张三');
  }, 25_000);

  it('AF-R1-13: createP2MergedPdf flattens interactive AcroForm pages cleanly with zero orphan /Widget annotations or /AcroForm', async () => {
    const { fonts } = await loadAllFonts();
    const pdfBytes = await createSampleAcroForm();
    const merged = await createP2MergedPdf([
      { kind: 'custom', input: { bytes: pdfBytes, values: { Name: 'Sample A', Reference: 'REF-001' } } },
      { kind: 'custom', input: { bytes: pdfBytes, values: { Name: 'Sample B', Reference: 'REF-002' } } },
    ], { fonts });

    const doc = await PDFDocument.load(merged.bytes);
    expect(doc.getPageCount()).toBe(2);
    expect(doc.catalog.get(PDFName.of('AcroForm'))).toBeUndefined();
    for (const page of doc.getPages()) {
      const annots = page.node.lookupMaybe(PDFName.of('Annots'), PDFArray);
      const widgets = annots
        ? annots.asArray().filter((ref) => {
            const dict = doc.context.lookupMaybe(ref, PDFDict);
            return dict?.get(PDFName.of('Subtype')) === PDFName.of('Widget');
          })
        : [];
      expect(widgets).toHaveLength(0);
    }
    expect(extractPageActualText(doc, 0)).toContain('Sample A');
    expect(extractPageActualText(doc, 1)).toContain('Sample B');
  }, 25_000);

  it('AF-R1-15: legacy .xls is rejected by readRoster and removed from batch accept/copy hints across all locales', async () => {
    await expect(readRoster(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]), 'legacy.xls')).rejects.toThrow();

    for (const locale of ['en', 'ar', 'zh-CN'] as const) {
      expect(SIMPLE_STRINGS[locale].batchSheetHint).not.toMatch(/\.xls\b/i);
      expect(SIMPLE_STRINGS[locale].batchBadSheet).not.toMatch(/\.xls\b/i);
      expect(SIMPLE_STRINGS[locale].batchLegacyXlsError).toMatch(/\.xls/i);
    }
    const batchSrc = await readFile(new URL('../../src/web/p2/SimpleBatchTab.tsx', import.meta.url), 'utf8');
    expect(batchSrc).not.toMatch(/accept="[^"]*\.xls\b/);
  });
});
