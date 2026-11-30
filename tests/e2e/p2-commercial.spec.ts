import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { commercialSample, commercialStampPng } from '../core/p2-commercial-proof';
import { expect, test } from './browser';

const base = normalizeBasePath(process.env.VITE_BASE);

test('P2 commercial downloads load CJK only for Chinese PDF output', async ({ page }, info) => {
  const manifest = JSON.parse(await readFile('dist/.vite/manifest.json', 'utf8')) as Record<string, { file: string }>;
  const adapter = base + manifest['src/web/commercial.ts']!.file;
  const cjkRequests: string[] = [];
  const entryRequests: string[] = [];
  page.on('request', request => {
    const { pathname } = new URL(request.url());
    if (request.resourceType() === 'script') entryRequests.push(pathname);
    if (/\/(?:fonts-cjk-[^/]+\.js|NotoSansSC-Subset-Regular\.ttf)$/u.test(pathname)) cjkRequests.push(pathname);
  });
  const hydrationMessages: string[] = [];
  page.on('console', entry => {
    if (/hydrat/i.test(entry.text())) hydrationMessages.push(entry.text());
  });
  await page.goto(base, { waitUntil: 'networkidle' });
  expect(cjkRequests).toEqual([]);
  expect(entryRequests).not.toContain(adapter);

  const [english] = await Promise.all([
    page.waitForEvent('download'),
    page.evaluate(async ({ adapter, input }) => {
      const client = await import(adapter) as typeof import('../../src/web/commercial');
      const pdf = await client.createP2PdfDownload({ kind: 'commercial', templateId: 'en-receipt', input });
      client.saveP2Download(pdf);
    }, { adapter, input: commercialSample('en-receipt', true) }),
  ]);
  expect(english.suggestedFilename()).toMatch(/00123.*\.pdf$/u);
  const englishPath = info.outputPath('english.pdf');
  await english.saveAs(englishPath);
  expect(cjkRequests).toEqual([]);
  expect((await PDFDocument.load(await readFile(englishPath))).getPageCount()).toBe(1);

  const [chinese, warnings] = await Promise.all([
    page.waitForEvent('download'),
    page.evaluate(async ({ adapter, input, stampPng }) => {
      const client = await import(adapter) as typeof import('../../src/web/commercial');
      const bytes = Uint8Array.from(atob(stampPng), character => character.charCodeAt(0));
      const pdf = await client.createP2PdfDownload({ kind: 'commercial', templateId: 'zh-receipt',
        input: { ...input, stamp: { mode: 'image', format: 'png', bytes } } });
      client.saveP2Download(pdf);
      return pdf.warnings;
    }, { adapter, input: commercialSample('zh-receipt', true), stampPng: commercialStampPng }),
  ]);
  expect(warnings).toEqual(expect.arrayContaining([expect.objectContaining({ code: 'low-resolution' })]));
  const chinesePath = info.outputPath('chinese.pdf');
  await chinese.saveAs(chinesePath);
  const extracted = execFileSync('python',
    ['-c', 'import fitz,sys; document = fitz.open(sys.argv[1]); print(document[0].get_text())', chinesePath],
    { encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' } });
  expect(extracted).toContain('人民币壹万肆仟肆佰陆拾肆元整');
  expect(extracted).toContain('华星贸易有限公司');
  expect(cjkRequests).toHaveLength(1);
  expect(cjkRequests[0]).toMatch(/\/assets\/fonts-cjk-[^/]+\.js$/u);
  expect(cjkRequests[0]!.startsWith(base)).toBe(true);

  const [archive] = await Promise.all([
    page.waitForEvent('download'),
    page.evaluate(async ({ adapter, english, chinese }) => {
      const client = await import(adapter) as typeof import('../../src/web/commercial');
      const zip = await client.createP2ZipDownload([
        { kind: 'commercial', templateId: 'en-receipt', input: english },
        { kind: 'commercial', templateId: 'zh-certificate', input: chinese },
      ]);
      client.saveP2Download(zip);
    }, { adapter, english: commercialSample('en-receipt', false), chinese: commercialSample('zh-certificate', false) }),
  ]);
  expect(archive.suggestedFilename()).toBe('ArabiForm-documents.zip');
  const archivePath = info.outputPath(archive.suggestedFilename());
  await archive.saveAs(archivePath);
  const members = unzipSync(await readFile(archivePath));
  expect(Object.keys(members)).toHaveLength(2);
  for (const [name, bytes] of Object.entries(members)) {
    expect(name).toMatch(/\.pdf$/u);
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  }
  expect(cjkRequests).toHaveLength(1);
  expect(hydrationMessages).toEqual([]);
});
