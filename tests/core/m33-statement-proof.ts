import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PDFDocument, PDFName } from 'pdf-lib';
import { prepareSealHarfBuzz } from '../../src/core/pdf/seal-harfbuzz';
import { createShaper, type FontBytes } from '../../src/core/pdf/shaping';
import { readRoster } from '../../src/core/roster';
import { prepareStatements, STATEMENT_CURRENCY_COLUMN, STATEMENT_GROUP_KEY } from '../../src/core/statement/data';
import { createStatementPack } from '../../src/core/statement/engine';
import { layoutStatement } from '../../src/core/statement/layout';
import { chromaticOperator, pageOperators } from './m29-proof';

export async function proveStatementPack(root: string, fixtureRoot: string, fonts: FontBytes) {
  const rosterName = 'synthetic-bilingual-statements.csv';
  const roster = await readFile(resolve(fixtureRoot, 'fixtures/m33', rosterName));
  const input = { rosterName, fonts, monochromePrint: true };
  const result = await createStatementPack({ ...input, roster });
  assert(result.status === 'ready', JSON.stringify(result.status === 'blocked' ? result.issues : null));
  assert.deepEqual(result.manifest.documents.map(({ documentId, pageCount, itemCount, grandTotalCents }) =>
    [documentId, pageCount, itemCount, grandTotalCents]), [['00123', 2, 24, '47808'], ['00007', 1, 2, '12500'], ['00042', 1, 1, '4250']]);
  const { sheets } = await readRoster(roster, rosterName);
  const data = prepareStatements(sheets[0]!);
  assert(data.status === 'ready');
  const shaper = createShaper(fonts, 'auto', undefined, await prepareSealHarfBuzz(fonts));
  const pages = data.documents.map((document) => {
    const layout = layoutStatement(shaper, document, STATEMENT_GROUP_KEY, STATEMENT_CURRENCY_COLUMN);
    assert('pages' in layout);
    return layout.pages.map(({ texts, sourceRowNumbers }) => ({
      sourceRowNumbers, texts: texts.map(({ value, rect, placement }) => ({ value, rect, lines: placement.lines.length })),
    }));
  });
  const sample = data.documents[0]!.items[0]!.description;
  const plainSample = sample.replace(/\p{M}/gu, '');
  assert.notEqual(plainSample, sample);
  const comparison = new TextEncoder().encode(new TextDecoder().decode(roster).replace(sample, plainSample));
  const control = await createStatementPack({ ...input, roster: comparison });
  assert(control.status === 'ready');

  for (const bytes of [...result.documents.map(({ bytes }) => bytes), result.mergedPdfBytes]) {
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    assert(!pdf.catalog.has(PDFName.of('AcroForm')));
    for (const index of pdf.getPageIndices()) {
      const operators = pageOperators(pdf, index);
      assert(!chromaticOperator.test(operators), 'non-DeviceGray PDF operator in monochrome statement');
      assert.match(operators, /(?:^|\n)0 g\n/);
    }
  }
  const names = { roster: 'm33-source.csv', zip: 'm33-statements.zip', merged: 'm33-merged.pdf',
    receipt: 'm33-custody-manifest.json', plain: 'm33-no-harakat.pdf' };
  await Promise.all([
    writeFile(resolve(root, names.roster), roster), writeFile(resolve(root, names.zip), result.zipBytes),
    writeFile(resolve(root, names.merged), result.mergedPdfBytes), writeFile(resolve(root, names.receipt), result.manifestJson),
    writeFile(resolve(root, names.plain), control.documents[0]!.bytes),
  ]);
  return { ...names, pages, sample, plainSample };
}
