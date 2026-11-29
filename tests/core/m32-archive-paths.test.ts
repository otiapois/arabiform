import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { expect, it } from 'vitest';
import { archivePathReport, planArchivePaths, validateArchiveFolderPattern, validateArchivePathPlan } from '../../src/core/archive/path-planner';
import { createCustodyManifest } from '../../src/core/audit/custody';
import { parseCliArgs } from '../../src/core/cli/arguments';
import { dispatchCli } from '../../src/core/cli/dispatch';
import { parseCustodyManifest } from '../../src/core/custody/verify';
import { compareBatches } from '../../src/core/diff/batch-diff';
import { validateMappingPreset, type MappingPresetV16 } from '../../src/core/draft/mapping-preset';
import { preflightPacket } from '../../src/core/packet/assembler';
import { createBatchProcessor } from '../../src/core/worker/batch';
import type { BatchZipResult } from '../../src/core/worker/protocol';
import { makeFilenames } from '../../src/core/roster/filenames';

const names = (paths: ReturnType<typeof planArchivePaths>) => paths.rows.map(({ zipPath }) => zipPath);
const filenameMode = 'preserve-arabic' as const;
const template = await readFile('fixtures/golden/template.pdf');
const fonts = {
  arabic: await readFile('public/fonts/NotoNaskhArabic-Regular.ttf'),
  latin: await readFile('public/fonts/NotoSans-Regular.ttf'),
};
const encoder = new TextEncoder();
const noop = () => {};
const baseCli = ['--template', 'template.pdf', '--roster', 'roster.csv', '--out-dir', 'out'];
const roster = encoder.encode('ID,Name,Region,Dept\r\n00123,مُحَمَّد,A,CON\r\n00123,مُحَمَّد,A,CON\r\n00123,ليلى,B,con\r\n');
const sources = { template, roster, fonts, date: '2026-11-29', rosterName: 'roster.csv', templateName: 'template.pdf' };
const setting = { folderPattern: '{{Region}}/{{Dept}}', filenameMode };
const preset: MappingPresetV16 = {
  version: 16, mapping: { ID: 'ID', Name: 'Name' }, filenamePattern: '{{ID}}.pdf', minFontSize: 8, font: 'auto',
  flattenZip: false, includeCoverSheet: false, alignOverrides: {}, watermark: { kind: 'none' },
  virtualMappings: {}, qrStamp: { placement: 'none' }, coverLanguage: 'auto', imposition: '1-up', groupByColumn: null,
  fieldTypography: {}, approvalSeal: null, conditionalRules: [], fourUpOrder: 'sequential', centerCutGuides: false,
  schemaRules: [], colorMode: 'color', archivePathSettings: setting,
};

it('plans NFC and ASCII paths, disambiguates aliases at each level, and keeps literal tokens inside one segment', () => {
  const rows = [
    { 'Team/Dept': 'E\u0301quipe/Sud', Name: 'مُحَمَّد', ID: '00123' },
    { 'Team/Dept': 'Équipe/Sud', Name: 'مُحَمَّد', ID: '00123' },
    { 'Team/Dept': 'équipe/Sud', Name: 'مُحَمَّد', ID: '00123' },
    { 'Team/Dept': 'COM¹.document', Name: 'مُحَمَّد', ID: '00123' },
  ];
  const unicode = planArchivePaths(rows, '{{ID}}-{{Name}}.pdf', { folderPattern: '{{Team/Dept}}/[[@TODAY_ISO]]', filenameMode }, { localDate: '2026-11-29' });
  expect(unicode.folderColumns).toEqual(['Team/Dept']);
  expect(names(unicode)).toEqual([
    'ÉquipeSud/2026-11-29/00123-مُحَمَّد.pdf', 'ÉquipeSud/2026-11-29/00123-مُحَمَّد_02.pdf',
    'équipeSud_02/2026-11-29/00123-مُحَمَّد.pdf', '_COM¹.document/2026-11-29/00123-مُحَمَّد.pdf',
  ]);
  expect(archivePathReport(unicode, [2, 4]).pathSanitizations.map(({ reasons }) => reasons)).toEqual([
    ['sanitized', 'collision-dedup'], ['reserved-name'],
  ]);
  const ascii = planArchivePaths(rows, '{{ID}}-{{Name}}.pdf', { folderPattern: '{{Team/Dept}}', filenameMode: 'ascii-safe' });
  expect(names(ascii)).toEqual(['EquipeSud/00123-mhmd.pdf', 'EquipeSud/00123-mhmd_02.pdf',
    'equipeSud_02/00123-mhmd.pdf', '_COM1.document/00123-mhmd.pdf']);
  expect(makeFilenames(rows, '{{ID}}.pdf')).toEqual(['00123.pdf', '00123-2.pdf', '00123-3.pdf', '00123-4.pdf']);
});

