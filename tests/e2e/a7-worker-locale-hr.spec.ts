import { test as nativeTest, type Page } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { canvasInk, expect, noOverflow, test } from './browser';
import { auditPage } from './m10-accessibility';

const base = normalizeBasePath(process.env.VITE_BASE);
const mounted = (path: string) => base + path + (base === '/' ? '' : '/');
const arabicRoute = mounted('ar/pdf-mail-merge');
const hrRoute = mounted('ar/arabic-hr-attendance-leave-pdf');
const workerScript = /\/assets\/batch\.worker-[\w-]+\.js$/;
const syntheticNames = ['سَلْمَى بِنْتُ يَاسِين', 'بَنِي يَمَن'];
const workerId = (index: number) => String(index + 1).padStart(5, '0');

function roster(length: number) {
  return {
    name: 'a7-local-ids.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(['Employee ID,Name', ...Array.from({ length }, (_, index) => `${workerId(index)},${syntheticNames[index % 2]}`)].join('\n')),
  };
}

async function openRoster(page: Page, length: number) {
  await page.goto(base + 'arabic-pdf-form-filler' + (base === '/' ? '' : '/'));
  await page.getByTestId('pdf-upload').setInputFiles(resolve('fixtures/m2/hr-onboarding.pdf'));
  await page.getByRole('textbox', { name: 'PDF filename pattern' }).fill('{{Employee ID}}.pdf');
  await page.getByTestId('roster-upload').setInputFiles(roster(length));
  await expect(page.getByTestId('ready-count')).toHaveText(String(length), { timeout: 65_000 });
  await expect(page.getByTestId('flagged-count')).toHaveText('0');
}

async function readZip(page: Page) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-zip').click()]);
  expect(await file.failure()).toBeNull();
  expect(file.suggestedFilename()).toBe('arabiform-clean.zip');
  return unzipSync(await readFile((await file.path())!));
}

test('A7 a real module worker reports every exported row and Cancel closes it before retry', async ({ page, traffic }, info) => {
  // Observe the genuine transported messages without controlling their timing.
  await page.addInitScript(() => {
    const results: number[] = [];
    Object.defineProperty(window, 'a7ZipProgress', { value: results });
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        if (!/\/batch\.worker-/.test(String(url))) return;
        this.addEventListener('message', ({ data }) => {
          if (data.kind === 'progress' && data.progress.phase === 'zip') results.push(data.progress.completed);
        });
      }
    };
  });
  const count = 50;
  await openRoster(page, count);
  const worker = page.workers().find(instance => workerScript.test(new URL(instance.url()).pathname))!;
  expect(worker).toBeDefined();
  const terminated = worker.waitForEvent('close');
  const downloads: string[] = [];
  page.on('download', download => downloads.push(download.suggestedFilename()));
  await page.locator('#workbench').evaluate(root => {
    const observer = new MutationObserver(() => {
      const progress = root.querySelector<HTMLProgressElement>('[data-testid="batch-progress"][data-phase="zip"]');
      if (!progress || progress.value <= 0 || progress.value >= progress.max) return;
      observer.disconnect();
      root.querySelector<HTMLButtonElement>('[data-testid="cancel-batch"]')!.click();
    });
    observer.observe(root, { childList: true, subtree: true, attributes: true });
  });
  await page.getByTestId('download-zip').click();
  await terminated;
  await expect(page.getByTestId('resume-batch')).toBeVisible();
  await expect(page.getByTestId('download-zip')).toBeDisabled();
  expect(downloads).toEqual([]);
  const observed = () => page.evaluate(() => (Object.getOwnPropertyDescriptor(window, 'a7ZipProgress')!.value as number[]));
  const canceledAt = await observed();
  expect(canceledAt[0]).toBe(0);
  expect(canceledAt.at(-1)).toBeLessThan(count);
  await page.getByTestId('resume-batch').click();
  await expect(page.getByTestId('ready-count')).toHaveText(String(count), { timeout: 65_000 });
  const archive = await readZip(page);
  expect(downloads).toEqual(['arabiform-clean.zip']);
  expect(traffic.workers.filter(url => workerScript.test(new URL(url).pathname))).toHaveLength(2);
  expect(Object.keys(archive)).toEqual(Array.from({ length: count }, (_, index) => workerId(index) + '.pdf'));
  expect((await PDFDocument.load(archive['00001.pdf']!)).getForm().getTextField('Employee ID').getText()).toBe('00001');
  const completed = (await observed()).slice(canceledAt.length);
  expect(completed).toEqual(Array.from({ length: count + 1 }, (_, index) => index));
  await info.attach('worker-progress', { body: JSON.stringify({ canceledAt, completed, downloads }, null, 2), contentType: 'application/json' });
});

