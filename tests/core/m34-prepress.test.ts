import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import Papa from 'papaparse';
import { PDFDict, PDFDocument, PDFHexString, PDFName, StandardFonts, degrees } from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import { parseCliArgs } from '../../src/core/cli/arguments';
import { dispatchCli } from '../../src/core/cli/dispatch';
import { prepareRowPreflight, preflightRow } from '../../src/core/pdf';
import { embeddedCustomProgram } from '../../src/core/pdf/custom-font';
import { prepareHarfBuzzFont } from '../../src/core/pdf/seal-harfbuzz';
import { textInputDiagnostic } from '../../src/core/pdf/text-input';
import { auditBidiRows, cleanSafeBidiIssues } from '../../src/core/prepress/bidi-preflight';
import { safeZoneDeficits } from '../../src/core/prepress/geometry';
import { inspectPrepress, prepressAuditCsv } from '../../src/core/prepress/inspector';
import { readRoster } from '../../src/core/roster';

const key = PDFName.of;
const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
const m34 = (name: string) => readFile(`fixtures/m34/prepress-${name}`);
const fonts = Promise.all([readFile('public/fonts/NotoNaskhArabic-Regular.ttf'), readFile('public/fonts/NotoSans-Regular.ttf')])
  .then(([arabic, latin]) => ({ arabic, latin }));

