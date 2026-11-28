import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { expect, it, vi } from 'vitest';
import { createCustodyManifest } from '../../src/core/audit/custody';
import { parseCliArgs } from '../../src/core/cli/arguments';
import { parseCustodyManifest, verifyCustodyPdf } from '../../src/core/custody/verify';
import { parseBatchDraft, serializeBatchDraft, type BatchDraft } from '../../src/core/draft/batch-draft';
import { validateMappingPreset, type MappingPresetV15 } from '../../src/core/draft/mapping-preset';
import { planGroupedOutput, SPLIT_CUSTODY_PATH } from '../../src/core/export/grouping';
import { preflightPacket } from '../../src/core/packet/assembler';
import { preflightRow } from '../../src/core/pdf';
import { grayContrastAgainstPaper, relativeLuminance } from '../../src/core/pdf/monochrome';
import { BUILT_IN_SEAL_PRESETS } from '../../src/core/pdf/seal-presets';
import { readRoster } from '../../src/core/roster';
import { createBatchProcessor } from '../../src/core/worker/batch';
import type { BatchMergedResult, BatchPreflightResult, BatchSplitResult, BatchZipResult } from '../../src/core/worker/protocol';
import { chromaticOperator, monochromeFixture, pageOperators, pdfOperators, textWidgetStream } from './m29-proof';

const [arabic, latin] = await Promise.all([
  readFile('public/fonts/NotoNaskhArabic-Regular.ttf'), readFile('public/fonts/NotoSans-Regular.ttf'),
]);
const fonts = { arabic, latin };
const colorMode = 'monochrome-print' as const;
const values = { Name: 'مُحَمَّد سَالِم', ID: '00123' };
const encoder = new TextEncoder();
const decoder = new TextDecoder();

vi.setConfig({ testTimeout: 180_000 });

it('scopes DeviceGray to new text appearances and leaves colored imported content and untouched widget bytes intact', async () => {
  const source = await monochromeFixture({ colored: true, color: 0.11, rotation: 90 });
  const results = await Promise.all([
    preflightRow(source, values, { fonts }),
    preflightRow(source, values, { fonts, colorMode: 'color' }),
    preflightRow(source, values, { fonts, colorMode }),
  ]);
  expect(results.map(({ status }) => status)).toEqual(['pass', 'pass', 'pass']);
  expect(results[0]!.pdfBytes).toEqual(results[1]!.pdfBytes);
  const [original, color, mono] = await Promise.all([source, results[0]!.pdfBytes!, results[2]!.pdfBytes!]
    .map((bytes) => PDFDocument.load(bytes, { updateMetadata: false })));
  expect(pageOperators(mono!)).toBe(pageOperators(original!));
  expect(pageOperators(mono!)).toMatch(chromaticOperator);
  expect(textWidgetStream(mono!, 'Keep').getContents()).toEqual(textWidgetStream(original!, 'Keep').getContents());
  expect(mono!.getForm().getTextField('Keep').getText()).toBe('KEEP 00109');
  expect(pdfOperators(textWidgetStream(color!, 'Name'))).toMatch(chromaticOperator);
  for (const [field, value] of Object.entries(values)) {
    const appearance = pdfOperators(textWidgetStream(mono!, field));
    expect(appearance).not.toMatch(chromaticOperator);
    expect(appearance).toMatch(/^1 g$/m);
    expect(appearance).toMatch(/^0 G$/m);
    expect(appearance).toMatch(/^0 g$/m);
    expect(mono!.getForm().getTextField(field).getText()).toBe(value);
  }
});