it('rejects structural traversal before interpolation and budgets both UTF-16 and UTF-8 without splitting graphemes', () => {
  for (const pattern of ['/root', '\\root', 'C:local', 'C:/root', 'a//b', 'a/./b', 'a/../b', 'a/．．', 'a/\u200e../b',
    'a/b/c/d/e', 'a/{{broken', 'a／b']) {
    expect(() => validateArchiveFolderPattern(pattern), JSON.stringify(pattern)).toThrow('invalid-archive-folder-pattern');
  }
  const Folder = '🙂漢'.repeat(500);
  const Name = 'מִ'.repeat(1000);
  const rows = [{ Folder, Name, ID: '00123' }, { Folder, Name, ID: '00123' }];
  const plan = planArchivePaths(rows, '{{ID}}-{{Name}}.pdf', { folderPattern: '1/{{Folder}}/3/4', filenameMode });
  validateArchivePathPlan(plan, rows.length);
  for (const { zipPath } of plan.rows) {
    expect(zipPath.length).toBeLessThanOrEqual(180);
    expect(zipPath.includes('00123-')).toBe(true);
    expect(zipPath.split('/').every((part) => Buffer.byteLength(part) <= 255)).toBe(true);
  }
  expect(plan.rows[1]?.filename).toMatch(/_02\.pdf$/);
  expect(plan.rows[1]?.pathSanitizations).toContain('truncated');
  const shortened = planArchivePaths([{ Name: 'AUX....' + 'X'.repeat(200) }], '{{Name}}.pdf', { folderPattern: 'A/B/C/D', filenameMode });
  expect(shortened.rows[0]?.filename).toMatch(/^_AUX/);
});

it('roundtrips v16, applies single-flag overrides, and blocks invalid and protected folder settings before output', async () => {
  expect(validateMappingPreset(preset)).toEqual(preset);
  const { archivePathSettings, ...legacy } = preset;
  expect(validateMappingPreset({ ...legacy, version: 15 })).toEqual({ ...legacy, version: 15 });
  expect(validateMappingPreset({ ...preset, groupByColumn: 'Dept' })).toBeUndefined();
  expect(validateMappingPreset({ ...preset, archivePathSettings: { ...archivePathSettings, folderPattern: '../' } })).toBeUndefined();
  const preflight = async (...flags: string[]) => {
    const command = parseCliArgs(['--mode', 'preflight', ...baseCli, ...flags]);
    if (command.mode !== 'preflight') throw new Error('missing preflight options');
    return dispatchCli({ mode: 'preflight', command, sources: { ...sources, presetJson: JSON.stringify(preset) } });
  };
  const report = await preflight('--filename-mode', 'ascii-safe');
  expect(report).toMatchObject({ exitCode: 0, report: { plannedArchivePaths: [
    { rowNumber: 1, path: 'A/_CON/00123.pdf' },
    { rowNumber: 2, path: 'A/_CON/00123_02.pdf' },
    { rowNumber: 3, path: 'B/_con/00123.pdf' },
  ] } });
  expect(report.artifacts[0]?.data).toMatch(/zipPath,pathSanitizations\r\n/);
  const cases = [
    ['invalid-archive-folder-pattern', '--folder-pattern', '../{{Name}}'],
    ['archive-unknown-folder-column', '--folder-pattern', '{{Missing}}'],
    ['archive-path-grouping-conflict', '--group-by', 'Dept'],
    ['redaction-protected-archive-folder', '--folder-pattern', 'Review/{{Name}}', '--redact-field', 'Name=full-mask'],
  ];
  for (const [code, ...flags] of cases) {
    const result = await preflight(...flags);
    expect(result).toMatchObject({ exitCode: 2, artifacts: [], report: { issues: [{ code }] } });
    expect(JSON.stringify(result)).not.toContain('مُحَمَّد');
  }
});

