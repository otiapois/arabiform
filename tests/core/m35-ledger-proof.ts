import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PDFDict, PDFDocument, PDFHexString, PDFName, type PDFRef } from 'pdf-lib';
import { createCustodyManifest } from '../../src/core/audit/custody';
import { consolidateCustodyLedgers, LEDGER_FILENAMES } from '../../src/core/custody/consolidator';
import { buildLedgerArtifacts } from '../../src/core/custody/ledger-exports';
import { embeddedCustomProgram } from '../../src/core/pdf/custom-font';
import { prepareHarfBuzzFont } from '../../src/core/pdf/seal-harfbuzz';
import type { FontBytes } from '../../src/core/pdf/shaping';
import { pageOperators } from './m29-proof';

export async function proveCustodyLedger(root: string, fonts: FontBytes) {
  const phrase = 'مُحَمَّد سَالِم';
  const visibleMixedName = `A01 - ${phrase} (SKU-00123).json`;
  const unsupportedName = 'A02 - 访客名单.json';
  const batchNames = Array.from({ length: 12 }, (_, i) => i === 0 ? visibleMixedName : i === 1 ? unsupportedName
    : i === 2 ? ('B03 ' + 'WWW مُحَمَّد (SKU-00123) '.repeat(23) + '.json') : `Semester archive ${i + 1}.json`);
  const digest = (value: number) => value.toString(16).padStart(64, '0');
  const inputs = batchNames.map((name, i) => {
    const entries = [{ filename: i === 0 ? '00123.pdf' : `record-${i}.pdf`, sha256: digest(100 + i), bytes: 4096 }];
    return {
      name, bytes: new TextEncoder().encode(createCustodyManifest({
        templateSha256: digest(i < 2 ? 1 : i + 8), rosterSha256: digest(20 + i),
      }, {
        entries, ...(i % 2 === 0 && { flattenedEntries: entries.map((entry) => ({ ...entry, sha256: digest(200 + i) })),
          mergedPdfSha256: digest(300 + i) }),
        ...(i === 1 && { redactedFields: ['Name'] }),
      }, { exportScope: 'selected-subset', selectedRowNumbers: [3 + i] })),
    };
  });
  const result = await consolidateCustodyLedgers(inputs);
  assert.equal(result.status, 'ready');
  assert.equal(result.recordCount, 12);
  const files = await buildLedgerArtifacts(result, fonts);
  for (const kind of ['pdf', 'csv', 'xlsx', 'audit'] as const) await writeFile(resolve(root, LEDGER_FILENAMES[kind]), files[kind]);
  const pdf = await PDFDocument.load(files.pdf, { updateMetadata: false });
  assert(pdf.getPageCount() >= 2);
  assert.deepEqual(JSON.parse(pdf.getSubject()!).batches.map(({ name }: { name: string }) => name), batchNames);
  const fontDict = pdf.getPage(0).node.Resources()!.lookup(PDFName.of('Font'), PDFDict);
  const fontRef = fontDict.get(PDFName.of('LedgerArabic')) as PDFRef;
  const arabicProgram = embeddedCustomProgram(pdf, fontRef, false).bytes;
  assert(Buffer.from(arabicProgram).equals(fonts.arabic));
  const run = (await prepareHarfBuzzFont(arabicProgram))(phrase, 'rtl')!;
  const expected = run.glyphs.flatMap(({ id, bbox }, i) => bbox.maxX > bbox.minX && bbox.maxY > bbox.minY
    ? [{ id, advance: run.positions[i]!.xAdvance }] : []);
  const nameSpan = pageOperators(pdf).split('/ActualText ' + PDFHexString.fromText(visibleMixedName).toString())[1]!.split('\nEMC')[0]!;
  const actualIds = [...nameSpan.matchAll(/\/LedgerArabic 10 Tf\n([^]*?)(?=\/LedgerLatin 10 Tf|\nET)/g)]
    .flatMap(([, operators]) => [...operators!.matchAll(/<([0-9a-f]+)> Tj/gi)].map(([, id]) => Number.parseInt(id!, 16)));
  assert.deepEqual(actualIds, expected.map(({ id }) => id));
  return {
    pdf: LEDGER_FILENAMES.pdf, audit: LEDGER_FILENAMES.audit, batchNames,
    templateSha256s: result.batches.map(({ templateSha256 }) => templateSha256),
    recordCount: result.recordCount, visibleMixedName, unsupportedName,
    harfBuzzMarkGlyphs: expected.filter(({ advance }) => advance === 0).length,
  };
}