nativeTest('A7 batches still preview and export when the browser has no Worker API', async ({ page, context, baseURL, browser }, info) => {
  const errors: string[] = [], imports: string[] = [], outside: string[] = [];
  const requests: string[] = [], workers: string[] = [], websockets: string[] = [], previewFallback: string[] = [];
  context.on('request', request => {
    const url = new URL(request.url());
    if (!['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol)) return;
    requests.push(request.method() + ' ' + url.href);
    if (url.origin !== baseURL) outside.push(url.href);
    if (/\.m?js$/.test(url.pathname)) imports.push(url.pathname);
  });
  context.on('response', response => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  context.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
    else if (/setting up fake worker/i.test(message.text())) previewFallback.push(message.text());
  });
  context.on('weberror', event => errors.push(event.error().message));
  page.on('websocket', socket => websockets.push(socket.url()));
  page.on('worker', worker => workers.push(worker.url()));
  await page.addInitScript(() => { Object.defineProperty(window, 'Worker', { value: undefined }); });
  await openRoster(page, 2);
  await canvasInk(page);
  const archive = await readZip(page);
  expect(Object.keys(archive)).toEqual(['00001.pdf', '00002.pdf']);
  for (const [index, bytes] of Object.values(archive).entries()) {
    const form = (await PDFDocument.load(bytes)).getForm();
    expect(form.getTextField('Employee ID').getText()).toBe(workerId(index));
    expect(form.getTextField('Name').getText()).toBe(syntheticNames[index]);
  }
  expect(imports.some(path => /\/assets\/batch-[\w-]+\.js$/.test(path))).toBe(true);
  expect(imports.filter(path => workerScript.test(path))).toEqual([]);
  const viewport = page.viewportSize()!;
  const layout = await page.evaluate(() => ({
    innerWidth: window.innerWidth, documentWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth,
  }));
  const evidence = { edge: browser.version(), viewport, layout, requests, workers, websockets, outside, errors, previewFallback, imports };
  await mkdir(info.outputDir, { recursive: true });
  await writeFile(info.outputPath('runtime.json'), JSON.stringify(evidence, null, 2));
  expect(page.workers()).toEqual([]);
  expect(workers).toEqual([]);
  expect(errors).toEqual([]);
  expect(outside).toEqual([]);
  expect(websockets).toEqual([]);
  expect(requests.length).toBeGreaterThan(0);
  await noOverflow(page);
});

test('A7 a restricted batch worker falls back without disabling the PDF preview worker', async ({ page, traffic }) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        if (/\/batch\.worker-/.test(String(url))) throw new DOMException('Worker is restricted', 'SecurityError');
        super(url, options);
      }
    };
  });
  await openRoster(page, 2);
  await canvasInk(page);
  expect(traffic.workers.some(url => /pdf\.worker/.test(url))).toBe(true);
  expect(traffic.workers.some(url => workerScript.test(new URL(url).pathname))).toBe(false);
  expect(Object.keys(await readZip(page))).toEqual(['00001.pdf', '00002.pdf']);
});

