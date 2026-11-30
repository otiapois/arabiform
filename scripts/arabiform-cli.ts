import { lstat, mkdir, open, readFile, readdir, realpath, stat, unlink, type FileHandle } from 'node:fs/promises';
import { basename, dirname, join, parse, resolve, sep } from 'node:path';
import { CLI_USAGE, CliUsageError, isSafeLocalComponent, isSafeLocalPath, parseCliArgs, type CliCommand } from '../src/core/cli/arguments';
import { dispatchCli, type CliJob } from '../src/core/cli/dispatch';
import { LEDGER_NOTICE, MAX_LEDGER_MANIFEST_BYTES, MAX_LEDGER_MANIFESTS, MAX_LEDGER_TOTAL_BYTES,
  type LedgerBatchReference } from '../src/core/custody/consolidator';
import { BatchDiffError, MAX_BATCH_ZIP_BYTES } from '../src/core/diff/batch-diff';
import { MAX_SEAL_PRESET_BYTES } from '../src/core/pdf/seal-presets';
import { MIGRATED_PRESET_FILENAME } from '../src/core/template/diff-migrator';

function nativePath(path: string) {
  if (!isSafeLocalPath(path) || process.platform !== 'win32' && (path.includes('\\') || /^[A-Za-z]:/.test(path))) {
    throw new CliUsageError('Unsafe local path: ' + path);
  }
  return resolve(path);
}

async function localInput(path: string, kind: 'file' | 'directory') {
  const actual = await realpath(nativePath(path));
  // Resolve explicitly supplied input links and reject UNC and device targets.
  // A filesystem root can be an input directory via "." at that root.
  if (actual !== parse(actual).root || /^[\\/]{2}/.test(actual)) nativePath(actual);
  const info = await stat(actual);
  if (kind === 'file' ? !info.isFile() : !info.isDirectory()) throw new Error('Expected a regular ' + kind + ': ' + path);
  return actual;
}

async function readLocal(path: string) {
  return readFile(await localInput(path, 'file'));
}

async function readSealPresetFile(path: string) {
  const file = await open(await localInput(path, 'file'), 'r');
  try {
    const bytes = new Uint8Array(MAX_SEAL_PRESET_BYTES + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    return bytes.subarray(0, offset);
  } finally {
    await file.close();
  }
}

async function readBatchInput(path: string, batch: BatchDiffError['batch']) {
  const file = await open(await localInput(path, 'file'), 'r');
  try {
    const { size } = await file.stat();
    if (size > MAX_BATCH_ZIP_BYTES) throw new BatchDiffError(batch, 'zip-limit');
    const bytes = new Uint8Array(size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, offset);
      if (!bytesRead) return bytes.subarray(0, offset);
      offset += bytesRead;
    }
    throw new BatchDiffError(batch, offset > MAX_BATCH_ZIP_BYTES ? 'zip-limit' : 'invalid-zip');
  } finally {
    await file.close();
  }
}

class LedgerSizeError extends Error {
  constructor(readonly reason: 'size-limit' | 'total-bytes-limit', readonly batch: LedgerBatchReference) {
    super(reason);
  }
}

async function readLedgerSources(paths: readonly string[]) {
  if (paths.length < 2 || paths.length > MAX_LEDGER_MANIFESTS) {
    // The common analysis reports the count without opening any of these paths.
    return paths.map((path) => ({ name: basename(path), bytes: new Uint8Array() }));
  }
  const sources = [];
  let remaining = MAX_LEDGER_TOTAL_BYTES;
  for (const [index, path] of paths.entries()) {
    const name = basename(path);
    const file = await open(await localInput(path, 'file'), 'r');
    try {
      const { size } = await file.stat();
      if (size > MAX_LEDGER_MANIFEST_BYTES || size > remaining) {
        throw new LedgerSizeError(size > MAX_LEDGER_MANIFEST_BYTES ? 'size-limit' : 'total-bytes-limit', { index: index + 1, name });
      }
      const bytes = new Uint8Array(size + 1);
      let offset = 0;
      while (offset < bytes.length) {
        const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, offset);
        if (!bytesRead) break;
        offset += bytesRead;
      }
      if (offset !== size) throw new Error('Manifest size changed during intake: ' + path);
      sources.push({ name, bytes: bytes.subarray(0, size) });
      remaining -= size;
    } finally {
      await file.close();
    }
  }
  return sources;
}

