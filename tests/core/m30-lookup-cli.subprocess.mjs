import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';

const root = fileURLToPath(new URL('../../', import.meta.url));
const cli = fileURLToPath(new URL('../../scripts/arabiform-cli.ts', import.meta.url));
const tmp = await realpath(tmpdir());
assert(process.platform !== 'win32' || /^D:\\/i.test(tmp), 'Set TEMP/TMP to the D drive before the subprocess checks.');
// Use the raw sources created by the pixel verifier, then exercise the executable entry point independently.
const proofDir = join(root, 'test-results', 'pdf-pixels');
const { m30Proof } = JSON.parse(await readFile(join(proofDir, 'manifest.json'), 'utf8'));
assert(m30Proof, 'Run npm run verify:pixels to prepare the raw M30 proof sources.');
const primary = join(proofDir, m30Proof.roster);
const lookup = join(proofDir, m30Proof.lookup);
const template = join(proofDir, m30Proof.source);
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const digest = async (file) => hash(await readFile(file));
const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));
const directory = await mkdtemp(join(tmp, 'm30-lookup-cli-'));
const mapping = { ID: 'ID', Department: 'Lookup.Department', Signatory: 'Lookup.Signatory' };
const preset = join(directory, 'mapping-preset.json');
const mappings = join(directory, 'packet-mappings.json');
const packetForm = join(directory, 'second.pdf');
const cases = [];

function run(code, mode, out, roster, table, ...flags) {
  const args = ['--mode', mode, '--template', template, '--roster', roster, '--out-dir', out,
    '--lookup-table', table, '--join-primary-key', 'DeptCode', '--join-lookup-key', 'Code',
    ...(mode === 'packet' ? ['--template', packetForm, '--mappings', mappings] : ['--preset', preset]), ...flags];
  const child = spawnSync(process.execPath, ['--import', 'tsx', cli, ...args], { cwd: root, encoding: 'utf8', timeout: 60_000 });
  assert.ifError(child.error);
  assert.equal(child.status, code, JSON.stringify({ args, stdout: child.stdout, stderr: child.stderr }));
  const result = JSON.parse(child.stdout || child.stderr);
  cases.push({ mode, case: out.slice(directory.length + 1), exitCode: child.status, ...result });
  return result;
}

async function assertFields(bytes, values) {
  const fields = (await PDFDocument.load(bytes)).getForm();
  for (const [field, value] of Object.entries(values)) assert.equal(fields.getTextField(field).getText() ?? '', value);
}

