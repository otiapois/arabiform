import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Locator, Page, TestInfo } from '@playwright/test';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { PDFArray, PDFDocument, PDFName, PDFRawStream, type PDFPage } from 'pdf-lib';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { canvasInk, expect, noOverflow, test } from './browser';
import { download } from './downloads';
import { auditPage } from './m10-accessibility';

const base = normalizeBasePath(process.env.VITE_BASE);
const arabicPath = base + 'ar/pdf-mail-merge' + (base === '/' ? '' : '/');
const demo = resolve('fixtures/m33/synthetic-bilingual-statements.csv');
const sha = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex');
const columns = ['Document ID', 'RecipientName', 'Currency', 'IssueDate', 'Description', 'Qty', 'Unit Price', 'VAT %', 'Item Code'];
const rowOne = ['00005', 'مَرْيَم / Maryam', 'SAR', '2025-01-15', 'قِرَاءَة / Reading', '2', '17.25', '15', '00011'];
const rowTwo = ['00005', 'مَرْيَم / Maryam', 'SAR', '2025-01-15', 'دَفْتَر / Notebook', '1', '5.01', '0', '00012'];
const rowConflict = rowTwo.map((value, index) => index === 2 ? 'USD' : value);
const csv = (...rows: string[][]) => Buffer.from([columns, ...rows].map(row => row.join(',')).join('\n') + '\n');
const outputs = ['arabiform-statements.zip', 'arabiform-statements-merged.pdf', 'statement-custody-manifest.json'] as const;
const copy = {
  en: {
    title: 'Itemized Statement Pack', demo: 'Synthetic Bilingual Invoice & Tuition Statement Demo',
    choose: 'Choose table', sample: 'Synthetic Sample', monochrome: 'Black-and-white PDFs',
    next: 'Next page', prev: 'Previous page', page: (page: number, total: number) => `Page ${page} of ${total}`,
    downloads: ['Statement ZIP (.zip)', 'Merged Printable PDF (.pdf)', 'Custody Manifest JSON (.json)'],
    counts: 'Statements: 3 · Line items: 27 · Pages: 4', hold: 'Pack on hold', conflict: 'Row 3 · 00005 · Currency',
    steps: ['Add table', 'Check pages', 'Download'],
  },
  ar: {
    title: 'حزمة كشوف مفصّلة', demo: 'عينة اصطناعية لفاتورة وكشف رسوم وإيصال باللغتين',
    choose: 'اختر جدولًا', sample: 'عينة اصطناعية', monochrome: 'ملفات PDF بالأبيض والأسود',
    next: 'الصفحة التالية', prev: 'الصفحة السابقة', page: (page: number, total: number) => `الصفحة ${page} من ${total}`,
    downloads: ['أرشيف الكشوف (.zip)', 'ملف مدمج للطباعة (.pdf)', 'بيان سلسلة الحيازة (.json)'],
    counts: 'الكشوف 3 · البنود 27 · الصفحات 4', hold: 'الحزمة معلّقة', conflict: 'الصف 3 · 00005 · Currency',
    steps: ['أضف جدولًا', 'افحص الصفحات', 'نزّل الملفات'],
  },
};