async function readPdfFiles(paths: readonly string[]) {
  const inputs = [];
  for (const path of paths) {
    const logicalPath = nativePath(path);
    inputs.push({ filename: basename(logicalPath), parentFolder: basename(dirname(logicalPath)),
      logicalPath: logicalPath.split(sep).join('/'), bytes: await readLocal(path) });
  }
  return inputs;
}

async function loadFonts() {
  const [arabic, latin] = await Promise.all([
    readFile(new URL('../public/fonts/NotoNaskhArabic-Regular.ttf', import.meta.url)),
    readFile(new URL('../public/fonts/NotoSans-Regular.ttf', import.meta.url)),
  ]);
  return { arabic, latin };
}

async function loadJob(command: Exclude<CliCommand, { mode: 'help' }>, date: string): Promise<{ job: CliJob; outDir?: string }> {
  if (command.mode === 'tafqeet' || command.mode === 'hijri-date') return { job: command };
  if (command.mode === 'saudi-eosb') {
    const { outDir, mode, input } = command;
    if (outDir !== undefined) nativePath(outDir);
    return { outDir, job: { mode, input, includeHandoff: outDir !== undefined } };
  }
  if (command.mode === 'saudi-nitaqat') {
    const { outDir, mode, input } = command;
    if (outDir !== undefined) nativePath(outDir);
    return { outDir, job: { mode, input, ...(outDir !== undefined && { loadFonts }) } };
  }
  if (command.mode === 'merge-ledgers') {
    nativePath(command.outDir);
    return { outDir: command.outDir, job: { mode: command.mode, sources: await readLedgerSources(command.manifests),
      options: command.options, loadFonts } };
  }
  if (command.mode === 'inspect-prepress') {
    const { outDir, template, data, sheet, safeMarginMm, strictPrepress, cleanBidi } = command;
    nativePath(outDir);
    const [templateBytes, dataBytes, fonts] = await Promise.all([readLocal(template), data && readLocal(data), loadFonts()]);
    return { outDir, job: { mode: 'inspect-prepress', templateBytes, data: data && dataBytes ? { bytes: dataBytes, name: basename(data), sheet } : undefined,
      fonts, safeMarginMm, strictPrepress, cleanBidi } };
  }
  if (command.mode === 'statement-pack') {
    const { outDir, roster, sheet, groupKey, currencyColumn, monochromePrint } = command;
    nativePath(outDir);
    const [bytes, fonts] = await Promise.all([readLocal(roster), loadFonts()]);
    return { outDir, job: { mode: 'statement-pack', input: {
      roster: bytes, rosterName: basename(roster), sheetName: sheet, fonts, groupKey, currencyColumn, monochromePrint,
    } } };
  }
  if (command.mode === 'diff-batch') {
    nativePath(command.outDir);
    const [previous, next, fonts] = await Promise.all([
      readBatchInput(command.previous, 'previous'), readBatchInput(command.next, 'next'), loadFonts(),
    ]);
    return { outDir: command.outDir, job: { mode: 'diff-batch', previous, next, fonts } };
  }
  if (command.mode === 'diff-template') {
    const { outDir, old, new: revised, preset, renameMap } = command;
    nativePath(outDir);
    const [oldBytes, newBytes, presetBytes, renameMapBytes] = await Promise.all([
      readLocal(old), readLocal(revised), preset && readLocal(preset), renameMap && readLocal(renameMap),
    ]);
    const utf8 = new TextDecoder('utf-8', { fatal: true });
    return { outDir, job: { mode: 'diff-template', old: oldBytes, new: newBytes,
      presetJson: presetBytes ? utf8.decode(presetBytes) : undefined,
      renameMapJson: renameMapBytes ? utf8.decode(renameMapBytes) : undefined } };
  }
  if (command.mode === 'packet') {
    const { outDir, templates, roster, mappings, sheet, groupBy, cover, monochromePrint, lookup, archivePathSettings } = command;
    nativePath(outDir);
    const [templateFiles, rosterBytes, fonts, mappingsBytes, lookupBytes] = await Promise.all([
      readPdfFiles(templates), readLocal(roster), loadFonts(), mappings && readLocal(mappings), lookup && readLocal(lookup.name),
    ]);
    return { outDir, job: { mode: 'packet',
      input: { templates: templateFiles.map(({ filename, bytes }) => ({ name: filename, bytes })),
        roster: { name: basename(roster), bytes: rosterBytes, sheetName: sheet },
        ...(lookup && lookupBytes && { lookup: { ...lookup, name: basename(lookup.name), bytes: lookupBytes } }),
        fonts, groupByColumn: groupBy, includeCover: cover, localDate: date,
        ...(archivePathSettings && { archivePathSettings }),
        ...(monochromePrint && { colorMode: 'monochrome-print' }) },
      mappingsJson: mappingsBytes ? new TextDecoder('utf-8', { fatal: true }).decode(mappingsBytes) : undefined,
    } };
  }
  if (command.mode === 'preflight' || command.mode === 'fill') {
    const { template, starterTemplate, roster, preset, outDir, lookup } = command.files;
    // Validate platform-specific path spelling even when a strict job will emit no files.
    nativePath(outDir);
    const seal = command.mode === 'fill' ? command.sealPreset : undefined;
    const fontsPromise = loadFonts();
    const [templateBytes, rosterBytes, fonts, presetBytes, sealPresetJson, lookupBytes] = await Promise.all([
      starterTemplate === undefined ? readLocal(template) : Promise.all([import('../src/core/templates/mena-starters'), fontsPromise])
        .then(async ([{ generateMenaStarterTemplate }, localFonts]) => (await generateMenaStarterTemplate(starterTemplate, localFonts)).pdfBytes),
      readLocal(roster), fontsPromise, preset && readLocal(preset),
      seal && 'path' in seal ? readSealPresetFile(seal.path) : undefined,
      lookup && readLocal(lookup.name),
    ]);
    return { outDir, job: { mode: command.mode, command, sources: {
      template: templateBytes, roster: rosterBytes, templateName: starterTemplate ? `${starterTemplate}.pdf` : basename(template), rosterName: basename(roster),
      ...(lookup && lookupBytes && { lookup: { name: basename(lookup.name), bytes: lookupBytes } }),
      presetJson: presetBytes ? new TextDecoder('utf-8', { fatal: true }).decode(presetBytes) : undefined, sealPresetJson, fonts, date,
    } } };
  }
  if (command.mode === 'studio') {
    nativePath(command.outDir);
    return { outDir: command.outDir, job: { ...command, fonts: await loadFonts() } };
  }
  if (command.mode === 'extract') {
    nativePath(command.outDir);
    let paths: string[];
    if ('inDir' in command.source) {
      const directory = await localInput(command.source.inDir, 'directory');
      const entries = await readdir(directory, { withFileTypes: true });
      paths = entries.filter((entry) => entry.isFile() && /\.pdf$/i.test(entry.name)).map(({ name }) => name).sort()
        .map((name) => join(directory, name));
    } else {
      paths = command.source.paths;
    }
    if (paths.length < 1 || paths.length > 200) throw new CliUsageError('Extract accepts 1 to 200 regular PDF files.');
    return { outDir: command.outDir, job: { mode: 'extract', inputs: await readPdfFiles(paths) } };
  }
  const manifestJson = new TextDecoder('utf-8', { fatal: true }).decode(await readLocal(command.manifest));
  const source = 'qrPayload' in command.source ? command.source : {
    inputs: await readPdfFiles(command.source.paths), variant: command.source.variant,
  };
  return { job: { mode: 'verify', manifestJson, source } };
}