try {
  await writeFile(preset, JSON.stringify({ version: 1, mapping, font: 'auto', minFontSize: 8, filenamePattern: '{{ID}}.pdf' }));
  await writeFile(mappings, JSON.stringify([mapping, mapping]));
  await writeFile(packetForm, await readFile(template));
  const lookupFlags = ['--lookup-sheet', m30Proof.lookupSheet];
  const hashes = { rosterSha256: await digest(primary), lookupTableSha256: await digest(lookup) };
  const reports = join(directory, 'preflight');
  assert.equal(run(0, 'preflight', reports, primary, lookup, ...lookupFlags).lookupJoin.unmatchedKeysCount, 0);
  assert.equal((await readJson(join(reports, 'arabiform-preflight.json'))).ready, 3);
  const fill = join(directory, 'fill');
  assert.equal(run(0, 'fill', fill, primary, lookup, ...lookupFlags, '--strict', '--print-certificate').status, 'clean');
  const custody = await readJson(join(fill, 'custody-manifest.json'));
  assert.equal(custody.sheetName, m30Proof.primarySheet);
  assert.equal(custody.lookupSheetName, m30Proof.lookupSheet);
  for (const [name, value] of Object.entries(hashes)) assert.equal(custody[name], value);
  const editable = unzipSync(await readFile(join(fill, 'arabiform-editable.zip')));
  for (const [index, row] of m30Proof.rows.entries()) {
    const filename = row.ID + '.pdf';
    assert.equal(hash(editable[filename]), custody.entries[index].sha256);
    await assertFields(editable[filename], row);
  }
  assert.equal(await digest(join(fill, 'arabiform-merged.pdf')), custody.mergedPdfSha256);
  const certificate = await PDFDocument.load(await readFile(join(fill, 'print-shop-certificate.pdf')));
  const subject = JSON.parse(certificate.getSubject());
  for (const field of [...Object.keys(hashes), 'sheetName', 'lookupSheetName', 'lookupJoin']) assert.deepEqual(subject[field], custody[field]);

  const duplicate = join(directory, 'duplicate.csv');
  await writeFile(duplicate, 'Code,Department,Signatory\r\n007,Legitimate,Manager\r\n7,Other,Manager\r\nunused,"First\r\nline",A\r\n\r\nunused,Second,B\r\n');
  const duplicateFill = join(directory, 'duplicate-fill');
  const blocked = run(2, 'fill', duplicateFill, primary, duplicate, '--allow-unmatched-lookup');
  assert.deepEqual(blocked.lookupIssues.map(({ key, rowNumbers }) => ({ key, rowNumbers })), [{ key: 'unused', rowNumbers: [4, 7] }]);
  await assert.rejects(access(duplicateFill), { code: 'ENOENT' });
  const duplicatePacket = join(directory, 'duplicate-packet');
  assert.equal(run(2, 'packet', duplicatePacket, primary, duplicate).lookupIssues[0].code, 'duplicate-lookup-key');
  await assert.rejects(access(duplicatePacket), { code: 'ENOENT' });
  const hidden = join(directory, 'hidden-lookup');
  assert.equal(run(2, 'fill', hidden, primary, lookup, '--lookup-sheet', 'Hidden').issues[0].code, 'unknown-sheet');
  await assert.rejects(access(hidden), { code: 'ENOENT' });

  const unmatched = join(directory, 'unmatched.csv');
  await writeFile(unmatched, 'ID,DeptCode\r\n00123,unknown\r\n00007,unknown\r\n00042,007\r\n');
  const hold = join(directory, 'unmatched-blocked');
  const held = run(2, 'fill', hold, unmatched, lookup, ...lookupFlags);
  assert.equal(held.lookupJoin.unmatchedKeysCount, 2);
  assert.deepEqual(held.lookupIssues.map(({ key, rowNumber }) => ({ key, rowNumber })), [{ key: 'unknown', rowNumber: 2 }, { key: 'unknown', rowNumber: 3 }]);
  await assert.rejects(access(hold), { code: 'ENOENT' });
  const allowed = join(directory, 'unmatched-allowed');
  assert.equal(run(0, 'fill', allowed, unmatched, lookup, ...lookupFlags, '--allow-unmatched-lookup', '--strict')
    .lookupJoin.unmatchedKeysCount, 2);
  const allowedZip = unzipSync(await readFile(join(allowed, 'arabiform-editable.zip')));
  await assertFields(allowedZip['00123.pdf'], { ID: '00123', Department: '', Signatory: '' });
  await assertFields(allowedZip['00042.pdf'], m30Proof.rows[2]);
  const allowedReceipt = await readJson(join(allowed, 'custody-manifest.json'));
  assert.equal(allowedReceipt.rosterSha256, await digest(unmatched));
  assert.equal(allowedReceipt.lookupTableSha256, hashes.lookupTableSha256);

  const packets = join(directory, 'packet');
  assert.equal(run(0, 'packet', packets, primary, lookup, ...lookupFlags).ready, 3);
  const packetManifest = await readJson(join(packets, 'packet-custody-manifest.json'));
  assert.equal(packetManifest.sources.roster.sha256, hashes.rosterSha256);
  assert.equal(packetManifest.sources.roster.sheetName, m30Proof.primarySheet);
  assert.equal(packetManifest.sources.lookupTable.sha256, hashes.lookupTableSha256);
  assert.equal(packetManifest.sources.lookupTable.sheetName, m30Proof.lookupSheet);
  assert.deepEqual(packetManifest.lookupJoin, custody.lookupJoin);
  const packetZip = unzipSync(await readFile(join(packets, 'arabiform-packets.zip')));
  for (const { path, sha256 } of packetManifest.outputs) {
    assert.equal(hash(packetZip[path]), sha256);
    assert.equal((await PDFDocument.load(packetZip[path])).getPageCount(), 2);
  }
  console.log(JSON.stringify({ cases, custody, certificate: subject, packetManifest }, null, 2));
} finally {
  await rm(directory, { recursive: true, force: true });
}