it('reports exact generated-ink ratios in merged, grouped, editable, packet and certificate outputs only when enabled', async () => {
  const template = await monochromeFixture();
  const roster = encoder.encode('Name,ID,Group\nمُحَمَّد سَالِم,00123,Alpha\nسَلْمَى بِنْت يَاسِين,00007,Beta\n');
  const sheet = (await readRoster(roster, 'synthetic.csv')).sheets[0]!;
  const rows = sheet.rows.map(({ values }) => ({ Name: values.Name!, ID: values.ID! }));
  const grouping = planGroupedOutput(sheet.rows, 'Group', '{{ID}}.pdf');
  const run = createBatchProcessor();
  const idle = () => {};
  const checked = await run({ phase: 'preflight', input: { template, roster, rows, options: { fonts } } }, idle) as BatchPreflightResult;
  expect(checked.rows.map(({ status }) => status)).toEqual(['pass', 'pass']);
  const filenames = ['00123.pdf', '00007.pdf'];
  const coverSheet = { filenames, templateName: 'synthetic.pdf', coverLanguage: 'bilingual', locale: 'en' } as const;
  const print = { coverSheet, colorMode, approvalSeal: { ...BUILT_IN_SEAL_PRESETS.approved, placement: 'top-left' },
    watermark: { kind: 'draft', opacity: 0.23, angle: 45 }, qrStamp: { custodyRecord: true, placement: 'bottom-right', sizePt: 72 },
    imposition: '4-up', fourUp: { fourUpOrder: 'sequential', centerCutGuides: true } } as const;
  const merged = await run({ phase: 'merged', ...print }, idle) as BatchMergedResult;
  const expected = { monochromeProof: true, colorSpace: 'DeviceGray',
    contrastRatios: { text: 21, qr: 21, seal: 21, watermark: grayContrastAgainstPaper(0.25, 0.23),
      coverRule: grayContrastAgainstPaper(0.35), trimMarks: grayContrastAgainstPaper(0.35), centerCutGuides: grayContrastAgainstPaper(0.55) } };
  expect(merged).toMatchObject(expected);
  const direct = createCustodyManifest(checked.custody, merged, { exportScope: 'all-ready', selectedRowNumbers: [1, 2] });
  const parsed = await parseCustodyManifest(direct);
  expect(parsed).toMatchObject(expected);
  await expect(verifyCustodyPdf(parsed, { filename: 'arabiform-merged.pdf', bytes: merged.bytes }))
    .resolves.toMatchObject({ status: 'VERIFIED_EXACT_MATCH' });
  await expect(parseCustodyManifest(direct.replace('"DeviceGray"', '"DeviceRGB"'))).rejects.toThrow('custody-invalid-manifest');
  await expect(parseCustodyManifest(direct.replace('"qr": 21', '"qr": 6'))).rejects.toThrow('custody-invalid-manifest');
  const certificate = await run({ phase: 'certificate', merged, names: {
    templateName: 'synthetic.pdf', rosterName: '访客名单.csv', outputName: 'arabiform-merged.pdf',
  } }, idle) as Uint8Array;
  const certificateDoc = await PDFDocument.load(certificate);
  expect(certificateDoc.getPageCount()).toBe(1);
  expect(JSON.parse(certificateDoc.getSubject()!)).toMatchObject({ ...expected, rosterName: '访客名单.csv' });
  expect(pageOperators(certificateDoc)).not.toMatch(chromaticOperator);

  const split = await run({ phase: 'split', grouping, ...print }, idle) as BatchSplitResult;
  const splitReceipt = await parseCustodyManifest(decoder.decode(unzipSync(split.bytes)[SPLIT_CUSTODY_PATH]!));
  expect(splitReceipt).toMatchObject(expected);
  const editable = await run({ phase: 'zip', filenames, grouping, colorMode, approvalSeal: print.approvalSeal }, idle) as BatchZipResult;
  expect(editable).toMatchObject({ ...expected, contrastRatios: { text: 21 } });
  expect(editable.contrastRatios).toEqual({ text: 21 });
  const preview = await run({ phase: 'preview', rowIndex: 0, ...print }, idle) as Uint8Array;
  const previewDoc = await PDFDocument.load(preview);
  expect(pageOperators(previewDoc)).toMatch(/^0 G$/m);
  expect(pageOperators(previewDoc)).toMatch(/^0\.25 g$/m);
  expect(pdfOperators(textWidgetStream(previewDoc, 'Name'))).not.toMatch(chromaticOperator);

  const packet = await preflightPacket({ templates: [{ bytes: template, name: 'one.pdf' }, { bytes: template, name: 'two.pdf' }],
    roster: { bytes: roster, name: 'synthetic.csv' }, fonts, colorMode, includeCover: true });
  if (packet.status !== 'checked') throw new Error(JSON.stringify(packet.issues));
  const assembled = await packet.assemble();
  expect(assembled.manifest).toMatchObject({ ...expected, contrastRatios: { text: 21 } });
  expect(assembled.manifest.contrastRatios).toEqual({ text: 21 });
  const packetDoc = await PDFDocument.load(unzipSync(assembled.zipBytes)[assembled.manifest.outputs[0]!.path]!);
  expect(packetDoc.getPageCount()).toBe(3);
  expect(pageOperators(packetDoc)).toMatch(/^0 g$/m);
  expect(pageOperators(packetDoc)).not.toMatch(chromaticOperator);
  const defaultExport = await run({ phase: 'zip', filenames }, idle) as BatchZipResult;
  expect(defaultExport).not.toHaveProperty('monochromeProof');
  expect(JSON.parse(createCustodyManifest(checked.custody, defaultExport))).not.toHaveProperty('contrastRatios');
});

it('validates explicit preset and draft mode, CLI boundaries, and WCAG channel linearization', async () => {
  const prior = validateMappingPreset(JSON.parse(await readFile('fixtures/m26/gcc-payroll-preset-v13.json', 'utf8')));
  if (prior?.version !== 13) throw new Error('Missing v13 test preset');
  const current: MappingPresetV15 = { ...prior, version: 15, colorMode, approvalSeal: BUILT_IN_SEAL_PRESETS.approved,
    mapping: { ID: 'ID' }, fieldTypography: {}, alignOverrides: {}, conditionalRules: [], schemaRules: [], groupByColumn: null };
  expect(validateMappingPreset(current)).toEqual(current);
  expect(validateMappingPreset({ ...current, colorMode: 'rgb' })).toBeUndefined();
  expect(validateMappingPreset(prior)).not.toHaveProperty('colorMode');
  const source = { templateSha256: '1'.repeat(64), rosterSha256: '2'.repeat(64), sheetName: 'Sheet1',
    fields: ['ID'], columns: ['ID'], rowCount: 1 };
  const draft: BatchDraft = { kind: 'arabiform-batch-draft', version: 1, source, settings: current, edits: {}, hygiene: [], customFontSha256: null };
  expect(parseBatchDraft(serializeBatchDraft(draft), source)).toEqual(draft);
  const files = ['--template', 'in.pdf', '--roster', 'in.csv', '--out-dir', 'out'];
  expect(parseCliArgs(['--mode', 'fill', '--monochrome-print', ...files])).toMatchObject({ mode: 'fill', monochromePrint: true });
  expect(parseCliArgs(['--mode', 'packet', '--monochrome-print', ...files, '--template', 'two.pdf']))
    .toMatchObject({ mode: 'packet', monochromePrint: true });
  expect(() => parseCliArgs(['--mode', 'preflight', '--monochrome-print', ...files])).toThrow(/unavailable/);
  expect(relativeLuminance(1, 0, 0)).toBe(0.2126);
  expect(relativeLuminance(0.5, 0.5, 0.5)).toBeCloseTo(0.21404114048223255, 15);
  expect(grayContrastAgainstPaper(0.2)).toBeGreaterThanOrEqual(10);
});