function workbook() {
  const spreadsheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const pkg = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const names = ['رسوم 2025', 'Internal', 'Currency conflict'];
  const sheets = [[rowOne, rowTwo], [rowOne], [rowOne, rowConflict]];
  const files: Record<string, string> = {
    '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${names.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${spreadsheet}" xmlns:r="${rel}"><sheets>${names.map((name, index) => `<sheet name="${name}" sheetId="${index + 1}" r:id="rId${index + 1}"${index === 1 ? ' state="hidden"' : ''}/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${pkg}">${names.map((_, index) => `<Relationship Id="rId${index + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join('')}</Relationships>`,
  };
  for (const [index, rows] of sheets.entries()) {
    files[`xl/worksheets/sheet${index + 1}.xml`] = `<worksheet xmlns="${spreadsheet}"><sheetData>${[columns, ...rows].map((values, pos) =>
      `<row r="${pos + 1}">${values.map((value, column) => `<c r="${String.fromCharCode(65 + column)}${pos + 1}" t="inlineStr"><is><t>${value}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
  }
  return zipSync(Object.fromEntries(Object.entries(files).map(([path, source]) => [path, strToU8(source)])));
}

type ExpectedDocument = [id: string, currency: string, pages: number, items: number, subtotal: string, vat: string, grand: string];
const sampleDocuments: ExpectedDocument[] = [
  ['00123', 'SAR', 2, 24, '44472', '3336', '47808'],
  ['00007', 'AED', 1, 2, '12500', '0', '12500'],
  ['00042', 'USD', 1, 1, '4250', '0', '4250'],
];
const feeDocuments: ExpectedDocument[] = [['00005', 'SAR', 1, 2, '3951', '518', '4469']];

function contentHashes(page: PDFPage) {
  const content = page.node.Contents();
  const streams = content instanceof PDFArray ? content.asArray().map(entry => page.doc.context.lookup(entry)) : [content];
  expect(streams.length).toBeGreaterThan(0);
  return streams.map(stream => {
    expect(stream).toBeInstanceOf(PDFRawStream);
    return sha((stream as PDFRawStream).getContents());
  });
}

async function verifyFiles(page: Page, locale: keyof typeof copy, directory: string, source: {
  name: string; bytes: Uint8Array; sheet?: string; monochrome?: boolean;
}, expected: ExpectedDocument[]) {
  const save = async (index: 0 | 1 | 2) => readFile(await download(page, copy[locale].downloads[index]!, directory, outputs[index]));
  const zip = await save(0);
  const merged = await save(1);
  const manifestFile = await save(2);
  const members = unzipSync(zip);
  const manifest = JSON.parse(manifestFile.toString('utf8'));
  expect(manifest).toMatchObject({
    version: 1, kind: 'arabiform-statement-pack', groupKey: 'Document ID', currencyColumn: 'Currency',
    colorSpace: source.monochrome ? 'DeviceGray' : 'DeviceRGB',
  });
  expect(manifest.sources).toEqual({ rosterName: source.name, rosterSha256: sha(source.bytes),
    ...(source.sheet ? { sheetName: source.sheet } : {}) });
  expect(Object.keys(members)).toEqual(expected.map(([id]) => `${id}.pdf`));
  expect(manifest.documents).toHaveLength(expected.length);
  const pdf = await PDFDocument.load(merged);
  const mergedPages = pdf.getPages();
  const pageCount = expected.reduce((sum, [, , pages]) => sum + pages, 0);
  expect(mergedPages).toHaveLength(pageCount);
  expect(manifest.mergedPdf).toEqual({ filename: outputs[1], bytes: merged.length, sha256: sha(merged), pageCount });
  let offset = 0;
  const independent = [];
  for (const [index, [id, currency, pages, items, subtotal, vat, grand]] of expected.entries()) {
    const filename = `${id}.pdf`;
    const bytes = members[filename]!;
    const member = await PDFDocument.load(bytes);
    expect(member.catalog.has(PDFName.of('AcroForm'))).toBe(false);
    expect(member.getPageCount()).toBe(pages);
    expect(manifest.documents[index]).toMatchObject({
      documentId: id, currency, filename, bytes: bytes.length, sha256: sha(bytes), pageCount: pages, itemCount: items,
      subtotalCents: subtotal, vatTotalCents: vat, grandTotalCents: grand,
      firstMergedPage: offset + 1, lastMergedPage: offset + pages,
    });
    expect(manifest.documents[index].sourceRowNumbers).toHaveLength(items);
    const memberPages = member.getPages().map(contentHashes);
    expect(mergedPages.slice(offset, offset + pages).map(contentHashes)).toEqual(memberPages);
    await writeFile(join(directory, filename), bytes);
    independent.push({ id, sha256: sha(bytes), memberPages });
    offset += pages;
  }
  await writeFile(join(directory, 'readback.json'), JSON.stringify({
    sourceSha256: sha(source.bytes), zipSha256: sha(zip), manifestSha256: sha(manifestFile),
    mergedSha256: sha(merged), mergedPages: pageCount, documents: independent,
  }, null, 2));
  return manifest;
}

async function enter(page: Page, locale: keyof typeof copy) {
  const paths: string[] = [];
  page.context().on('request', request => paths.push(new URL(request.url()).pathname));
  await page.goto(locale === 'ar' ? arabicPath : base + 'arabic-pdf-form-filler' + (base === '/' ? '' : '/'), { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');
  const idle = [...paths];
  const heavy = /\.(?:pdf|wasm)$|\/assets\/[^/]*(?:pdf|qr|font|harfbuzz)/i;
  expect(idle.filter(path => /\.m?js$/i.test(path))).toEqual([expect.stringMatching(/^\/.*assets\/index-[\w-]+\.js$/)]);
  expect(idle.filter(path => heavy.test(path) || /statement/i.test(path))).toEqual([]);
  const panel = page.getByTestId('statement-workbench');
  await expect(panel).toHaveCount(0);
  await page.getByTestId('mode-compare-batches').focus();
  await page.keyboard.press('Tab');
  const mode = page.getByTestId('mode-statement');
  await expect(mode).toBeFocused();
  await expect(mode).toHaveAccessibleName(copy[locale].title);
  await page.keyboard.press('Enter');
  await expect(mode).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.getByRole('heading', { name: copy[locale].title })).toBeFocused();
  await expect(panel.locator('.guided-steps li')).toHaveText(copy[locale].steps.map((step, index) => `${index + 1}${step}`));
  await page.keyboard.press('Tab');
  await expect(panel.getByTestId('statement-upload')).toBeFocused();
  await expect(panel.getByTestId('statement-upload')).toHaveAccessibleName(copy[locale].choose);
  await expect(panel.getByTestId('statement-progress')).toHaveAttribute('data-step', '1');
  expect(paths.slice(idle.length)).toContainEqual(expect.stringMatching(/StatementWorkbench-[\w-]+\.js$/));
  expect(paths.slice(idle.length).filter(path => heavy.test(path) || /statement-pack\.worker/i.test(path))).toEqual([]);
  return { panel, idle, paths };
}

async function glyphOrder(extension: Locator, value: string) {
  await expect(extension).toHaveText(value);
  const glyphs = await extension.evaluate(element => {
    const node = element.firstChild!;
    return Array.from(element.textContent!, (char, index) => {
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + 1);
      return { char, x: range.getBoundingClientRect().left };
    });
  });
  for (let index = 1; index < glyphs.length; index++) {
    expect(glyphs[index]!.x, `${value} ${glyphs[index]!.char}`).toBeGreaterThan(glyphs[index - 1]!.x);
  }
  return glyphs;
}

async function capture(page: Page, info: TestInfo, arabic: boolean) {
  const directory = process.env.ARABIFORM_M33_SCREENSHOT_DIR;
  const mobile = info.project.name === 'mobile';
  if (!directory || (mobile && !arabic)) return;
  await mkdir(directory, { recursive: true });
  await page.locator(mobile ? '#statement-preview-heading' : '#statement-heading').evaluate(async (element) => {
    await document.fonts.ready;
    element.scrollIntoView({ block: 'start', behavior: 'instant' });
    window.scrollBy({ top: -20, behavior: 'instant' });
  });
  await expect(page.locator('canvas[data-rendered="true"]')).toBeInViewport();
  await page.screenshot({ path: join(directory, mobile ? 'mobile-m33-statement.png' : `desktop-m33-statement-${arabic ? 'ar' : 'en'}.png`), animations: 'disabled' });
}

for (const locale of ['en', 'ar'] as const) {
  const text = copy[locale];
  test(`M33 ${locale} one-click statement demo previews continuation pages and downloads a matching pack`, async ({ page, traffic }, info) => {
    const { panel, paths, idle } = await enter(page, locale);
    expect(traffic.workers).toEqual([]);
    if (locale === 'ar') {
      for (const [index, suffix] of ['.csv', '.xlsx'].entries()) {
        await glyphOrder(panel.locator('.file-box .quiet bdi[dir="ltr"]').nth(index), suffix);
      }
    }
    const demoButton = panel.getByRole('button', { name: text.demo, exact: true });
    await demoButton.focus();
    await page.keyboard.press('Enter');
    await expect(panel.getByTestId('statement-progress')).toHaveAttribute('data-step', '3');
    await expect(panel.getByText(text.sample, { exact: true })).toBeVisible();
    await expect(panel.getByTestId('statement-counts')).toHaveText(text.counts);
    const canvas = panel.locator('canvas[data-rendered="true"]');
    const currentPage = panel.getByTestId('statement-page');
    const documents = panel.getByTestId('statement-document');
    const next = panel.getByRole('button', { name: text.next, exact: true });
    const prev = panel.getByRole('button', { name: text.prev, exact: true });
    await expect(currentPage).toHaveText(text.page(1, 2));
    await expect(prev).toBeDisabled();
    const pageOne = await canvasInk(page);
    const firstHash = sha(await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL()));
    await expect(panel.getByText('478.08 SAR', { exact: true })).toBeVisible();
    await next.focus();
    await page.keyboard.press('Enter');
    await expect(currentPage).toHaveText(text.page(2, 2));
    await expect(next).toBeDisabled();
    const continuation = await canvasInk(page);
    const continuationHash = sha(await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL()));
    expect(continuationHash).not.toBe(firstHash);
    await noOverflow(page);
    await capture(page, info, locale === 'ar');
    const contrast = await auditPage(page, 'workbench');
    await documents.selectOption({ index: 1 });
    await expect(currentPage).toHaveText(text.page(1, 1));
    await expect(panel.getByText('125.00 AED', { exact: true }).last()).toBeVisible();
    await canvasInk(page);
    await documents.selectOption({ index: 2 });
    await expect(currentPage).toHaveText(text.page(1, 1));
    await expect(panel.getByText('42.50 USD', { exact: true }).last()).toBeVisible();
    await canvasInk(page);
    await documents.selectOption({ index: 0 });
    await expect(currentPage).toHaveText(text.page(1, 2));
    await canvasInk(page);
    expect(sha(await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL()))).toBe(firstHash);
    const buttons = panel.getByTestId('statement-downloads').getByRole('button');
    await expect(buttons).toHaveCount(3);
    const extensions = [];
    if (locale === 'ar') for (const [index, suffix] of ['(.zip)', '(.pdf)', '(.json)'].entries()) {
      extensions.push(await glyphOrder(buttons.nth(index).locator('bdi[dir="ltr"]'), suffix));
    }
    const manifest = await verifyFiles(page, locale, info.outputPath('demo'), {
      name: 'synthetic-bilingual-statements.csv', bytes: await readFile(demo),
    }, sampleDocuments);
    expect(traffic.workers.some(url => /statement-pack\.worker/i.test(url))).toBe(true);
    expect(traffic.workers.some(url => /pdf\.worker/i.test(url))).toBe(true);
    await noOverflow(page);
    await writeFile(info.outputPath('statement-demo.json'), JSON.stringify({ idle, paths, pageOne, firstHash,
      continuation, continuationHash, contrast, extensions, manifest }, null, 2));
  });

  test(`M33 ${locale} validates local CSV and visible XLSX tabs and clears held or replaced artifacts`, async ({ page }, info) => {
    const { panel } = await enter(page, locale);
    await mkdir(info.outputDir, { recursive: true });
    const input = panel.getByTestId('statement-upload');
    const progress = panel.getByTestId('statement-progress');
    const picker = panel.getByTestId('statement-worksheet');
    const downloads = panel.getByTestId('statement-downloads');
    const hold = panel.getByTestId('statement-hold');
    const csvName = 'رسوم sample.csv';
    const xlsxName = 'رسوم sample.xlsx';
    const csvBytes = csv(rowOne, rowTwo);
    const bookBytes = workbook();
    const csvPath = info.outputPath(csvName);
    const xlsxPath = info.outputPath(xlsxName);
    await Promise.all([writeFile(csvPath, csvBytes), writeFile(xlsxPath, bookBytes)]);
    await input.setInputFiles(csvPath);
    await expect(progress).toHaveAttribute('data-status', 'ready');
    await expect(picker).toHaveCount(0);
    await expect(panel.getByText('44.69 SAR', { exact: true })).toBeVisible();
    await canvasInk(page);
    const original = await verifyFiles(page, locale, info.outputPath('csv'), { name: csvName, bytes: csvBytes }, feeDocuments);
    if (locale === 'ar') await glyphOrder(panel.locator('.loaded-filename bdi[dir="ltr"]'), '.csv');
    await input.setInputFiles(xlsxPath);
    await expect(progress).toHaveAttribute('data-status', 'worksheet');
    await expect(picker).toHaveValue('');
    await expect(picker.locator('option:not(:disabled)')).toHaveText(['رسوم 2025', 'Currency conflict']);
    await expect(panel.locator('canvas')).toHaveCount(0);
    await expect(downloads).toHaveCount(0);
    if (locale === 'ar') await glyphOrder(panel.locator('.loaded-filename bdi[dir="ltr"]'), '.xlsx');

    await picker.selectOption('رسوم 2025');
    await expect(progress).toHaveAttribute('data-status', 'ready');
    await canvasInk(page);
    const blackAndWhite = panel.getByRole('checkbox', { name: text.monochrome });
    await expect(blackAndWhite).not.toBeChecked();
    const removed = page.evaluate(() => new Promise<boolean>(resolve => {
      const observer = new MutationObserver(() => {
        if (document.querySelector('[data-testid="statement-progress"][data-status="checking"]')) {
          observer.disconnect();
          resolve(!document.querySelector('[data-testid="statement-downloads"], [data-testid="statement-preview"]'));
        }
      });
      observer.observe(document.querySelector('[data-testid="statement-workbench"]')!, { attributes: true, childList: true, subtree: true });
    }));
    await blackAndWhite.check();
    expect(await removed).toBe(true);
    await expect(progress).toHaveAttribute('data-status', 'ready');
    await canvasInk(page);
    const monochrome = await verifyFiles(page, locale, info.outputPath('xlsx-monochrome'), {
      name: xlsxName, bytes: bookBytes, sheet: 'رسوم 2025', monochrome: true,
    }, feeDocuments);
    expect(monochrome.mergedPdf.sha256).not.toBe(original.mergedPdf.sha256);

    await picker.selectOption('Currency conflict');
    await expect(progress).toHaveAttribute('data-status', 'blocked');
    await expect(progress).toHaveAttribute('data-step', '2');
    await expect(hold).toContainText(text.hold);
    await expect(hold.locator('li')).toHaveCount(1);
    await expect(hold.locator('li')).toContainText(text.conflict);
    await expect(panel.locator('canvas')).toHaveCount(0);
    await expect(downloads).toHaveCount(0);
    await noOverflow(page);

    await picker.selectOption('رسوم 2025');
    await expect(progress).toHaveAttribute('data-status', 'ready');
    await expect(downloads.getByRole('button')).toHaveCount(3);
    await expect(hold).toHaveCount(0);
    await input.setInputFiles({ name: 'conflict.csv', mimeType: 'text/csv', buffer: csv(rowOne, rowConflict) });
    await expect(progress).toHaveAttribute('data-status', 'blocked');
    await expect(hold.locator('li')).toContainText(text.conflict);
    await expect(picker).toHaveCount(0);
    await expect(downloads).toHaveCount(0);
    await noOverflow(page);
    await writeFile(info.outputPath('statement-sources.json'), JSON.stringify({ csv: original, workbook: monochrome,
      hold: await hold.innerText(), removedOnModeChange: await removed }, null, 2));
  });
}