describe('M34 print and mixed Bidi inspection', () => {
  it('exposes actual boxes, template/effective hashes, footprints, trilingual diagnostics and original row numbers', async () => {
    const [templateBytes, dataBytes, active] = await Promise.all([m34('stress.pdf'), m34('stress.csv'), fonts]);
    const rows = (await readRoster(dataBytes, 'stress.csv')).sheets[0]!.rows;
    const inputs = { templateBytes, dataBytes, rows, fonts: active,
      qrStamp: { placement: 'top-right', sizePt: 42 } as const,
      approvalSeal: { placement: 'bottom-left', labelEn: 'APPROVED', labelAr: 'معتمد', issueDate: '2026-11-29' } as const };
    const report = await inspectPrepress(inputs);
    expect(await inspectPrepress(inputs)).toEqual(report);
    expect(report).toMatchObject({ status: 'complete', severity: 'RED', safeMarginMm: 5,
      sources: { templateSha256: digest(templateBytes), dataSha256: digest(dataBytes), effectiveRowsSha256: expect.stringMatching(/^[a-f0-9]{64}$/u) } });
    const page = report.pages[0]!;
    expect(page.boxes.trim).toMatchObject({ pdf: [18, 18, 594, 774], pt: [18, 18, 594, 774], source: 'explicit' });
    expect(page.boxes.bleed.pdf).toEqual([9, 9, 603, 783]);
    expect(page.safeZone?.mm[0]).toBeCloseTo(18 * 25.4 / 72 + 5, 12);
    expect(page.footprints.map(({ kind }) => kind)).toEqual(['widget', 'widget', 'widget', 'widget', 'approval-seal', 'qr-stamp']);
    const code = page.footprints.find(({ fieldName }) => fieldName === 'Code');
    expect(code?.deficitMm.left).toBeCloseTo(5 - 3 * 25.4 / 72, 12);
    expect(report.findings).toContainEqual(expect.objectContaining({ code: 'SAFE_ZONE_VIOLATION', fieldName: 'Code', pageNumber: 1 }));
    expect(report.findings).toContainEqual(expect.objectContaining({ category: 'hidden-controls', severity: 'RED', rowIndex: 0, sourceRowNumber: 2, fieldName: 'Price' }));
    expect(report.findings).toContainEqual(expect.objectContaining({ category: 'tashkeel', fontIntegrity: 'verified-full', severity: 'GREEN' }));
    expect(report.findings.every(({ summary }) => summary.en && summary.ar && summary.zh)).toBe(true);
    const csv = Papa.parse<string[]>(prepressAuditCsv(report), { skipEmptyLines: true }).data;
    expect(csv.some((record) => record.includes("'=Review"))).toBe(true);
    expect(prepressAuditCsv(report).charCodeAt(0)).toBe(0xfeff);
    expect(prepressAuditCsv(report)).not.toContain('299.50');
  });

  it('uses ISO default or inherited boxes, signed rational thresholds and rotated displayed edges', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([420, 600]);
    const parent = page.node.lookup(key('Parent'), PDFDict);
    parent.set(key('MediaBox'), doc.context.obj([-10, -20, 410, 580]));
    parent.set(key('Rotate'), doc.context.obj(90));
    page.node.delete(key('MediaBox'));
    page.node.set(key('UserUnit'), doc.context.obj(2.5));
    const bytes = await doc.save();
    const audit = await inspectPrepress({ templateBytes: bytes, safeMarginMm: 9.525 });
    expect(audit.pages[0]).toMatchObject({ userUnit: 2.5, rotation: 90, boxes: {
      media: { source: 'inherited', pdf: [-10, -20, 410, 580], pt: [-25, -50, 1025, 1450] },
      crop: { source: 'default-media' }, trim: { source: 'default-crop' }, bleed: { source: 'default-crop' },
    } });
    for (const [i, angle] of ([0, 90, 180, 270] as const).entries()) {
      const unit = i + 1;
      const exact = [27 / unit, 27 / unit, 270 / unit, 270 / unit] as const;
      const bounds = [0, 0, 297 / unit, 297 / unit] as const;
      expect(safeZoneDeficits(bounds, exact, angle, unit, 9.525)).toEqual({ left: 0, bottom: 0, right: 0, top: 0 });
      expect(Object.values(safeZoneDeficits(bounds, [exact[0] - 0.01, exact[1], exact[2], exact[3]], angle, unit, 9.525))
        .filter((value) => value > 0)).toHaveLength(1);
    }
  });

  it('finds nested font programs and stops protected inputs before reading forms', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([400, 600]);
    page.setRotation(degrees(270));
    const normal = await doc.embedFont(StandardFonts.CourierBold);
    await doc.flush();
    const fontProgram = doc.context.register(doc.context.flateStream(Uint8Array.of(1, 2, 3)));
    const font = (name: string, embedded: boolean) => doc.context.register(doc.context.obj({
      Type: 'Font', Subtype: 'TrueType', BaseFont: name,
      ...(embedded && { FontDescriptor: { FontName: name, FontFile2: fontProgram } }),
    }));
    const nested = doc.context.register(doc.context.formXObject([], { Resources: { Font: {
      Standard: normal.ref, Custom: font('PrivateFace', false), Subset: font('ABCDEF+SubsetFace', true), Full: font('FullFace', true),
    } } }));
    page.node.set(key('Resources'), doc.context.obj({ XObject: { Inner: nested } }));
    const fonts = (await inspectPrepress({ templateBytes: await doc.save() })).pages[0]!.fonts;
    expect(fonts.map(({ resourceName, embedding }) => [resourceName, embedding])).toEqual([
      ['Custom', 'custom-unembedded'], ['Full', 'embedded-full'], ['Standard', 'standard-14-unembedded'], ['Subset', 'embedded-subset'],
    ]);
    expect(fonts.every(({ resourcePath }) => resourcePath === 'Page/Resources/XObject/Inner/Resources')).toBe(true);
    const spy = vi.spyOn(PDFDocument.prototype, 'getForm');
    try {
      for (const [file, code] of [['encrypted', 'encrypted-pdf'], ['signed', 'signed-pdf-warning'], ['xfa', 'xfa-unsupported']]) {
        const report = await inspectPrepress({ templateBytes: await readFile(`fixtures/golden/${file}.pdf`) });
        expect(report).toMatchObject({ status: 'blocked', pages: [], findings: [{ code, severity: 'RED' }] });
      }
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });

  it('is idempotent and fills exact canonical isolated text while rejecting other authored controls', async () => {
    const [templateBytes, dataBytes, active] = await Promise.all([m34('stress.pdf'), m34('stress.csv'), fonts]);
    const rows = (await readRoster(dataBytes, 'stress.csv')).sheets[0]!.rows;
    const cleaned = Object.fromEntries(Object.entries(rows[0]!.values).filter(([field]) => field !== '=Review')
      .map(([field, original]) => [field, cleanSafeBidiIssues(original)]));
    expect(cleaned.Price).toBe('سعر \u2068299.50\u2069 ريال');
    expect(cleaned.Code).toBe('رمز \u2068SKU-00419\u2069 ثم \u2068XG-120\u2069');
    for (const value of Object.values(cleaned)) {
      expect(cleanSafeBidiIssues(value)).toBe(value);
      expect(textInputDiagnostic(value)).toBeUndefined();
    }
    for (const manual of ['ن\u2068word\u2069', '\u2068XG-120\u2069', 'ن \u2068XG-120', 'ن \u2066XG-120\u2069', 'ن \u2068XG-120\u2069\u2069']) {
      expect(textInputDiagnostic(manual)).toBe('unsupported-bidi');
    }
    const report = await preflightRow(templateBytes, cleaned, { fonts: active });
    expect(report.status, JSON.stringify(report.diagnostics)).toBe('pass');
    const form = (await PDFDocument.load(report.pdfBytes!)).getForm();
    for (const [field, value] of Object.entries(cleaned)) {
      expect(form.getTextField(field).acroField.dict.lookup(key('V'), PDFHexString).decodeText()).toBe(value);
    }
    const residual = await auditBidiRows(rows.map((row) => ({ ...row, values: Object.fromEntries(Object.entries(row.values).map(([column, value]) => [column, cleanSafeBidiIssues(value)])) })));
    expect(residual.some(({ autoFixable }) => autoFixable)).toBe(false);
  });

  it('proves the active marks against real HarfBuzz and reads the exact fallback font from the written PDF', async () => {
    const [templateBytes, active] = await Promise.all([m34('clean.pdf'), fonts]);
    const Name = 'مُحَمَّد مَكْتَبٌ';
    const rows = [{ values: { Name }, warnings: [], sourceRowNumber: 7 }];
    const review = await inspectPrepress({ templateBytes, rows, fonts: active, customFont: active.arabic });
    expect(review.findings).toContainEqual(expect.objectContaining({ category: 'tashkeel', fontIntegrity: 'fallback-full', rowIndex: 0, sourceRowNumber: 7 }));
    const result = await preflightRow(templateBytes, { Name }, { fonts: active, customFont: active.arabic });
    expect(result.status, JSON.stringify(result.diagnostics)).toBe('pass');
    const doc = await PDFDocument.load(result.pdfBytes!);
    const form = doc.catalog.lookup(key('AcroForm'), PDFDict);
    const resources = form.lookup(key('DR'), PDFDict).lookup(key('Font'), PDFDict);
    const resource = resources.keys().find((font) => font.decodeText().startsWith('ArabiFormCustom'))!;
    const program = embeddedCustomProgram(doc, resources.get(resource) as Parameters<typeof embeddedCustomProgram>[1], false);
    expect(digest(program.bytes)).toBe(digest(active.arabic));
    const engine = await prepareHarfBuzzFont(program.bytes);
    const original = await prepareHarfBuzzFont(active.arabic);
    expect(engine(Name, 'rtl')).toEqual(original(Name, 'rtl'));
    expect(engine(Name.normalize('NFD').replace(/[\u064b-\u065f]/gu, ''), 'rtl')?.glyphs.length).toBeLessThan(engine(Name, 'rtl')!.glyphs.length);
    const unavailable = await inspectPrepress({ templateBytes, rows, fonts: active, customFont: active.latin });
    expect(unavailable.findings).toContainEqual(expect.objectContaining({ category: 'tashkeel', fontIntegrity: 'unsupported', severity: 'RED' }));
    const unsupported = await prepareRowPreflight(templateBytes, { fonts: active, customFont: active.latin });
    expect((await unsupported({ Name })).diagnostics).toContainEqual(expect.objectContaining({ field: 'Name', code: 'missing-glyphs' }));
  }, 180_000);

  it('enforces native-dispatch exit statuses and cleans an exported roster twice with byte parity', async () => {
    const [templateBytes, dataBytes, active] = await Promise.all([m34('stress.pdf'), m34('stress.csv'), fonts]);
    const input = { mode: 'inspect-prepress', templateBytes, data: { bytes: dataBytes, name: 'stress.csv' }, fonts: active,
      safeMarginMm: 5, strictPrepress: true, cleanBidi: true } as const;
    const before = digest(dataBytes);
    const first = await dispatchCli(input);
    expect(first).toMatchObject({ exitCode: 2, report: { status: 'flagged', changedCells: expect.any(Number) } });
    const csv = first.artifacts.find(({ name }) => name === 'preflight-cleaned-data.csv')!.data as string;
    const replay = await dispatchCli({ ...input, data: { name: 'replay.csv', bytes: new TextEncoder().encode(csv) } });
    expect(replay.report.changedCells).toBe(0);
    expect(replay.artifacts.find(({ name }) => name === 'preflight-cleaned-data.csv')?.data).toBe(csv);
    expect(digest(dataBytes)).toBe(before);
    expect(await dispatchCli({ ...input, cleanBidi: false, strictPrepress: false })).toMatchObject({ exitCode: 0, report: { status: 'flagged' } });
    const clean = await dispatchCli({ ...input, cleanBidi: false, templateBytes: await m34('clean.pdf'), data: undefined });
    expect(clean).toMatchObject({ exitCode: 0, report: { status: 'clean' } });
    expect(clean.artifacts.find(({ name }) => name.endsWith('.csv'))?.data).toContain('AUDIT_COMPLETE');
    expect(() => parseCliArgs(['--mode', 'inspect-prepress', '--safe-margin-mm', '2.99', '--template', 'a.pdf', '--out-dir', '.'])).toThrow(/3 to 15/u);
  });
});