test('A7 Chinese switches live with a ready batch, row subset, and filename settings', async ({ page, traffic }, info) => {
  const scripts: string[] = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (/\.m?js$/.test(path)) scripts.push(path);
  });
  await openRoster(page, 2);
  expect(scripts.some(path => /\/assets\/zh-CN-/.test(path))).toBe(false);
  await page.getByRole('button', { name: 'Select row 2' }).click();
  await page.getByRole('button', { name: 'Edit row 2' }).click();
  const edit = page.locator('#edit-cells').getByRole('textbox', { name: 'Name', exact: true });
  await edit.fill('ليلى حسن');
  await expect(page.getByTestId('ready-count')).toHaveText('2');
  const worker = page.workers().find(instance => workerScript.test(new URL(instance.url()).pathname));
  const workerCount = traffic.workers.filter(url => workerScript.test(new URL(url).pathname)).length;
  await page.getByRole('textbox', { name: 'PDF filename pattern' }).fill('qa-{{Employee ID}}.pdf');
  await page.getByRole('checkbox', { name: 'Include row 2 in export' }).check();
  const session = await page.evaluateHandle(() => document.querySelector('#roster-upload'));
  await page.getByRole('button', { name: '简体中文' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page).toHaveURL(url => url.pathname === base + 'arabic-pdf-form-filler' + (base === '/' ? '' : '/'));
  await expect(page.getByRole('heading', { name: '源文件' })).toBeVisible();
  await expect(page.getByRole('button', { name: '从 CSV 或 Excel 填表' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'PDF 文件名格式' })).toHaveValue('qa-{{Employee ID}}.pdf');
  await expect(page.getByTestId('ready-count')).toHaveText('2');
  await expect(edit).toHaveValue('ليلى حسن');
  expect(await session.evaluate(node => node === document.querySelector('#roster-upload'))).toBe(true);
  expect(scripts.filter(path => /\/assets\/zh-CN-/.test(path))).toHaveLength(1);
  await noOverflow(page);
  await page.getByRole('link', { name: 'العربية', exact: true }).click();
  await expect(page).toHaveURL(url => url.pathname === arabicRoute);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  expect(new URL((await page.locator('link[rel="canonical"]').getAttribute('href'))!).pathname).toBe(arabicRoute);
  await expect(page.getByTestId('ready-count')).toHaveText('2');
  await expect(page.getByTestId('export-scope')).toContainText('1');
  const archive = await readZip(page);
  expect(Object.keys(archive)).toEqual(['qa-00002.pdf']);
  const result = await PDFDocument.load(archive['qa-00002.pdf']!);
  expect(result.getForm().getTextField('Name').getText()).toBe('ليلى حسن');
  expect(page.workers()).toContain(worker);
  expect(traffic.workers.filter(url => workerScript.test(new URL(url).pathname))).toHaveLength(workerCount);
  await page.goBack();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('textbox', { name: 'PDF filename pattern' })).toHaveValue('qa-{{Employee ID}}.pdf');
  const screenDir = process.env.ARABIFORM_A7_SCREENSHOT_DIR;
  if (base === '/' && screenDir && info.project.name === 'desktop') {
    await page.goto(base + 'arabic-pdf-form-filler', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '简体中文' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    const starterSummary = page.getByText('中东和北非常用模板', { exact: true });
    await starterSummary.click();
    await expect(page.getByTestId('mena-starter-gallery').getByRole('button')).toHaveCount(10);
    await auditPage(page, 'idle');
    await mkdir(screenDir, { recursive: true });
    const height = await page.evaluate(async () => {
      await document.fonts.ready;
      (document.activeElement as HTMLElement | null)?.blur();
      window.scrollTo({ top: 0, behavior: 'instant' });
      const gallery = document.querySelector('[data-testid="sample-gallery"]');
      const rect = gallery?.getBoundingClientRect();
      return rect ? Math.min(document.documentElement.scrollHeight, Math.ceil(rect.bottom + window.scrollY + 28)) : 900;
    });
    const viewport = page.viewportSize()!;
    await page.screenshot({
      path: resolve(screenDir, 'desktop-a7-6card-gallery-zh.png'),
      fullPage: true,
      clip: { x: 0, y: 0, width: viewport.width, height },
      animations: 'disabled',
    });
  }
});

