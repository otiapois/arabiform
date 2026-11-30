import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { beforeAll, describe, expect, it } from 'vitest';
import { gregorianToHijri, hijriToGregorian } from '../../src/core/calculators/hijri-converter';
import { HIJRI_DATE_FIELD, hijriSourceRow } from '../../src/core/calculators/hijri-fields';
import { calculateSaudiEosb, createEosbSettlementHandoff, type SaudiEosbInput } from '../../src/core/calculators/saudi-eosb';
import { parseCliArgs } from '../../src/core/cli/arguments';
import { dispatchCli } from '../../src/core/cli/dispatch';
import { authorFlatPdf } from '../../src/core/designer/author';
import type { FontBytes } from '../../src/core/pdf/shaping';
import { readRoster } from '../../src/core/roster';
import { convertTafqeet } from '../../src/core/tafqeet/engine';
import { generateMenaStarterTemplate } from '../../src/core/templates/mena-starters';
import { createBatchProcessor } from '../../src/core/worker/batch';
import type { BatchPreflightResult } from '../../src/core/worker/protocol';

const encode = (value: string) => new TextEncoder().encode(value);
const noop = () => {};
const baseInput: SaudiEosbInput = { monthlyWage: '3650.00', startDate: '2021-03-01', endDate: '2023-03-01', reason: 'resignation' };
let fonts: FontBytes;

beforeAll(async () => {
  const font = (filename: string) => readFile(new URL('../../public/fonts/' + filename, import.meta.url));
  const [latin, arabic] = await Promise.all([font('NotoSans-Regular.ttf'), font('NotoNaskhArabic-Regular.ttf')]);
  fonts = { latin, arabic };
});

describe('A9 Saudi end-of-service estimator', () => {
  it.each([
    ['2023-02-28', 729, 0n], ['2023-03-01', 730, 121667n], ['2023-03-02', 731, 121833n],
    ['2026-02-28', 1825, 304000n], ['2026-03-01', 1826, 304167n], ['2026-03-02', 1827, 609000n],
    ['2031-02-28', 3651, 1824333n], ['2031-03-01', 3652, 2737500n], ['2031-03-02', 3653, 2738497n],
  ] as const)('applies resignation tiers by anniversary at %s', (endDate, elapsedDays, amountHalala) => {
    const result = calculateSaudiEosb({ ...baseInput, endDate });
    expect(result).toMatchObject({ amountHalala, elapsedDays });
    expect(result.boundaryNotice !== undefined).toBe(endDate === '2026-03-01');
  });

  it('prorates the actual anniversary year and rounds the final halala once', () => {
    const estimate = (monthlyWage: string, startDate: string, endDate: string) =>
      calculateSaudiEosb({ monthlyWage, startDate, endDate, reason: 'termination' });
    expect(estimate('100.01', '2023-01-01', '2024-01-01').amountHalala).toBe(5001n);
    expect(estimate('36500', '2023-04-01', '2023-04-02')).toMatchObject({
      amountHalala: 4986n, daysInServiceYear: 366, partialDays: 1,
    });
    expect(estimate('36500', '2024-04-01', '2024-04-02').amountHalala).toBe(5000n);
    expect(estimate('1', '2020-02-29', '2021-02-28')).toMatchObject({ completedYears: 1, partialDays: 0, elapsedDays: 365 });
    expect(estimate('1', '2020-02-29', '2024-02-28')).toMatchObject({ completedYears: 3, partialDays: 365, daysInServiceYear: 366 });
    expect(estimate('1', '0099-01-01', '0099-01-01')).toMatchObject({ amountHalala: 0n, elapsedDays: 0 });
    expect(calculateSaudiEosb({ ...baseInput, startDate: '2019-03-01', endDate: '2021-02-28' }))
      .toMatchObject({ amountHalala: 0n, elapsedDays: 730, completedYears: 1 });
  });

  it.each([
    [{ monthlyWage: '-0.10' }, 'eosb-invalid-wage'],
    [{ monthlyWage: '1.001' }, 'eosb-invalid-wage'],
    [{ startDate: '2021-02-29' }, 'eosb-invalid-service-date'],
    [{ endDate: '2020-01-01' }, 'eosb-reversed-service-dates'],
    [{ reason: 'other' }, 'eosb-invalid-reason'],
    [{ monthlyWage: '999999999999.99', reason: 'termination', endDate: '2030-01-01' }, 'eosb-amount-out-of-range'],
  ])('rejects %j', (change, code) => {
    expect(() => calculateSaudiEosb({ ...baseInput, ...change })).toThrow(expect.objectContaining({ code }));
  });

  it('fills the voucher via the existing CLI with exact SAR words, ID and both boundary notice languages', async () => {
    const input: SaudiEosbInput = { monthlyWage: '٥٠٠٠٫٠٠', startDate: '2020-01-01', endDate: '2025-01-01', reason: 'resignation' };
    const estimate = calculateSaudiEosb(input);
    expect(estimate).toMatchObject({ amountHalala: 416667n, formattedAmount: '4166.67', monthlyWageAmount: '5000.00' });
    expect(estimate.disclaimer.en).toContain('HRSD / Qiwa');
    expect(estimate.boundaryNotice?.en).toMatch(/1\/3.*2\/3 applies strictly after five years.*HRSD \/ Qiwa/);
    const handoff = createEosbSettlementHandoff(input, estimate, { name: 'Taylor, Alex', id: '00007' });
    expect(handoff.headers).not.toContain('Tafqeet');
    const { sheets: [sheet] } = await readRoster(encode(handoff.csv), 'handoff.csv');
    expect(sheet!.rows).toHaveLength(1);
    expect(sheet!.rows[0]!.values).toEqual(handoff.row);
    const { pdfBytes, filename } = await generateMenaStarterTemplate(handoff.starterTemplate, fonts);
    const command = parseCliArgs(['--mode', 'fill', '--template', filename, '--roster', 'handoff.csv', '--out-dir', 'test', '--strict']);
    if (command.mode !== 'fill') throw new Error('expected fill mode');
    const result = await dispatchCli({ mode: 'fill', command, sources: {
      template: pdfBytes, templateName: filename, roster: encode(handoff.csv), rosterName: 'handoff.csv', fonts, date: '2026-11-30',
    } });
    expect(result.report).toMatchObject({ status: 'clean', ready: 1, flagged: 0 });
    const zip = result.artifacts.find(({ name }) => name === 'arabiform-editable.zip')!.data as Uint8Array;
    const pdf = await PDFDocument.load(Object.values(unzipSync(zip))[0]!);
    const form = pdf.getForm();
    expect(form.getTextField('EmployeeID').getText()).toBe('00007');
    expect(form.getTextField('Amount').getText()).toBe('4166.67');
    expect(form.getTextField('Tafqeet').getText()).toBe(convertTafqeet('4166.67', 'SAR').text);
    expect(form.getTextField('BoundaryNotice').getText()).toBe(handoff.row.BoundaryNotice);
  }, 30_000);
});

