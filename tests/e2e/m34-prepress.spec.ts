import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import type { Locator, Page, TestInfo } from '@playwright/test';
import { unzipSync } from 'fflate';
import Papa from 'papaparse';
import { PDFDocument } from 'pdf-lib';
import type { PrepressAudit } from '../../src/core/prepress/inspector';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { expect, noOverflow, test } from './browser';
import { download } from './downloads';
import { auditPage } from './m10-accessibility';

const base = normalizeBasePath(process.env.VITE_BASE);
const arabicPath = base + 'ar/pdf-mail-merge' + (base === '/' ? '' : '/');
const fixture = (name: string) => resolve('fixtures', 'm34', name);
const stressPdf = fixture('prepress-stress.pdf');
const stressCsv = fixture('prepress-stress.csv');
const cleanPdf = fixture('prepress-clean.pdf');
const cleanCsv = fixture('prepress-clean.csv');
const sha = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex');
const categories = ['hidden-controls', 'phone-iban', 'currency-decimal', 'signed-percent', 'numeric-date', 'sku-model',
  'url-email', 'brackets-quotes', 'mixed-digit-scripts', 'tashkeel'];
const fields = ['Name', 'Details', 'Price', 'Code'];
const decode = (bytes: Uint8Array) => new TextDecoder('utf-8', { fatal: true }).decode(bytes);
const direction = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu;
const legacyDirection = /[\u200e\u200f\u202a-\u202e]/u;
const copy = {
  en: {
    check: 'Check Before Export', title: 'Pre-Export Health Check', close: 'Close', print: 'Print Safety',
    text: 'Arabic-English Text Check', sample: 'Load Mixed Arabic-English Stress Sample', synthetic: 'Synthetic Sample',
    fix: 'Fix All Safe Issues', audit: 'Download Pre-Flight Audit', pdf: 'Choose PDF', roster: 'Choose CSV or Excel',
    zip: 'Download Clean PDFs (.zip)', rendered: 'Rendered PDF page',
  },
  ar: {
    check: 'افحص قبل التصدير', title: 'فحص جاهزية التصدير', close: 'إغلاق', print: 'سلامة الطباعة',
    text: 'فحص النص العربي والإنجليزي', sample: 'حمّل عينة الاختبار بالعربية والإنجليزية', synthetic: 'عينة اصطناعية',
    fix: 'أصلح كل المشكلات الآمنة', audit: 'نزّل تقرير الفحص', pdf: 'اختر ملف PDF', roster: 'اختر ملف CSV أو Excel',
    zip: 'نزّل ملفات PDF الجاهزة (ZIP)', rendered: 'صفحة PDF المعروضة',
  },
};

async function rasterHash(canvas: Locator) {
  await expect(canvas).toHaveAttribute('data-rendered', 'true');
  return sha(await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL()));
}

function sourceRows(bytes: Uint8Array) {
  const source = Papa.parse<Record<string, string>>(decode(bytes), { header: true, skipEmptyLines: true });
  expect(source.errors).toEqual([]);
  return source.data;
}

function effectiveHash(rows: Record<string, string>[]) {
  return sha(JSON.stringify(rows.map((values, index) => [index + 2, Object.keys(values).sort().map(key => [key, values[key]])])));
}