test('A7 entry-free Arabic HR guide opens both real leading-zero starter ZIPs', async ({ page, traffic }, info) => {
  const scripts: string[] = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (/\.(?:m?js|wasm)$/.test(path)) scripts.push(path);
  });
  await page.goto(base, { waitUntil: 'networkidle' });
  expect(scripts).toHaveLength(1);
  expect(scripts[0]).toMatch(/\/assets\/index-[\w-]+\.js$/);
  await page.locator('a.locale').click();
  await expect(page).toHaveURL(url => url.pathname === arabicRoute);
  await page.locator(`a[href="${hrRoute}"]`).click();
  await expect(page).toHaveURL(url => url.pathname === hrRoute);
  const proof: Record<string, unknown> = {};
  for (const id of ['attendance-sheet', 'leave-request'] as const) {
    const before = scripts.length;
    const response = await page.goto(hrRoute, { waitUntil: 'networkidle' });
    expect(response!.status()).toBe(200);
    expect(response!.headers()['content-security-policy']).toContain("worker-src 'self'");
    expect(response!.headers()['content-security-policy']).toContain("connect-src 'none'");
    expect(scripts).toHaveLength(before);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    expect(new URL((await page.locator('link[rel="canonical"]').getAttribute('href'))!).pathname).toBe(hrRoute);
    const structured = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(structured.some(copy => JSON.parse(copy)['@type'] === 'SoftwareApplication')).toBe(true);
    if (id === 'attendance-sheet') {
      await auditPage(page, 'idle');
      const screenDir = process.env.ARABIFORM_A7_SCREENSHOT_DIR;
      if (base === '/' && screenDir) {
        await mkdir(screenDir, { recursive: true });
        await page.evaluate(async () => {
          await document.fonts.ready;
          (document.activeElement as HTMLElement | null)?.blur();
          window.scrollTo({ top: 0, behavior: 'instant' });
        });
        const filename = info.project.name === 'mobile' ? 'mobile-a7-hr-ar-390.png' : 'ar-a7-hr-landing-desktop.png';
        await page.screenshot({ path: resolve(screenDir, filename), fullPage: true, animations: 'disabled' });
      }
    }
    await noOverflow(page);
    await page.getByTestId('launch-mena-' + id).click();
    await expect(page).toHaveURL(url => url.pathname === arabicRoute && url.hash === '#mena-starter=' + id);
    await expect(page.getByText(id + '.pdf', { exact: true })).toBeVisible();
    await expect(page.getByText(id + '-synthetic-sample.csv', { exact: true })).toBeVisible();
    await expect(page.getByTestId('ready-count')).toHaveText('2');
    await expect(page.getByTestId('flagged-count')).toHaveText('0');
    await canvasInk(page);
    const archive = await readZip(page);
    expect(Object.keys(archive)).toEqual(['00123.pdf', '00007.pdf']);
    const values = [];
    for (const [file, iqama] of [['00123', '0001234567'], ['00007', '0007654321']] as const) {
      const pdf = await PDFDocument.load(archive[file + '.pdf']!);
      const form = pdf.getForm();
      expect(form.getTextField('EmployeeID').getText()).toBe(file);
      expect(form.getTextField('Iqama Number').getText()).toBe(iqama);
      values.push({ file, iqama, size: archive[file + '.pdf']!.length });
    }
    proof[id] = values;
  }
  expect(traffic.workers.some(url => workerScript.test(new URL(url).pathname))).toBe(true);
  await info.attach('hr-starters', { body: JSON.stringify(proof, null, 2), contentType: 'application/json' });
});
