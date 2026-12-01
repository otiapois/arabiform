import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import type { Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import Papa from 'papaparse';
import { PDFDocument } from 'pdf-lib';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { canvasInk, expect, noOverflow, test } from './browser';
import { download } from './downloads';
import { auditPage } from './m10-accessibility';

const base = normalizeBasePath(process.env.VITE_BASE);
const arabicPath = base + 'ar/pdf-mail-merge' + (base === '/' ? '' : '/');
const labels = {
  en: {
    demo: 'Try Synthetic Arabic Sample', starter: 'Download starter CSV', edit: 'Edit row 5',
    review: 'Check the preview and fix the rows marked in red.',
    ready: 'Download the ZIP of separate files or one printable PDF.',
    zip: 'Download Clean PDFs (.zip)', print: 'Download Merged Printable PDF',
  },
  ar: {
    demo: 'جرّب العينة العربية الاصطناعية', starter: 'نزّل ملف CSV للبدء', edit: 'عدّل الصف 5',
    review: 'راجع المعاينة وصحّح الصفوف المحدّدة بالأحمر.',
    ready: 'نزّل الملفات منفصلةً في ملف مضغوط أو مجمّعةً في ملف واحد للطباعة.',
    zip: 'نزّل ملفات PDF الجاهزة (ZIP)', print: 'نزّل ملف PDF مدمجًا للطباعة',
  },
};

async function firstScreen(page: Page, renderedPdf = false) {
  const screen = await page.evaluate(async () => {
    await document.fonts.ready;
    const selectors = ['.quick-goal button', '#pdf-upload', '#roster-upload', '.source-tools a', '#preview-heading', '.sample-button'];
    const canvas = document.querySelector<HTMLCanvasElement>('#preview canvas[data-rendered="true"]');
    const bounds = canvas?.getBoundingClientRect();
    const frame = canvas?.closest('.preview-bed')?.getBoundingClientRect();
    return {
      scroll: window.scrollY, width: window.innerWidth, height: window.innerHeight,
      canvasInView: bounds && frame ? {
        top: bounds.top,
        width: Math.min(window.innerWidth, bounds.right, frame.right) - Math.max(0, bounds.left, frame.left),
        height: Math.min(window.innerHeight, bounds.bottom, frame.bottom) - Math.max(0, bounds.top, frame.top),
      } : null,
      controls: selectors.flatMap(selector => Array.from(document.querySelectorAll(selector), element => {
        const { x, y, right, bottom, width, height } = element.getBoundingClientRect();
        return { selector, x, y, right, bottom, width, height };
      })),
    };
  });
  expect(screen.scroll).toBe(0);
  expect(screen.controls).toHaveLength(11);
  for (const { selector, x, y, right, bottom, width, height } of screen.controls) {
    expect(width * height, selector).toBeGreaterThan(0);
    expect(x, selector).toBeGreaterThanOrEqual(0);
    expect(y, selector).toBeGreaterThanOrEqual(0);
    expect(right, selector).toBeLessThanOrEqual(screen.width);
    expect(bottom, selector).toBeLessThanOrEqual(screen.height);
  }
  if (renderedPdf) {
    expect(screen.canvasInView, 'actual rendered canvas intersects the initial viewport').not.toBeNull();
    expect(screen.canvasInView!.width).toBeGreaterThan(0);
    expect(screen.canvasInView!.height).toBeGreaterThan(0);
  }
  await noOverflow(page);
  return screen;
}

for (const lang of ['en', 'ar'] as const) {
  const copy = labels[lang];
  const arabic = lang === 'ar';
  const route = arabic ? arabicPath : base + 'arabic-pdf-form-filler' + (base === '/' ? '' : '/');

  test(`M31 ${lang} guides a real fill, fixes the flagged row and downloads a BOM starter`, async ({ page, traffic }, info) => {
    const paths: string[] = [];
    page.context().on('request', request => paths.push(new URL(request.url()).pathname));
    await page.goto(route, { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('dir', arabic ? 'rtl' : 'ltr');
    const steps = page.getByTestId('guided-progress');
    await expect(steps).toHaveAttribute('data-step', '1');
    await expect(steps.locator('[aria-current="step"]')).toHaveCount(1);
    expect(paths.filter(path => /\.m?js$/i.test(path))).toEqual([expect.stringMatching(/^\/.*assets\/index-[\w-]+\.js$/)]);
    expect(paths.filter(path => /\.(?:pdf|wasm)$|\/assets\/[^/]*(?:pdf|qr|font|harfbuzz)/i.test(path))).toEqual([]);
    expect(traffic.workers).toEqual([]);
    if (arabic) await expect(page.locator('#roster-upload').locator('xpath=../..').locator('bdi[dir="ltr"]')).toHaveText('.xlsx');
    const cold = await firstScreen(page);
    const screenDir = process.env.ARABIFORM_M31_SCREENSHOT_DIR;
    if (base === '/' && screenDir && (info.project.name === 'desktop' || arabic)) {
      await mkdir(screenDir, { recursive: true });
      await page.screenshot({ path: join(screenDir, `${info.project.name}-m31-home-${lang}.png`), animations: 'disabled' });
    }
    const auditIdle = await auditPage(page, 'idle');
    const starter = await readFile(await download(page, copy.starter, info.outputPath('starter'), 'arabiform-synthetic-starter.csv'));
    expect([...starter.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const source = Papa.parse<{ Name: string; ID: string }>(starter.toString('utf8'), { header: true, skipEmptyLines: true });
    expect(source.errors).toEqual([]);
    expect(source.data.map(({ Name, ID }) => [Name, ID])).toEqual([['مُحَمَّد سَالِم', '00123'], ['لَيْلَى حَسَن', '00007']]);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    const started = performance.now();
    await page.getByRole('button', { name: copy.demo, exact: true }).click();
    await expect(steps).toHaveAttribute('data-status', 'ready-with-flags');
    await expect(steps).toHaveAttribute('data-step', '2');
    await expect(steps.getByRole('status')).toHaveText(copy.review);
    await expect(page.getByTestId('ready-count')).toHaveText('4');
    await expect(page.getByTestId('flagged-count')).toHaveText('1');
    const preview = await canvasInk(page);
    const firstPreviewMs = Math.round(performance.now() - started);
    const firstZipPath = await download(page, copy.zip, info.outputPath('sample-zip'), 'arabiform-clean.zip');
    const firstOutputMs = Math.round(performance.now() - started);
    const quickZip = unzipSync(await readFile(firstZipPath));
    expect(Object.keys(quickZip)).toHaveLength(4);
    expect(firstOutputMs).toBeLessThan(10_000);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    const loaded = await firstScreen(page, true);
    await page.getByTestId('spotlight-flagged').click();
    await expect(page.getByTestId('flagged-widget')).toBeVisible();
    await page.getByRole('button', { name: copy.edit, exact: true }).click();
    await page.getByRole('textbox', { name: 'Name', exact: true }).fill('لَيْلَى حَسَن');
    await expect(steps).toHaveAttribute('data-step', '3');
    await expect(steps.getByRole('status')).toHaveText(copy.ready);
    await expect(steps.locator('[data-complete="true"]')).toHaveCount(2);
    await expect(page.getByTestId('ready-count')).toHaveText('5');
    await expect(page.getByTestId('flagged-count')).toHaveText('0');
    const auditReady = await auditPage(page, 'workbench');
    const zip = unzipSync(await readFile(await download(page, copy.zip, info.outputPath('zip'), 'arabiform-clean.zip')));
    expect(Object.keys(zip)).toHaveLength(5);
    const restored = await Promise.all(Object.values(zip).map(async bytes => (await PDFDocument.load(bytes)).getForm()));
    expect(restored.find(form => form.getTextField('ID').getText() === '00068')?.getTextField('Name').getText()).toBe('لَيْلَى حَسَن');
    await writeFile(info.outputPath('guided.json'), JSON.stringify({ cold, loaded, preview, firstPreviewMs, firstOutputMs, auditIdle, auditReady, paths }, null, 2));
  });

  test(`M31 ${lang} hands all six goals to their existing tools by keyboard`, async ({ page }) => {
    await page.goto(route);
    const cases = [
      ['create', '#studio-heading'],
      ['design', '#designer-title'],
      ['packet', '#packet-heading'],
      ['compare-batches', '#batch-diff-heading'],
      ['extract', '#extract-heading'],
      ['verify', '#receipt-heading'],
      ['fill', '#files-heading'],
    ];
    for (const [mode, heading] of cases) {
      const goal = page.getByTestId('goal-' + mode);
      await goal.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByTestId('mode-' + mode)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator(heading!)).toBeVisible();
      if (mode === 'fill' || mode === 'packet') await expect(page.locator(heading!)).toBeFocused();
      if (mode === 'extract') await expect(page.getByTestId('goal-verify')).toHaveAccessibleName(arabic ? 'تحقّق من بيان تسليم' : 'Check a receipt instead');
    }
    await noOverflow(page);
  });
}

if (base !== '/') test('M31 mounted Edge loads a real PDF worker, shapes an Arabic seal and prints the batch', async ({ page, request, traffic }, info) => {
  const expectedOrigin = process.env.SITE_URL!;
  const paths: string[] = [];
  const warnings: string[] = [];
  page.context().on('request', req => { if (/^https?:/.test(req.url())) paths.push(new URL(req.url()).pathname); });
  page.on('console', message => { if (message.type() === 'warning') warnings.push(message.text()); });
  const home = await page.goto(base, { waitUntil: 'networkidle' });
  expect(home?.status()).toBe(200);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', expectedOrigin + base);
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', /connect-src 'none'/);
  await expect(page.locator('a.locale')).toHaveAttribute('href', arabicPath);
  await page.locator('a.locale').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  expect(new URL(page.url()).pathname).toBe(arabicPath);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', expectedOrigin + arabicPath);
  await expect(page.locator('a.locale')).toHaveAttribute('href', base);
  await page.getByRole('button', { name: labels.ar.demo }).click();
  await expect(page.getByTestId('ready-count')).toHaveText('4');
  const blank = await canvasInk(page);
  expect(traffic.workers.some(url => /\/assets\/pdf\.worker\.min-[\w-]+\.mjs$/.test(new URL(url).pathname))).toBe(true);
  await page.getByTestId('approval-seal-toggle').click();
  await page.getByTestId('seal-preset-approved').click();
  await expect(page.getByTestId('approval-seal-label-ar')).toHaveValue('معتمد');
  await expect(page.locator('#preview-heading + p')).toContainText('ختم الاعتماد الرسمي');
  await expect.poll(async () => (await canvasInk(page)).dark).toBeGreaterThan(blank.dark + 100);
  const sealed = await canvasInk(page);
  const output = await readFile(await download(page, labels.ar.print, info.outputPath('seal'), 'arabiform-merged.pdf'));
  const pdf = await PDFDocument.load(output);
  expect(pdf.getPageCount()).toBe(4);
  expect(pdf.getForm().getFields()).toHaveLength(0);
  expect(paths.every(path => path.startsWith(base))).toBe(true);
  expect(paths).toContain(base + 'fonts/NotoNaskhArabic-Regular.ttf');
  expect(warnings).toEqual([]);
  const fallback = await request.get(base + 'missing/nested/', { headers: { Accept: 'text/html' } });
  expect(fallback.status()).toBe(404);
  expect(await fallback.text()).toContain(`href="${arabicPath}"`);
  expect((await request.get(base.slice(0, -1) + '-wrong/')).status()).toBe(404);
  expect(await (await request.get(base + 'assets/missing.mjs')).text()).toBe('');
  await noOverflow(page);
  await writeFile(info.outputPath('mounted.json'), JSON.stringify({ paths, warnings, blank, sealed, outputBytes: output.length, workerUrls: traffic.workers }, null, 2));
});