async function audits(page: Page, text: typeof copy.en, directory: string) {
  const jsonPath = await download(page, text.audit + ' (.json)', directory, 'preflight-audit.json');
  const audit: PrepressAudit = JSON.parse(decode(await readFile(jsonPath)));
  const csvPath = await download(page, text.audit + ' (.csv)', directory, 'preflight-audit.csv');
  const csv = await readFile(csvPath);
  expect([...csv.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  const utf8 = decode(csv);
  const parsed = Papa.parse<Record<string, string>>(utf8, { header: true, skipEmptyLines: true });
  expect(parsed.errors).toEqual([]);
  for (const [index, entry] of audit.findings.entries()) {
    expect(parsed.data[index]).toMatchObject({
      section: entry.section, code: entry.code, severity: entry.severity, summaryEn: entry.summary.en,
      summaryAr: entry.summary.ar, summaryZh: entry.summary.zh,
      templateSha256: audit.sources.templateSha256, dataSha256: audit.sources.dataSha256 ?? '',
      effectiveRowsSha256: audit.sources.effectiveRowsSha256 ?? '',
    });
    expect(parsed.data[index]!.fieldName).toBe(entry.fieldName?.startsWith('=') ? "'" + entry.fieldName : entry.fieldName ?? '');
  }
  const quoted = audit.findings.flatMap(entry => Object.values(entry.summary)).find(summary => /[",\r\n]/.test(summary));
  if (quoted) expect(utf8).toContain('"' + quoted.replaceAll('"', '""') + '"');
  expect(parsed.data.some(row => /\p{Script=Arabic}/u.test(row.summaryAr ?? ''))).toBe(true);
  return { audit, csvSha256: sha(csv) };
}

async function guideGeometry(dialog: Locator, page: PrepressAudit['pages'][number]) {
  expect(page.rotation).toBe(90);
  const [left, bottom, right, top] = page.boxes.crop.pdf;
  const paper = dialog.getByTestId('prepress-guide-layer');
  await expect(paper).toHaveAttribute('data-page', String(page.pageNumber));
  await expect(paper).toHaveAttribute('data-rotation', '90');
  const actual = await paper.evaluate(layer => Array.from(layer.querySelectorAll<HTMLElement>('.prepress-guide'), el => ({
    guide: el.dataset.guide,
    left: parseFloat(el.style.left), top: parseFloat(el.style.top),
    width: parseFloat(el.style.width), height: parseFloat(el.style.height),
    border: getComputedStyle(el).borderTopStyle, color: getComputedStyle(el).borderTopColor,
  })));
  const guides = { trim: page.boxes.trim, bleed: page.boxes.bleed, safe: page.safeZone };
  expect(actual).toHaveLength(3);
  expect(new Set(actual.map(guide => guide.color)).size).toBe(3);
  for (const guide of actual) {
    const [x0, y0, x1, y1] = guides[guide.guide as keyof typeof guides]!.pdf;
    expect(guide.left).toBeCloseTo((y0 - bottom) / (top - bottom) * 100, 4);
    expect(guide.top).toBeCloseTo((x0 - left) / (right - left) * 100, 4);
    expect(guide.width).toBeCloseTo((y1 - y0) / (top - bottom) * 100, 4);
    expect(guide.height).toBeCloseTo((x1 - x0) / (right - left) * 100, 4);
    expect(guide.border).toBe('dashed');
  }
  return actual;
}

async function capture(page: Page, info: TestInfo, arabic: boolean) {
  const directory = process.env.ARABIFORM_M34_SCREENSHOT_DIR;
  const mobile = info.project.name === 'mobile';
  if (!directory || (mobile && !arabic)) return;
  await mkdir(directory, { recursive: true });
  await page.evaluate(async () => {
    await document.fonts.ready;
    document.querySelector('.prepress-body')?.scrollTo(0, 0);
  });
  const name = mobile ? 'mobile-m34-prepress.png' : 'desktop-m34-prepress-' + (arabic ? 'ar' : 'en') + '.png';
  await page.screenshot({ path: join(directory, name), animations: 'disabled' });
}

for (const locale of ['en', 'ar'] as const) {
  const arabic = locale === 'ar';
  const text = copy[locale];
  test('M34 ' + locale + ' checks the live workbench, marks a rotated page and applies safe roster fixes', async ({ page, traffic }, info) => {
    const requests: string[] = [];
    page.context().on('request', request => requests.push(new URL(request.url()).pathname));
    await page.goto(arabic ? arabicPath : base + 'arabic-pdf-form-filler' + (base === '/' ? '' : '/'), { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('dir', arabic ? 'rtl' : 'ltr');
    await expect(page.getByTestId('pdf-upload')).toHaveAccessibleName(text.pdf);
    await expect(page.getByTestId('roster-upload')).toHaveAccessibleName(text.roster);
    const idle = requests.slice();
    expect(idle.filter(path => /\.(m?js)$/i.test(path))).toEqual([expect.stringMatching(/\/assets\/index-[\w-]+\.js$/)]);
    const heavy = (path: string) => /\.(?:pdf|wasm)$|\/assets\/[^/]*(?:pdf|qr|font|harfbuzz)/i
      .test(path.replace(/-[\w-]{8}(?=\.[a-z]+$)/i, ''));
    expect(idle.filter(path => heavy(path) || /prepress/i.test(path))).toEqual([]);
    expect(traffic.workers).toEqual([]);
    const control = page.getByRole('button', { name: text.check, exact: true });
    await expect(control).toBeInViewport();
    const dialog = page.getByTestId('prepress-dialog');
    await expect(dialog).toHaveCount(0);
    await control.focus();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAccessibleName(text.title);
    await expect(dialog.getByRole('button', { name: text.close, exact: true })).toBeFocused();
    const print = dialog.getByRole('tab', { name: text.print, exact: true });
    const textTab = dialog.getByRole('tab', { name: text.text, exact: true });
    await page.keyboard.press('Tab');
    await expect(print).toBeFocused();
    await page.keyboard.press(arabic ? 'ArrowLeft' : 'ArrowRight');
    await expect(textTab).toBeFocused();
    await expect(textTab).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Home');
    await expect(print).toBeFocused();
    expect(requests.slice(idle.length).some(path => /PrepressCheck-[\w-]+\.js$/i.test(path))).toBe(true);
    expect(requests.slice(idle.length).filter(path => heavy(path) || /\/(?:inspector|bidi-preflight|prepress-demo|tashkeel-integrity)-/.test(path))).toEqual([]);

    const sample = dialog.getByRole('button', { name: text.sample, exact: true });
    await expect(sample).toBeEnabled();
    const started = performance.now();
    await sample.click();
    await expect(dialog.getByText(text.synthetic, { exact: true })).toBeVisible();
    await expect(dialog.getByTestId('prepress-status')).toHaveAttribute('data-severity', 'RED');
    await expect(dialog.getByRole('img', { name: text.rendered, exact: true })).toHaveAttribute('data-rendered', 'true');
    const firstMs = Math.round(performance.now() - started);
    expect(firstMs).toBeLessThan(3_000);
    await expect(dialog.getByTestId('prepress-guide-layer')).toBeVisible();
    const before = await audits(page, text, info.outputPath('before'));
    const sourcePdf = await readFile(stressPdf);
    const sourceCsv = await readFile(stressCsv);
    const original = sourceRows(sourceCsv);
    expect(before.audit.sources).toEqual({
      templateSha256: sha(sourcePdf), dataSha256: sha(sourceCsv), effectiveRowsSha256: effectiveHash(original),
    });
    expect(before.audit.safeMarginMm).toBe(5);
    const rotatedPage = before.audit.pages.find(({ rotation }) => rotation === 90)!;
    expect(rotatedPage).toBeDefined();
    if (before.audit.pages.length > 1) {
      await dialog.getByTestId('preview-pages').locator('button[data-page="' + rotatedPage.pageNumber + '"]').click();
    }
    const guidesAtFive = await guideGeometry(dialog, rotatedPage);
    await expect(dialog.locator('[data-finding="SAFE_ZONE_VIOLATION"] .prepress-deficit').first()).toContainText('mm');
    await expect(dialog.getByTestId('prepress-diacritics')).toHaveText(arabic ? 'تم التحقق' : 'Verified');
    const contrast = await auditPage(page, 'dialog');
    const margin = dialog.getByTestId('prepress-margin');
    await expect(margin).toHaveAttribute('min', '3');
    await expect(margin).toHaveAttribute('max', '15');
    await margin.fill('9');
    await expect(dialog.locator('.prepress-legend [data-guide="safe"]')).toContainText('9 mm');
    const marginReport = await audits(page, text, info.outputPath('margin'));
    expect(marginReport.audit.safeMarginMm).toBe(9);
    const guidesAtNine = await guideGeometry(dialog, marginReport.audit.pages[rotatedPage.pageNumber - 1]!);
    expect(guidesAtNine.find(guide => guide.guide === 'safe')!.width).toBeLessThan(guidesAtFive.find(guide => guide.guide === 'safe')!.width);
    expect(guidesAtNine.filter(guide => guide.guide !== 'safe')).toEqual(guidesAtFive.filter(guide => guide.guide !== 'safe'));

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(control).toBeFocused();
    await expect(control).toHaveAttribute('data-severity', 'RED');
    await expect(control).toHaveAccessibleDescription(arabic ? 'تحتاج إلى إصلاح' : 'Needs attention');
    await expect(page.locator('#preview').getByTestId('prepress-guide-layer')).toHaveAttribute('data-page', String(rotatedPage.pageNumber));
    const initiallyReady = original.filter(row => !Object.values(row).some(value => legacyDirection.test(value)));
    expect(initiallyReady.length).toBeLessThan(original.length);
    await expect(page.getByTestId('ready-count')).toHaveText(String(initiallyReady.length));
    const actualCanvas = page.locator('#preview canvas');
    const beforeHash = await rasterHash(actualCanvas);
    const beforeZip = unzipSync(await readFile(await download(page, text.zip, info.outputPath('before'), 'arabiform-clean.zip')));
    expect(Object.keys(beforeZip)).toHaveLength(initiallyReady.length);
    for (const [index, bytes] of Object.values(beforeZip).entries()) {
      const form = (await PDFDocument.load(bytes)).getForm();
      for (const field of fields) expect(form.getTextField(field).getText()).toBe(initiallyReady[index]![field]);
    }
    await control.click();
    await textTab.click();
    await expect(dialog.getByRole('tabpanel', { name: text.text })).toBeVisible();
    for (const category of categories) {
      const card = dialog.locator('[data-finding="' + category + '"]').first();
      await expect(card).toBeVisible();
      await expect(card.locator('.prepress-location')).toContainText(arabic ? 'الصف' : 'Row');
      await expect(card.locator('.prepress-location')).toContainText(arabic ? 'الحقل' : 'Field');
    }
    const fix = dialog.getByRole('button', { name: text.fix, exact: true });
    const beforeCount = before.audit.findings.filter(finding => finding.section === 'bidi' && finding.severity !== 'GREEN').length;
    await expect(dialog.getByTestId('prepress-text-count')).toHaveAttribute('data-count', String(beforeCount));
    await fix.click();
    const change = dialog.getByTestId('prepress-change');
    await expect(change).toHaveAttribute('data-before', String(beforeCount));
    await expect(fix).toBeDisabled();
    const after = await audits(page, text, info.outputPath('after'));
    const afterCount = after.audit.findings.filter(finding => finding.section === 'bidi' && finding.severity !== 'GREEN').length;
    expect(afterCount).toBeLessThan(beforeCount);
    await expect(change).toHaveAttribute('data-after', String(afterCount));
    expect(after.audit.sources).toMatchObject({ templateSha256: before.audit.sources.templateSha256, dataSha256: before.audit.sources.dataSha256 });
    expect(after.audit.sources.effectiveRowsSha256).not.toBe(before.audit.sources.effectiveRowsSha256);
    expect(after.csvSha256).not.toBe(before.csvSha256);
    expect(after.audit.findings).toContainEqual(expect.objectContaining({ fieldName: '=Review', severity: 'YELLOW' }));
    if (arabic) {
      for (const extension of ['json', 'csv']) {
        const suffix = dialog.getByRole('button', { name: text.audit + ' (.' + extension + ')', exact: true }).locator('bdi[dir="ltr"]');
        const left = await suffix.evaluate(element => Array.from(element.textContent!, (_, index) => {
          const value = document.createRange();
          value.setStart(element.firstChild!, index);
          value.setEnd(element.firstChild!, index + 1);
          return value.getBoundingClientRect().left;
        }));
        expect(left.every((x, index) => index === 0 || x > left[index - 1]!)).toBe(true);
      }
    }
    await page.keyboard.press('Escape');
    await expect(control).toBeFocused();
    await expect(page.getByTestId('ready-count')).toHaveText(String(original.length));
    await expect.poll(() => rasterHash(actualCanvas)).not.toBe(beforeHash);
    const afterHash = await rasterHash(actualCanvas);
    const afterZip = unzipSync(await readFile(await download(page, text.zip, info.outputPath('after'), 'arabiform-clean.zip')));
    expect(Object.keys(afterZip)).toHaveLength(original.length);
    let changes = 0;
    const effective = [];
    for (const [index, bytes] of Object.values(afterZip).entries()) {
      const form = (await PDFDocument.load(bytes)).getForm();
      const originalRow = original[index]!;
      const row = { ...originalRow };
      for (const field of fields) {
        const value = form.getTextField(field).getText();
        const initial = originalRow[field];
        expect(value?.replace(direction, '')).toBe(initial?.replace(direction, ''));
        row[field] = value!;
        changes += Number(value !== initial);
      }
      effective.push(row);
    }
    expect(changes).toBeGreaterThan(0);
    expect(effective.some(row => row.Code?.includes('\u2068XG-120\u2069'))).toBe(true);
    expect(after.audit.sources.effectiveRowsSha256).toBe(effectiveHash(effective));
    await control.click();
    await expect(change).toHaveAttribute('data-changed', String(changes));
    await print.click();
    await expect(dialog.getByRole('img', { name: text.rendered, exact: true })).toHaveAttribute('data-rendered', 'true');
    await expect(dialog.getByTestId('prepress-guide-layer')).toHaveAttribute('data-page', String(rotatedPage.pageNumber));
    if (process.env.ARABIFORM_M34_SCREENSHOT_DIR) {
      await margin.fill('5');
      await expect(dialog.getByRole('button', { name: text.audit + ' (.json)', exact: true })).toBeEnabled();
      expect(await guideGeometry(dialog, rotatedPage)).toEqual(guidesAtFive);
    }
    await capture(page, info, arabic);
    await page.keyboard.press('Escape');
    await noOverflow(page);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByTestId('pdf-upload').setInputFiles({
      name: 'saved-fields.pdf', mimeType: 'application/pdf', buffer: Buffer.from(Object.values(afterZip)[0]!),
    });
    await expect(page.getByText('saved-fields.pdf', { exact: true })).toBeVisible();
    await control.click();
    await textTab.click();
    const savedMarks = dialog.locator('[data-finding="tashkeel"]').filter({ hasText: 'Name' }).first();
    await expect(savedMarks).toBeVisible();
    await expect(savedMarks).toHaveAttribute('data-severity', 'GREEN');
    await expect(fix).toHaveCount(0);
    await page.keyboard.press('Escape');
    await writeFile(info.outputPath('prepress.json'), JSON.stringify({ idle, requests, firstMs, before, after,
      guidesAtFive, guidesAtNine, beforeHash, afterHash, contrast, changes }, null, 2));
  });
}

test('M34 invalidates an in-flight check when the workbench sources change', async ({ page }, info) => {
  await page.goto(base + 'arabic-pdf-form-filler' + (base === '/' ? '' : '/'));
  await page.getByTestId('pdf-upload').setInputFiles(stressPdf);
  await page.getByTestId('roster-upload').setInputFiles(stressCsv);
  await expect(page.locator('#preview canvas')).toHaveAttribute('data-rendered', 'true');
  let release!: () => void;
  let started!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const pending = new Promise<void>(resolve => { started = resolve; });
  await page.route(/\/inspector-[\w-]+\.js$/, async route => {
    started();
    await gate;
    await route.continue();
  });
  const control = page.getByRole('button', { name: copy.en.check, exact: true });
  const dialog = page.getByTestId('prepress-dialog');
  try {
    await control.click();
    await expect(dialog).toBeVisible();
    await pending;
    await expect(dialog.getByRole('button', { name: copy.en.sample, exact: true })).toBeDisabled();
    await expect(dialog.getByRole('button', { name: copy.en.audit + ' (.json)', exact: true })).toBeDisabled();
    await page.keyboard.press('Escape');
    await page.getByTestId('pdf-upload').setInputFiles(cleanPdf);
    await page.getByTestId('roster-upload').setInputFiles(cleanCsv);
    await expect(page.getByText('prepress-clean.csv', { exact: true })).toBeVisible();
    await control.click();
    await expect(dialog.getByRole('button', { name: copy.en.audit + ' (.json)', exact: true })).toBeDisabled();
  } finally {
    release();
  }
  await expect(dialog.getByTestId('prepress-status')).toHaveAttribute('data-severity', 'GREEN');
  const json = await download(page, copy.en.audit + ' (.json)', info.outputPath('latest'), 'preflight-audit.json');
  const audit: PrepressAudit = JSON.parse(decode(await readFile(json)));
  const [pdf, csv] = await Promise.all([readFile(cleanPdf), readFile(cleanCsv)]);
  expect(audit.sources).toEqual({ templateSha256: sha(pdf), dataSha256: sha(csv), effectiveRowsSha256: effectiveHash(sourceRows(csv)) });
  await expect(dialog.locator('[data-finding="SAFE_ZONE_VIOLATION"]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(control).toBeFocused();
});

test('M34 draws the sample in the modal first and releases the workbench preview when closed', async ({ page, traffic }) => {
  const control = page.getByRole('button', { name: copy.en.check, exact: true });
  const dialog = page.getByTestId('prepress-dialog');
  const sample = dialog.getByRole('button', { name: copy.en.sample, exact: true });
  const background = page.locator('#preview canvas');
  await page.goto(base + 'arabic-pdf-form-filler' + (base === '/' ? '' : '/'));
  await control.click();
  await sample.click();
  await expect(dialog.getByRole('img', { name: copy.en.rendered, exact: true })).toHaveAttribute('data-rendered', 'true');
  await expect(background).toHaveCount(1);
  await page.waitForLoadState('networkidle');
  await expect(background).not.toHaveAttribute('data-rendered', 'true');
  expect(traffic.workers.filter(url => /pdf\.worker/.test(url))).toHaveLength(1);

  await page.keyboard.press('Escape');
  await expect(control).toBeFocused();
  const rows = sourceRows(await readFile(stressCsv));
  await expect(page.getByTestId('ready-count')).toHaveText(String(
    rows.filter(row => !Object.values(row).some(value => legacyDirection.test(value))).length,
  ));
  const pixels = await rasterHash(background);
  const canvas = await background.elementHandle();
  await control.click();
  await expect(dialog).toBeVisible();
  expect(await canvas!.evaluate(node => node === document.querySelector('#preview canvas'))).toBe(true);
  expect(await rasterHash(background)).toBe(pixels);
  await page.keyboard.press('Escape');

  await page.reload({ waitUntil: 'networkidle' });
  let requested = false;
  let release!: () => void;
  const hold = new Promise<void>(resolve => { release = resolve; });
  await page.route(/\/prepress-demo-[\w-]+\.js$/, async route => {
    requested = true;
    await hold;
    await route.continue();
  });
  try {
    await control.click();
    await sample.click();
    await expect.poll(() => requested).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(control).toBeFocused();
  } finally {
    release();
  }
  await expect(background).toHaveAttribute('data-rendered', 'true');
});
