import { readFile } from 'node:fs/promises';
import { resolveObjectURL } from 'node:buffer';
import { unzipSync } from 'fflate';
import { PDFDict, PDFDocument, PDFHexString, PDFName, PDFRawStream } from 'pdf-lib';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';
import { calculateSaudiEosb, createEosbSettlementHandoff } from '../../src/core/calculators/saudi-eosb';
import { buildCommercialPdf, createP2PdfDownload, createP2ZipDownload,
  type CommercialPdfInput, type CommercialTemplateId } from '../../src/core/commercial';
import { defaultStampModeForTemplate } from '../../src/core/stamp/embed-stamp';
import { translator } from '../../src/web/labels';
import { SimpleHomeShell } from '../../src/web/p2/SimpleHomeShell';
import { BUILTIN_TEMPLATES, buildP2RequestForBuiltin, computeTemplateSummary, findBuiltinTemplate } from '../../src/web/p2/simple-templates';
import { saveP2Download } from '../../src/web/commercial';
import { downloadScopeChecklist } from '../../src/web/scope-checklist';
import { ScopeChecklist } from '../../src/web/WorkbenchStaticCopy';
import { pageOperators, pdfOperators } from './m29-proof';
import { appreciationSamples, appreciationTemplateIds, commercialSample, p2CommercialTemplates } from './p2-commercial-proof';

async function captureDownload(download: () => void) {
  const click = vi.fn();
  const link = { href: '', download: '', click, remove: vi.fn() };
  vi.stubGlobal('document', { createElement: () => link, body: { append: vi.fn() } });
  vi.stubGlobal('window', { setTimeout: vi.fn() });
  try {
    download();
    expect(click).toHaveBeenCalledTimes(1);
    const blob = resolveObjectURL(link.href);
    if (!blob) throw new Error('Download did not publish a blob');
    return { filename: link.download, mimeType: blob.type, bytes: new Uint8Array(await blob.arrayBuffer()) };
  } finally {
    URL.revokeObjectURL(link.href);
    vi.unstubAllGlobals();
  }
}

const font = (filename: string) => readFile(new URL(`../../public/fonts/${filename}`, import.meta.url));
const blankText = {
  companyName: ' ', taxId: '\t', docNo: '', date: '', dueDate: '', clientOrEmployee: '', address: '', paymentTerms: '',
  paymentMethod: '', description: '', employeeId: '', department: '', position: '', payPeriod: '',
  startDate: '', endDate: '', notes: '', signerLeft: '', signerRight: '',
};