async function inspectPath(path: string) {
  try {
    return await lstat(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

type FileIdentity = { dev: number; ino: number };

function sameIdentity(left: FileIdentity, right: FileIdentity) {
  return left.dev === right.dev && left.ino === right.ino;
}

function samePath(left: string, right: string) {
  return process.platform === 'win32' ? left.toUpperCase() === right.toUpperCase() : left === right;
}

async function outputDirectory(path: string) {
  const root = parse(path).root;
  let current = root;
  for (const component of path.slice(root.length).split(sep).filter(Boolean)) {
    current = join(current, component);
    let info = await inspectPath(current);
    if (!info) {
      try {
        await mkdir(current, { mode: 0o700 });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      }
      info = await lstat(current);
    }
    if (!info.isDirectory() || !samePath(await realpath(current), current)) {
      throw new Error('Output directory path contains a link, junction, or non-directory: ' + current);
    }
  }
  return lstat(path);
}

async function writeArtifacts(outDir: string, artifacts: Awaited<ReturnType<typeof dispatchCli>>['artifacts'], reservedNames: readonly string[] = []) {
  const directory = nativePath(outDir);
  const names = new Set<string>();
  for (const { name } of artifacts) {
    const key = name.normalize('NFKC').toUpperCase();
    if (!isSafeLocalComponent(name) || names.has(key)) throw new Error('Unsafe or duplicate output name: ' + name);
    names.add(key);
  }

  const directoryIdentity = await outputDirectory(directory);
  const ensureDestination = async () => {
    const current = await lstat(directory);
    if (!current.isDirectory() || !sameIdentity(current, directoryIdentity) || !samePath(await realpath(directory), directory)) {
      throw new Error('Output directory changed during the operation: ' + directory);
    }
  };
  for (const name of new Set([...artifacts.map(({ name }) => name), ...reservedNames])) {
    if (await inspectPath(join(directory, name))) throw new Error('Output already exists: ' + join(directory, name));
  }
  const opened: { path: string; file: FileHandle; identity: FileIdentity }[] = [];
  let complete = false;
  try {
    for (const { name } of artifacts) {
      await ensureDestination();
      const path = join(directory, name);
      const file = await open(path, 'wx', 0o600);
      try {
        opened.push({ path, file, identity: await file.stat() });
      } catch (error) {
        await file.close();
        throw error;
      }
    }
    for (const [index, artifact] of artifacts.entries()) {
      await ensureDestination();
      const { path, file, identity } = opened[index]!;
      if (!sameIdentity(await lstat(path), identity)) throw new Error('Output file changed during the operation: ' + path);
      await file.writeFile(artifact.data);
    }
    complete = true;
  } finally {
    await Promise.all(opened.map(({ file }) => file.close()));
    if (!complete) {
      await ensureDestination();
      for (const { path, identity } of opened) {
        const current = await inspectPath(path);
        if (current && sameIdentity(current, identity)) await unlink(path);
      }
    }
  }
}

async function main() {
  const date = new Date().toISOString().slice(0, 10);
  const command = parseCliArgs(process.argv.slice(2));
  if (command.mode === 'help') {
    process.stdout.write(CLI_USAGE + '\n');
    return;
  }
  const { job, outDir } = await loadJob(command, date);
  const result = await dispatchCli(job);
  if (outDir !== undefined && result.artifacts.length) {
    await writeArtifacts(outDir, result.artifacts, command.mode === 'diff-template' ? [MIGRATED_PRESET_FILENAME] : []);
  }
  const channel = result.diagnostic ? process.stderr : process.stdout;
  channel.write(JSON.stringify({ ...result.report, ...(result.artifacts.length && { outputs: result.artifacts.map(({ name }) => name) }) }, null, 2) + '\n');
  process.exitCode = result.exitCode;
}

main().catch((error: unknown) => {
  if (error instanceof LedgerSizeError) {
    process.stderr.write(JSON.stringify({ status: 'blocked', unsigned: true, notice: LEDGER_NOTICE,
      issues: [{ code: 'INVALID_MANIFEST', reason: error.reason, severity: 'blocking', batches: [error.batch] }] }) + '\n');
    process.exitCode = 2;
    return;
  }
  if (error instanceof BatchDiffError) {
    process.stderr.write(JSON.stringify({ status: 'blocked', issues: [{ batch: error.batch, code: error.code, path: error.path }] }) + '\n');
    process.exitCode = 2;
    return;
  }
  const status = error instanceof CliUsageError ? 'usage-error' : 'io-error';
  process.stderr.write(JSON.stringify({ status, message: error instanceof Error ? error.message : String(error) }) + '\n');
  process.exitCode = 1;
});
