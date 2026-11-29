import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, realpath, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Papa from 'papaparse';
import { unzipSync } from 'fflate';

const root = fileURLToPath(new URL('../../', import.meta.url));
const tmp = await realpath(tmpdir());
assert(process.platform !== 'win32' || /^D:\\/i.test(tmp));
const scratch = await mkdtemp(join(tmp, 'm35-ledger-cli-'));
const hash = (value) => createHash('sha256').update(value).digest('hex');
function run(code, out, manifests, ...extra) {
  const flags = ['--mode', 'merge-ledgers', '--out-dir', out, ...manifests.flatMap((path) => ['--manifest', path]), ...extra];
  const child = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/arabiform-cli.ts', ...flags],
    { cwd: root, encoding: 'utf8', timeout: 60_000 });
  assert.ifError(child.error);
  assert.equal(child.status, code, JSON.stringify({ flags, stdout: child.stdout, stderr: child.stderr }));
  return JSON.parse(child.stdout || child.stderr);
}
const manifests = [];
const inputs = [
  { name: 'Legacy-custody-manifest.json', filenames: ['00123.pdf'], version: 1 },
  { name: 'Followup-custody-manifest.json', filenames: ['00007.pdf', 'مُحَمَّد.pdf'], version: 2 },
  { name: 'Review-custody-manifest.json', filenames: ['محجوب.pdf', '00501.pdf'], version: 2, redacted: true },
];
const templateSha256 = hash(await readFile(join(root, 'fixtures/golden/template.pdf')));
for (const { name, filenames, version, redacted } of inputs) {
  const entries = filenames.map((filename) => ({ filename, sha256: hash(filename), bytes: 321 }));
  const batch = { version, templateSha256, rosterSha256: hash(name), entries,
    ...(redacted && { redactedReview: true, redactedFields: ['Name'] }),
    ...(version === 2 && {
      flattenedEntries: entries.map((entry) => ({ ...entry, sha256: hash('flat/' + entry.filename), bytes: 222 })),
      mergedPdfSha256: hash('merged/' + name), exportScope: 'selected-subset', selectedRowNumbers: [4, 13],
    }),
  };
  const path = join(scratch, name);
  await writeFile(path, JSON.stringify(batch));
  manifests.push(path);
}
const target = join(scratch, 'master');
const report = run(0, target, manifests);
assert.equal(report.status, 'ready');
assert.equal(report.recordCount, 5);
assert.equal(report.unsigned, true);
assert.deepEqual(report.issues.map(({ code }) => code), ['REDACTED_BATCH_MIXED']);
const outputNames = ['master-custody-audit.json', 'master-custody-index.pdf', 'master-custody-register.csv', 'master-custody-register.xlsx'];
assert.deepEqual((await readdir(target)).sort(), outputNames);
const read = (name) => readFile(join(target, name));
const audit = JSON.parse((await read(outputNames[0])).toString('utf8'));
assert.equal(audit.unsigned, true);
assert.equal(audit.rows.length, 5);
assert.deepEqual(audit.rows.map(({ sourceRowNumber }) => sourceRowNumber), [undefined, 4, 13, 4, 13]);
assert.deepEqual(Object.keys(audit.rows[1].pdfs), ['editable', 'flattened']);
assert.deepEqual(Object.keys(audit.artifacts), ['pdf', 'csv', 'xlsx']);
for (const [i, path] of manifests.entries()) {
  const bytes = await readFile(path);
  assert.equal(audit.batches[i].sha256, hash(bytes));
  assert.equal(audit.batches[i].bytes, bytes.length);
}
for (const { filename, bytes, sha256 } of Object.values(audit.artifacts)) {
  const data = await read(filename);
  assert.equal(data.byteLength, bytes);
  assert.equal(hash(data), sha256);
}
assert((await read(outputNames[1])).subarray(0, 5).equals(Buffer.from('%PDF-')));
const csv = await read(outputNames[2]);
assert.deepEqual([...csv.subarray(0, 3)], [239, 187, 191]);
assert.deepEqual(Papa.parse(csv.toString('utf8'), { header: true, skipEmptyLines: true }).data.map((row) => row.Serial),
  ['00123', '00007', '', '', '00501']);
const sheet = Buffer.from(unzipSync(await read(outputNames[3]))['xl/worksheets/sheet1.xml']).toString('utf8');
assert(sheet.includes('r="K2" t="inlineStr"><is><t xml:space="preserve">00123</t>'));
assert(!/<f[\s>]/.test(sheet));

const modified = JSON.parse(await readFile(manifests[1], 'utf8'));
modified.templateSha256 = hash('different template');
modified.entries[0].filename = '00123.pdf';
modified.flattenedEntries[0].filename = '00123.pdf';
const altered = join(scratch, 'changed.json');
await writeFile(altered, JSON.stringify(modified));
const withheld = join(scratch, 'withheld');
await mkdir(withheld);
const sentinel = join(withheld, outputNames[1]);
await writeFile(sentinel, 'prior bytes');
const blocked = run(2, withheld, [manifests[0], altered, manifests[2]], '--require-single-template', '--strict-collisions');
assert.deepEqual(blocked.issues.filter(({ severity }) => severity === 'blocking').map(({ code }) => code),
  ['TEMPLATE_HASH_DRIFT', 'CROSS_BATCH_RECORD_COLLISION', 'CROSS_BATCH_RECORD_COLLISION']);
assert.deepEqual(await readdir(withheld), [outputNames[1]]);
assert.equal(await readFile(sentinel, 'utf8'), 'prior bytes');
const malformed = join(scratch, 'truncated.json');
await writeFile(malformed, '{"version":2');
const absent = join(scratch, 'absent');
assert.equal(run(2, absent, [manifests[0], malformed]).issues[0].code, 'INVALID_MANIFEST');
assert.equal(run(2, absent, Array.from({ length: 13 }, () => 'does-not-exist.json')).issues[0].code, 'INVALID_BATCH_COUNT');
await assert.rejects(readdir(absent), { code: 'ENOENT' });
console.log(JSON.stringify({ directory: scratch, cleanExitCode: 0, blockedExitCode: 2, recordCount: audit.recordCount, files: audit.artifacts }));
