import { readFile } from 'node:fs/promises';
import { decodePDFRawStream, PDFArray, PDFDocument, PDFHexString, PDFName, PDFRawStream } from 'pdf-lib';
import { expect, it } from 'vitest';
import { parseBatchDraft, serializeBatchDraft, type BatchDraft } from '../../src/core/draft/batch-draft';
import { validateMappingPreset, type MappingPresetV14 } from '../../src/core/draft/mapping-preset';
import { layoutSealLabels } from '../../src/core/pdf/approval-seal';
import { createStampedPreview } from '../../src/core/pdf/exports';
import { prepareSealHarfBuzz } from '../../src/core/pdf/seal-harfbuzz';
import { BUILT_IN_SEAL_PRESETS, parseSealPreset, SEAL_INK_HEX, SEAL_PRESET_IDS, serializeSealPreset } from '../../src/core/pdf/seal-presets';
import { createShaper } from '../../src/core/pdf/shaping';
import { createBatchProcessor } from '../../src/core/worker/batch';
import type { BatchPreflightResult } from '../../src/core/worker/protocol';

const fonts = {
  arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'),
  latin: await readFile('public/fonts/NotoSans-Regular.ttf'),
};
const key = PDFName.of;

it('ships the five exact Arabic and English presets with independently checked white-paper ink contrast', async () => {
  const pairs = [['APPROVED', 'معتمد'], ['CONFIDENTIAL', 'سري للغاية'], ['DRAFT', 'مسودة'],
    ['PAID', 'مدفوع'], ['CERTIFIED COPY', 'صورة طبق الأصل']];
  const shaper = createShaper(fonts, 'auto', undefined, await prepareSealHarfBuzz(fonts));
  for (const [index, id] of SEAL_PRESET_IDS.entries()) {
    const seal = BUILT_IN_SEAL_PRESETS[id];
    expect([seal.labelEn, seal.labelAr]).toEqual(pairs[index]);
    expect(parseSealPreset(serializeSealPreset(seal))).toEqual(seal);
    expect(layoutSealLabels(seal, shaper).map(({ text }) => text)).toEqual([seal.labelAr, seal.labelEn]);
  }
  for (const hex of Object.values(SEAL_INK_HEX)) {
    const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255);
    const [red, green, blue] = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    expect(1.05 / (0.2126 * red! + 0.7152 * green! + 0.0722 * blue! + 0.05)).toBeGreaterThan(7);
  }
});

it('keeps the older approval seal shape strict and roundtrips v14 with the same local batch draft source', async () => {
  const v13 = validateMappingPreset(JSON.parse(await readFile('fixtures/m26/gcc-payroll-preset-v13.json', 'utf8')));
  expect(v13?.version).toBe(13);
  if (v13?.version !== 13) throw new Error('Missing v13 test fixture');
  const seal = { ...BUILT_IN_SEAL_PRESETS.approved, subline: '{{Date}}' } as const;
  const { mapping, ...settings } = v13;
  const v14: MappingPresetV14 = { ...settings, version: 14, approvalSeal: seal, mapping: {}, schemaRules: [],
    alignOverrides: {}, fieldTypography: {}, virtualMappings: {}, conditionalRules: [], groupByColumn: null };
  expect(validateMappingPreset(v14)).toEqual(v14);
  expect(validateMappingPreset({ ...v14, version: 13 })).toBeUndefined();
  expect(validateMappingPreset({ ...v14, approvalSeal: null })).toBeUndefined();
  const oldSeal = { placement: 'top-left', labelAr: 'معتمد', labelEn: 'APPROVED', issueDate: '2028-02-29' };
  expect(validateMappingPreset({ ...v13, approvalSeal: oldSeal })).toMatchObject({ approvalSeal: oldSeal });
  expect(validateMappingPreset({ ...v14, approvalSeal: oldSeal })).toBeUndefined();
  const source = { templateSha256: '1'.repeat(64), rosterSha256: '2'.repeat(64), sheetName: 'Payroll',
    fields: Object.keys(mapping), columns: ['Name'], rowCount: 1 };
  const draft: BatchDraft = { kind: 'arabiform-batch-draft', version: 1, source, settings: v14, edits: {}, hygiene: [], customFontSha256: null };
  expect(parseBatchDraft(serializeBatchDraft(draft), source)).toEqual(draft);
});

async function makeForm() {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const page = doc.addPage([260, 360]);
  doc.getForm().createTextField('ID').addToPage(page, { x: 80, y: 160, width: 80, height: 24 });
  return { doc, page };
}

it('blocks invalid or undersized TrimBox and unsupported text through the normal stamp preview transaction', async () => {
  const seal = { settings: BUILT_IN_SEAL_PRESETS.paid, fonts };
  const { doc, page } = await makeForm();
  page.setTrimBox(25, 30, 100, 90);
  await expect(createStampedPreview(await doc.save(), seal)).rejects.toMatchObject({ code: 'approval-seal-page-too-small', pageNumber: 1 });
  page.node.set(key('TrimBox'), doc.context.obj([0, 0, 'not a number', 290]));
  await expect(createStampedPreview(await doc.save(), seal)).rejects.toMatchObject({ code: 'approval-seal-page-too-small', pageNumber: 1 });
  page.setTrimBox(15, 15, 230, 310);
  await expect(createStampedPreview(await doc.save(), { settings: { ...seal.settings, labelEn: '🧪' }, fonts }))
    .rejects.toMatchObject({ code: 'approval-seal-text-unrenderable' });
});

it('resolves the worker batch date and source fingerprints in the actual vector PDF preview', async () => {
  const { doc } = await makeForm();
  const run = createBatchProcessor();
  const idle = () => {};
  const template = await doc.save();
  const roster = new TextEncoder().encode('ID\n00123\n');
  const checked = await run({ phase: 'preflight', input: { template, roster, rows: [{ ID: '00123' }], localDate: '2028-02-29',
    options: { fonts } } }, idle) as BatchPreflightResult;
  const { templateSha256, rosterSha256 } = checked.custody;
  for (const [subline, resolved] of [['{{Date}}', '2028-02-29'], ['{{BatchId}}', templateSha256.slice(0, 8) + '-' + rosterSha256.slice(0, 8)]] as const) {
    const approvalSeal = { ...BUILT_IN_SEAL_PRESETS.paid, subline };
    const bytes = await run({ phase: 'preview', rowIndex: 0, approvalSeal }, idle);
    expect(bytes).toBeInstanceOf(Uint8Array);
    const preview = await PDFDocument.load(bytes as Uint8Array);
    const streams = preview.getPage(0).node.Contents() as PDFArray;
    const content = streams.asArray().map((ref) => {
      const raw = preview.context.lookup(ref);
      return raw instanceof PDFRawStream ? new TextDecoder().decode(decodePDFRawStream(raw).decode()) : '';
    }).join('\n');
    expect(content).toContain('/ActualText ' + PDFHexString.fromText(resolved).toString());
    expect(preview.getForm().getTextField('ID').getText()).toBe('00123');
  }
});
