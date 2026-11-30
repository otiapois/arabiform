import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { calculateSaudiNitaqat, createNitaqatSummaryHandoff, SAUDI_NITAQAT_DISCLAIMER } from '../../src/core/calculators/saudi-nitaqat';
import { hijriSourceRow, HIJRI_DATE_FIELD } from '../../src/core/calculators/hijri-fields';
import { inspectTemplate, preflightRow } from '../../src/core/pdf';
import { authorFlatPdf } from '../../src/core/designer/author';
import { readRoster } from '../../src/core/roster';
import { protectedTafqeetInputs, reviewSourceColumns } from '../../src/core/shaping/redaction';
import { convertTafqeet } from '../../src/core/tafqeet/engine';
import { MENA_SALARY_PAYSLIP_SUBJECT, TAFQEET_FIELD, tafqeetSourceRow } from '../../src/core/tafqeet/fields';
import { generateMenaStarterTemplate, MENA_STARTER_IDS } from '../../src/core/templates/mena-starters';
import { generateNitaqatSummaryPdf, generateNitaqatSummaryTemplate } from '../../src/core/templates/saudi-nitaqat-summary';
import { createBatchProcessor } from '../../src/core/worker/batch';
import type { BatchPreflightResult } from '../../src/core/worker/protocol';

const fonts = {
  arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'),
  latin: await readFile('public/fonts/NotoSans-Regular.ttf'),
};
const encode = (text: string) => new TextEncoder().encode(text);
const idle = () => {};

describe('A11 Saudization planning summary', () => {
  it('compares the exact rational target before display rounding and preserves large integer counts', () => {
    const close = calculateSaudiNitaqat({ saudiCount: 299_999, nonSaudiCount: 700_001 });
    expect(close).toMatchObject({ percentage: '30.00', planningBand: 'below-target' });
    const large = calculateSaudiNitaqat({ saudiCount: Number.MAX_SAFE_INTEGER, nonSaudiCount: 0, weightedSaudiCount: Number.MAX_SAFE_INTEGER });
    expect(large).toMatchObject({ saudiUnits: 180143985094819820000n, percentage: '100.00', planningBand: 'meets-target' });
    expect(calculateSaudiNitaqat({ saudiCount: 3, nonSaudiCount: 7 }).planningBand).toBe('meets-target');
    expect(calculateSaudiNitaqat({ saudiCount: 1, nonSaudiCount: 19_999 }).percentage).toBe('0.01');
    expect(() => calculateSaudiNitaqat({ saudiCount: 0, nonSaudiCount: 0, weightedSaudiCount: 7, saudiWeightBps: 0 })).toThrow('zero-weighted-workforce');
    for (const invalid of [NaN, Infinity, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => calculateSaudiNitaqat({ saudiCount: invalid, nonSaudiCount: 0 })).toThrow('invalid-count');
    }
  });

  it('fills the normal one-row bilingual AcroForm from the exported CSV without registering a gallery template', async () => {
    const input = { saudiCount: 3, nonSaudiCount: 9, weightedSaudiCount: 6, saudiWeightBps: 2500, targetBps: 3600 };
    const estimate = calculateSaudiNitaqat(input);
    const handoff = createNitaqatSummaryHandoff(input, estimate);
    const { row, headers } = handoff;
    const sheet = (await readRoster(encode(handoff.csv), handoff.csvFilename)).sheets[0]!;
    expect(sheet.headers).toEqual(headers);
    expect(sheet.rows[0]!.values).toEqual(row);
    expect(row).toMatchObject({ SaudiWeightedWorkers: '4.5000', SaudizationPercentage: '33.33%', PlanningTarget: '36.00%',
      DisclaimerEN: SAUDI_NITAQAT_DISCLAIMER.en, DisclaimerAR: SAUDI_NITAQAT_DISCLAIMER.ar });
    const blank = await generateNitaqatSummaryTemplate(fonts);
    const fields = (await inspectTemplate(blank.pdfBytes)).fields;
    const fromRoster = await preflightRow(blank.pdfBytes, Object.fromEntries(fields.map(({ name }) => [name, sheet.rows[0]!.values[name]!])), { fonts });
    const filled = await generateNitaqatSummaryPdf(input, estimate, fonts);
    expect([blank.filename, filled.filename, MENA_STARTER_IDS.length]).toEqual(['saudi-nitaqat-summary.pdf', 'saudi-nitaqat-summary.pdf', 10]);
    const form = (await PDFDocument.load(filled.pdfBytes)).getForm();
    expect(form.getTextField('SaudizationPercentage').getText()).toBe('33.33%');
    expect(form.getTextField('PlanningBand').getText()).toContain('دون هدف التخطيط');
    expect(fromRoster.status).toBe('pass');
  }, 15_000);
});