it('writes matching nested editable and packet ZIPs and binds custody checks to the full member directory', async () => {
  const command = parseCliArgs(['--mode', 'fill', ...baseCli, '--folder-pattern', setting.folderPattern, '--strict']);
  if (command.mode !== 'fill') throw new Error('missing fill options');
  const result = await dispatchCli({ mode: 'fill', command, sources: { ...sources, presetJson: JSON.stringify(preset) } });
  expect(result.exitCode).toBe(0);
  const zipped = result.artifacts[0]!.data as Uint8Array;
  const manifestJson = result.artifacts[3]!.data as string;
  const pdfs = unzipSync(zipped);
  const receipt = await parseCustodyManifest(manifestJson);
  expect(Object.keys(pdfs)).toEqual(receipt.plannedArchivePaths?.map(({ path }) => path));
  const good = await dispatchCli({ mode: 'verify', manifestJson, source: { variant: 'editable', inputs: [
    { filename: '00123.pdf', logicalPath: 'D:/Downloads/A/_CON/00123.pdf', bytes: pdfs['A/_CON/00123.pdf']! },
    { filename: '00123.pdf', logicalPath: 'D:/Downloads/B/_con/00123.pdf', bytes: pdfs['B/_con/00123.pdf']! },
  ] } });
  expect(good.exitCode).toBe(0);
  const wrong = await dispatchCli({ mode: 'verify', manifestJson, source: { variant: 'editable', inputs: [
    { filename: '00123.pdf', logicalPath: 'D:/Downloads/A/_CON/00123.pdf', bytes: pdfs['B/_con/00123.pdf']! },
  ] } });
  expect(wrong).toMatchObject({ exitCode: 2, report: { status: 'TAMPERED_BYTE_MISMATCH' } });
  expect((await compareBatches(zipped, zipped)).counts.unchanged).toBe(3);
  const packet = await preflightPacket({ templates: [{ bytes: template, name: 'one.pdf' }, { bytes: template, name: 'two.pdf' }],
    roster: { bytes: roster, name: sources.rosterName }, fonts, filenamePattern: '{{ID}}.pdf', archivePathSettings: setting });
  if (packet.status !== 'checked') throw new Error(JSON.stringify(packet.issues));
  const output = await packet.assemble();
  expect(Object.keys(unzipSync(output.zipBytes))).toEqual(Object.keys(pdfs));
  expect(output.manifest.plannedArchivePaths).toEqual(receipt.plannedArchivePaths);
});

it('retains original suffix and row identity for subsets and guards protected archive columns at the ZIP worker', async () => {
  const cells = [{ Name: 'Personal', ID: '00123' }, { Name: 'Personal', ID: '00123' }];
  const options = { fonts, maskPolicies: { Name: 'full-mask' as const } };
  const safe = planArchivePaths(cells, '{{ID}}.pdf', { folderPattern: '', filenameMode });
  const blocked = planArchivePaths(cells, '{{ID}}.pdf', { folderPattern: '{{Name}}', filenameMode });
  const run = createBatchProcessor();
  const { custody } = await run({ phase: 'preflight', input: { template, roster, rows: cells, options,
    archiveProtectedColumns: ['Name'] } }, noop) as { custody: Parameters<typeof createCustodyManifest>[0] };
  const filenames = safe.rows.map(({ filename }) => filename);
  const job = { phase: 'zip' as const, filenames, rowSelection: [2] };
  await expect(run({ ...job, archivePaths: blocked }, noop)).rejects.toThrow('redaction-protected-archive-folder');
  const zipped = await run({ ...job, archivePaths: safe }, noop) as BatchZipResult;
  expect(Object.keys(unzipSync(zipped.bytes))).toEqual(['00123_02.pdf']);
  const manifest = createCustodyManifest(custody, zipped, { exportScope: 'selected-subset', selectedRowNumbers: [2] });
  const receipt = await parseCustodyManifest(manifest);
  expect(receipt.plannedArchivePaths).toEqual([{ rowNumber: 2, path: '00123_02.pdf' }]);
  expect(receipt.redactedFields).toEqual(['Name']);
  await expect(parseCustodyManifest(manifest.replace('00123_02.pdf', 'unrelated.pdf'))).rejects.toThrow('custody-invalid-manifest');
});