describe('P3 ArabiForm release invariants', () => {
  it('offers actual PDF and ZIP data from the simple home and keeps the scope checklist in the workbench', async () => {
    for (const initialLocale of ['en', 'ar', 'zh-CN'] as const) {
      const html = renderToStaticMarkup(createElement(SimpleHomeShell, { initialLocale, base: '/' }));
      expect(html).toContain('data-simple-home="true"');
      expect(html).toContain('data-testid="p2-download-pdf"');
      expect(html).toContain('data-testid="p2-batch-sample-btn"');
      expect(html).not.toMatch(/arabiform-scope-checklist\.txt|data-scope-checklist|scope checklist/iu);
    }

    const invoice = findBuiltinTemplate('en-invoice')!;
    const request = buildP2RequestForBuiltin(invoice, { ...invoice.defaults }, { mode: invoice.defaultStamp });
    const single = await createP2PdfDownload(request);
    const batch = await createP2ZipDownload([request]);
    const pdf = await captureDownload(() => saveP2Download(single));
    expect(pdf).toMatchObject({ filename: expect.stringMatching(/\.pdf$/u), mimeType: 'application/pdf' });
    expect(Buffer.from(pdf.bytes.subarray(0, 5)).toString('ascii')).toBe('%PDF-');
    expect((await PDFDocument.load(pdf.bytes)).getPageCount()).toBe(1);
    const zip = await captureDownload(() => saveP2Download(batch));
    expect(zip).toMatchObject({ filename: expect.stringMatching(/\.zip$/u), mimeType: 'application/zip' });
    const members = unzipSync(zip.bytes);
    expect(Object.keys(members)).toEqual([pdf.filename]);
    expect((await PDFDocument.load(members[pdf.filename]!)).getPageCount()).toBe(1);

    const advanced = renderToStaticMarkup(createElement(ScopeChecklist, { language: translator(false) }));
    expect(advanced).toContain('data-scope-checklist');
    const checklist = await captureDownload(() => downloadScopeChecklist(false));
    expect(checklist).toMatchObject({ filename: 'arabiform-scope-checklist.txt', mimeType: 'text/plain;charset=utf-8' });
    expect(new TextDecoder().decode(checklist.bytes)).toContain('ArabiForm — PDF mail merge scope checklist');
  });

  it('keeps every built-in stamp default hidden or an empty vector slot', async () => {
    expect(BUILTIN_TEMPLATES.length).toBeGreaterThanOrEqual(12);
    for (const { defaultStamp } of BUILTIN_TEMPLATES) {
      expect(['hidden', 'blank-slot']).toContain(defaultStamp);
    }
    expect(defaultStampModeForTemplate('en-invoice')).toBe('hidden');
    expect(defaultStampModeForTemplate('zh-certificate')).toBe('blank-slot');

    const [hidden, blank] = await Promise.all([
      buildCommercialPdf('en-invoice', commercialSample('en-invoice', false)),
      buildCommercialPdf('zh-certificate', commercialSample('zh-certificate', false), { cjkFont: await font('NotoSansSC-Subset-Regular.ttf') }),
    ]);
    expect(hidden.layout.pages.flatMap(({ elements }) => elements).some(({ key }) => key === 'stamp')).toBe(false);
    expect(blank.layout.pages.flatMap(({ elements }) => elements).some(({ key }) => key === 'stamp')).toBe(true);
    for (const output of [hidden, blank]) {
      const pdf = await PDFDocument.load(output.bytes);
      expect(pdf.context.enumerateIndirectObjects().some(([, object]) => object instanceof PDFRawStream &&
        object.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'))).toBe(false);
    }
  }, 20_000);

  it('uses the one-third Article 85 tier at exactly five years in the estimator and the built-in PDF', async () => {
    const input = { monthlyWage: '12000.00', startDate: '2021-01-01', endDate: '2026-01-01', reason: 'resignation' } as const;
    const estimate = calculateSaudiEosb(input);
    expect(estimate).toMatchObject({ amountHalala: 1_000_000n, formattedAmount: '10000.00', completedYears: 5, partialDays: 0 });
    expect(calculateSaudiEosb({ ...input, reason: 'termination' }).amountHalala).toBe(3_000_000n);
    expect(calculateSaudiEosb({ ...input, endDate: '2026-01-02' }).amountHalala).toBeGreaterThan(2_000_000n);
    expect(estimate.boundaryNotice?.en).toContain('1/3');
    const handoff = createEosbSettlementHandoff(input, estimate);

    const voucher = findBuiltinTemplate('eosb-settlement')!;
    const values = { ...voucher.defaults, ...input, settlementReason: input.reason, employeeId: '00007' };
    const summary = computeTemplateSummary(voucher, values);
    expect(summary).toMatchObject({ total: 10000, eosb: { fiveYearBoundary: true } });
    const [arabic, latin] = await Promise.all([font('NotoNaskhArabic-Regular.ttf'), font('NotoSans-Regular.ttf')]);
    const output = await createP2PdfDownload(buildP2RequestForBuiltin(voucher, values, { mode: voucher.defaultStamp }), { fonts: { arabic, latin } });
    const pdf = await PDFDocument.load(output.bytes);
    // The default blank stamp slot flattens the voucher. Read the widget streams painted on page 1.
    const resources = pdf.getPage(0).node.Resources()?.lookup(PDFName.of('XObject'), PDFDict);
    const drawnText = [...pageOperators(pdf).matchAll(/\/([^\s]+) Do/gu)].flatMap(([, name]) => {
      const widget = resources?.lookup(PDFName.of(name!));
      if (!(widget instanceof PDFRawStream)) throw new Error(`Missing PDF appearance ${name}`);
      return [...pdfOperators(widget).matchAll(/\/ActualText <([0-9a-f]+)>/giu)].map(([, hex]) => PDFHexString.of(hex!).decodeText());
    });
    expect(drawnText).toContain('00007');
    expect(drawnText).toContain('10000.00');
    const visibleText = drawnText.join(' ').replace(/\s+/gu, ' ');
    expect(visibleText).toContain(estimate.tafqeet);
    expect(visibleText).toContain(handoff.row.BoundaryNotice.replace(/\s+/gu, ' '));
  }, 25_000);

  it('leaves no layout marks or placeholder text for blank optional commercial fields', async () => {
    const [arabic, latin, cjkFont] = await Promise.all([
      font('NotoNaskhArabic-Regular.ttf'), font('NotoSans-Regular.ttf'), font('NotoSansSC-Subset-Regular.ttf'),
    ]);
    const cases: [CommercialTemplateId, CommercialPdfInput][] = [
      ...p2CommercialTemplates.map((id): [CommercialTemplateId, CommercialPdfInput] => {
        const { clientOrEmployee, position, amount, baseSalary, lineItems } = commercialSample(id, false);
        return [id, {
          ...(clientOrEmployee && { clientOrEmployee }), ...(position && { position }), ...(amount && { amount }),
          ...(baseSalary && { baseSalary }), ...(lineItems && { lineItems: lineItems.map(({ description, unitPrice }) => ({ description, unitPrice })) }),
        }];
      }),
      ...appreciationTemplateIds.map((id): [CommercialTemplateId, CommercialPdfInput] => {
        const { clientOrEmployee, companyName, description } = appreciationSamples[id];
        return [id, { clientOrEmployee, companyName, description, date: '2024-03-11' }];
      }),
    ];
    for (const [id, required] of cases) {
      const minimal = { ...required, stamp: { mode: 'hidden' } } as const;
      const blank = { ...blankText, ...minimal, hours: '\t', taxRatePct: '0.00',
        lineItems: minimal.lineItems?.map((item) => ({ ...item, quantity: ' ' })),
        allowances: [{ description: 'Omit me', amount: '0' }], deductions: [{ amount: '' }] };
      const [omitted, cleared] = await Promise.all([
        buildCommercialPdf(id, minimal, { fonts: { arabic, latin }, cjkFont }),
        buildCommercialPdf(id, blank, { fonts: { arabic, latin }, cjkFont }),
      ]);
      expect(cleared.layout, id).toEqual(omitted.layout);
      const pdf = await PDFDocument.load(cleared.bytes);
      const expected = await PDFDocument.load(omitted.bytes);
      expect(pdf.getPageIndices().map((index) => pageOperators(pdf, index)), id)
        .toEqual(expected.getPageIndices().map((index) => pageOperators(expected, index)));
      const absent = Object.keys(blankText).filter((key) => !Object.hasOwn(required, key));
      absent.push('hours', 'taxRatePct', 'subtotal', 'tax', 'lineItems.0.quantity', 'allowances.0', 'deductions.0');
      for (const { text, key } of cleared.layout.pages.flatMap(({ elements }) => elements)) {
        expect(absent, `${id}/${key}`).not.toContain(key.replace(/(?:Label|Rule)$/u, ''));
        expect(text ?? '', `${id}/${key}`).not.toMatch(/^(?:N\/A|[-—]|无|Omit me)$/u);
      }
    }
  }, 35_000);

  it('writes the literal zh to the shared smart-tools-language key', async () => {
    const file = new URL('../../src/web/p2/SimpleHomeShell.tsx', import.meta.url);
    const source = ts.createSourceFile(file.pathname, await readFile(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const sharedWrites: ts.Expression[] = [];
    function visit(node: ts.Node) {
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'setItem'
        && ts.isIdentifier(node.expression.expression) && node.expression.expression.text === 'localStorage') {
        const [key, value] = node.arguments;
        if (key && ts.isStringLiteral(key) && key.text === 'smart-tools-language' && value) sharedWrites.push(value);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
    expect(sharedWrites).toHaveLength(1);
    const value = sharedWrites[0]!;
    if (!ts.isConditionalExpression(value) || !ts.isBinaryExpression(value.condition)) throw new Error('Expected simplified Chinese locale mapping');
    expect(value.condition.left.getText(source)).toBe('locale');
    expect(value.condition.operatorToken.kind).toBe(ts.SyntaxKind.EqualsEqualsEqualsToken);
    expect(value.condition.right).toMatchObject({ kind: ts.SyntaxKind.StringLiteral, text: 'zh-CN' });
    expect(value.whenTrue).toMatchObject({ kind: ts.SyntaxKind.StringLiteral, text: 'zh' });
    expect(value.whenFalse.getText(source)).toBe('locale');
  });
});