describe('A9 civil Hijri calendar and mail merge', () => {
  it.each([
    ['1900-01-01', '1317-08-28', 'Monday', 'الاثنين'],
    ['2024-03-11', '1445-09-01', 'Monday', 'الاثنين'],
    ['2024-04-10', '1445-10-01', 'Wednesday', 'الأربعاء'],
    ['2100-12-31', '1524-10-29', 'Friday', 'الجمعة'],
  ])('maps %s to the civil date %s', (gregorianIso, hijriNumeric, weekdayEn, weekdayAr) => {
    const result = gregorianToHijri(gregorianIso);
    expect(result).toMatchObject({ gregorianIso, hijriNumeric, weekdayEn, weekdayAr });
    expect(result.note.en).toContain('±1 day');
    expect(hijriToGregorian(hijriNumeric)).toEqual(result);
  });

  it('validates both calendars and the inclusive Gregorian domain', () => {
    expect(gregorianToHijri('2024-03-11').hijriArabic).toBe('١ رمضان ١٤٤٥ هـ');
    expect(hijriToGregorian('1445-12-30').hijriNumeric).toBe('1445-12-30');
    for (const date of ['', '2024-3-11', '2024-03-11T12:00:00Z', '1900-02-29', '2100-02-29', '2024-03-11\n']) {
      expect(() => gregorianToHijri(date)).toThrow(expect.objectContaining({ code: 'hijri-invalid-gregorian-date' }));
    }
    for (const date of ['', '1445-02-30', '1444-12-30', '1445-13-01', '0000-01-01', '1445-09-01\n']) {
      expect(() => hijriToGregorian(date)).toThrow(expect.objectContaining({ code: 'hijri-invalid-hijri-date' }));
    }
    for (const date of ['1899-12-31', '2101-01-01']) {
      expect(() => gregorianToHijri(date)).toThrow(expect.objectContaining({ code: 'hijri-date-out-of-range' }));
    }
    expect(() => hijriToGregorian('1317-08-27')).toThrow(expect.objectContaining({ code: 'hijri-date-out-of-range' }));
  });

  it('flags invalid or blank sources and preserves mapped or conditional text including a deliberate blank', async () => {
    const base = await PDFDocument.create({ updateMetadata: false });
    base.addPage();
    const template = await authorFlatPdf(await base.save(), [{ name: HIJRI_DATE_FIELD, kind: 'text', pageIndex: 0, rectPdf: [45, 50, 400, 50] }]);
    const roster = encode('GregorianDate,Mode\n2024-03-11,auto\n2024-02-30,auto\n,auto\ninvalid,auto\n');
    const { sheets: [sheet] } = await readRoster(roster, 'sample.csv');
    const cells = sheet!.rows.map(({ values }) => values);
    const run = createBatchProcessor();
    const checked = await run({ phase: 'preflight', input: { template, roster,
      rows: [{}, {}, {}, { [HIJRI_DATE_FIELD]: 'Manual date' }],
      hijriRows: cells.map(hijriSourceRow), options: { fonts },
    } }, noop) as BatchPreflightResult;
    expect(checked.rows.map(({ status, diagnostics }) => [status, diagnostics])).toEqual([
      ['pass', []],
      ['flagged', [{ field: HIJRI_DATE_FIELD, code: 'hijri-invalid-gregorian-date', pageNumbers: [1] }]],
      ['flagged', [{ field: HIJRI_DATE_FIELD, code: 'hijri-invalid-gregorian-date', pageNumbers: [1] }]],
      ['pass', []],
    ]);
    const value = async (processor: ReturnType<typeof createBatchProcessor>, rowIndex: number) => {
      const pdf = await processor({ phase: 'preview', rowIndex }, noop) as Uint8Array;
      return (await PDFDocument.load(pdf)).getForm().getTextField(HIJRI_DATE_FIELD).getText();
    };
    expect(await value(run, 0)).toBe('١ رمضان ١٤٤٥ هـ');
    expect(await run({ phase: 'preview', rowIndex: 1 }, noop)).toBeUndefined();
    expect(await value(run, 3)).toBe('Manual date');
    const command = parseCliArgs(['--mode', 'preflight', '--template', 'date.pdf', '--roster', 'dates.csv', '--out-dir', 'test']);
    if (command.mode !== 'preflight') throw new Error('expected preflight mode');
    const result = await dispatchCli({ mode: 'preflight', command, sources: { template, templateName: 'date.pdf',
      roster, rosterName: 'dates.csv', fonts, date: '2026-11-30' } });
    expect(result).toMatchObject({ exitCode: 2, report: { status: 'flagged', ready: 1, flagged: 3 } });

    const ruleRun = createBatchProcessor();
    const ruleRows = [{ GregorianDate: '1900-02-29', Mode: 'override' }, { GregorianDate: '2024-03-11', Mode: 'auto' }];
    const ruleCheck = await ruleRun({ phase: 'preflight', input: { template,
      roster: encode('GregorianDate,Mode\n1900-02-29,override\n2024-03-11,auto\n'), options: { fonts },
      rows: [{ [HIJRI_DATE_FIELD]: 'Mapped date' }, {}], hijriRows: ruleRows.map(hijriSourceRow),
      conditional: { rows: ruleRows, columns: ['GregorianDate', 'Mode'], rules: [
        { field: HIJRI_DATE_FIELD, column: 'Mode', operator: 'equals', operand: 'override', action: { type: 'clear-field' } },
      ] },
    } }, noop) as BatchPreflightResult;
    expect(ruleCheck.rows[0]).toMatchObject({ status: 'pass', ruleApplied: [{ field: HIJRI_DATE_FIELD, ruleIndex: 1 }] });
    expect(ruleCheck.rows[1]).toMatchObject({ status: 'flagged', diagnostics: [{ code: 'invalid-conditional-rule' }] });
    expect(await value(ruleRun, 0)).toBe('');
  });

  it('keeps the source date out of filenames and masks its computed date without revealing month lengths', async () => {
    const { pdfBytes: template, filename: templateName } = await generateMenaStarterTemplate('delivery-note', fonts);
    const roster = encode('GregorianDate\n2024-03-11\n2024-04-10\n');
    const presetJson = JSON.stringify({ version: 1, mapping: { GregorianDate: 'GregorianDate' }, filenamePattern: '{{GregorianDate}}',
      font: 'auto', minFontSize: 8 });
    const command = parseCliArgs(['--mode', 'fill', '--template', templateName, '--roster', 'dates.csv', '--preset', 'preset.json',
      '--redact-field', 'GregorianDate=full-mask', '--out-dir', 'test', '--strict']);
    if (command.mode !== 'fill') throw new Error('expected fill mode');
    const result = await dispatchCli({ mode: 'fill', command, sources: {
      template, templateName, roster, rosterName: 'dates.csv', fonts, date: '2026-11-30', presetJson,
    } });
    expect(result).toMatchObject({ exitCode: 0, report: { status: 'clean', ready: 2, flagged: 0 } });
    const zip = result.artifacts.find(({ name }) => name === 'arabiform-editable.zip')!.data as Uint8Array;
    const members = unzipSync(zip);
    expect(Object.keys(members)).toEqual(['row-0001.pdf', 'row-0002.pdf']);
    for (const member of Object.values(members)) {
      const form = (await PDFDocument.load(member)).getForm();
      expect(form.getTextField('GregorianDate').getText()).toBe('**********');
      expect(form.getTextField(HIJRI_DATE_FIELD).getText()).toBe('**********');
    }
  });
});