describe('A11 salary payslip derivation', () => {
  it('derives real roster net and Hijri fields, holds invalid rows and masks identified derivatives', async () => {
    const { pdfBytes: template } = await generateMenaStarterTemplate('salary-payslip', fonts);
    const roster = encode('PaySlipNo,EmployeeID,Gross,Housing,Transport,GOSI,Deductions,Currency,GregorianDate,Amount,{{Tafqeet}}\nNEW-00402,00402,880.005,33.009,2.005,20.002,10.008,KWD,2024-03-11,1.000,Stale\n');
    const saved = (await readRoster(roster, 'payroll.csv')).sheets[0]!.rows[0]!.values;
    const source: Record<string, string> = { ...saved, Basic: saved.Gross! };
    delete source.Gross;
    const invalidRows: Record<string, string>[] = [{ Deductions: '9999.999' }, { Basic: '' }, { Basic: '99.9999' }, { Currency: 'EUR' }];
    const rows = [source, ...invalidRows.map((override) => ({ ...source, ...override }))];
    const checked = async (mask = false) => {
      const maskPolicies = mask ? { Basic: 'full-mask' as const } : undefined;
      const protectedColumns = reviewSourceColumns(maskPolicies ?? {}, [['Basic', 'Gross']]);
      const run = createBatchProcessor();
      const result = await run({ phase: 'preflight', input: { template, roster, rows, options: { fonts, maskPolicies },
        tafqeetRows: rows.map(tafqeetSourceRow), hijriRows: rows.map(hijriSourceRow),
        tafqeetProtectedInputs: protectedTafqeetInputs(protectedColumns, { Basic: 'Gross' }) } }, idle) as BatchPreflightResult;
      expect(result.rows.map(({ diagnostics }) => diagnostics[0]?.code)).toEqual([
        undefined, 'payroll-invalid-amount', 'payroll-invalid-amount', 'tafqeet-too-many-decimals', 'tafqeet-invalid-currency',
      ]);
      expect(await run({ phase: 'preview', rowIndex: 1 }, idle)).toBeUndefined();
      const preview = await run({ phase: 'preview', rowIndex: 0 }, idle) as Uint8Array;
      return (await PDFDocument.load(preview)).getForm();
    };
    const plain = await checked();
    expect(plain.getTextField('EmployeeID').getText()).toBe('00402');
    expect(plain.getTextField('Amount').getText()).toBe('885.009');
    expect(plain.getTextField(TAFQEET_FIELD).getText()).toBe(convertTafqeet('885.009', 'KWD').text);
    expect(plain.getTextField(HIJRI_DATE_FIELD).getText()).toBe('١ رمضان ١٤٤٥ هـ');
    const review = await checked(true);
    expect(review.getTextField('Amount').getText()).toBe('**********');
    expect(review.getTextField(TAFQEET_FIELD).getText()).toBe('**********');
    expect(review.getTextField('Basic').getText()).toBe('*******');
  }, 15_000);

  it('leaves PDFs without the new computed target unaffected even when the subject matches', async () => {
    const doc = await PDFDocument.create({ updateMetadata: false });
    doc.setSubject(MENA_SALARY_PAYSLIP_SUBJECT);
    doc.addPage();
    const template = await authorFlatPdf(await doc.save(), [{ name: 'Amount', kind: 'text', pageIndex: 0, rectPdf: [45, 50, 400, 50] }]);
    const rows = [{ Amount: '5' }];
    const run = createBatchProcessor();
    const preflight = await run({ phase: 'preflight', input: { template, rows, roster: encode('Amount\n5'), options: { fonts } } }, idle) as BatchPreflightResult;
    expect(preflight.rows[0]!.status).toBe('pass');
    const preview = await run({ phase: 'preview', rowIndex: 0 }, idle) as Uint8Array;
    expect((await PDFDocument.load(preview)).getForm().getTextField('Amount').getText()).toBe('5');
  });
});
