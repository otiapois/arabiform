import { mkdir, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import type { Page } from '@playwright/test';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { canvasInk, expect, noOverflow, test } from './browser';
import { auditPage } from './m10-accessibility';

const base = normalizeBasePath(process.env.VITE_BASE);
const mounted = (path: string) => base + path + (base === '/' ? '' : '/');
const workbench = mounted('ar/pdf-mail-merge');
const tafqeet = mounted('ar/tafqeet-numbers-to-arabic-words');
const receipt = mounted('ar/arabic-receipt-voucher-pdf');
const invoice = mounted('ar/arabic-tax-invoice-quote-pdf');
const hash = (id: string) => '#mena-starter=' + id;
const js = /\.(?:m?js|wasm)$/i;

function scriptRequests(page: Page) {
  const names: string[] = [];
  page.context().on('request', request => {
    const pathname = new URL(request.url()).pathname;
    if (js.test(pathname)) names.push(basename(pathname).replace(/-[\w-]{8}(?=\.[^.]+$)/, ''));
  });
  return names;
}

async function readySample(page: Page, id: string) {
  await expect(page.getByText(id + '.pdf', { exact: true })).toBeVisible();
  await expect(page.getByText(id + '-synthetic-sample.csv', { exact: true })).toBeVisible();
  await expect(page.getByTestId('total-count')).toHaveText('2');
  await expect(page.getByTestId('ready-count')).toHaveText('2');
  await expect(page.getByTestId('flagged-count')).toHaveText('0');
  await canvasInk(page);
}

async function exportedFields(page: Page, filename: string, fieldNames: string[]) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('download-zip').click(),
  ]);
  expect(await file.failure()).toBeNull();
  const files = unzipSync(await readFile((await file.path())!));
  expect(Object.keys(files).filter(name => name.endsWith('.pdf'))).toHaveLength(2);
  expect(files[filename]).toBeDefined();
  const pdf = await PDFDocument.load(files[filename]!);
  const form = pdf.getForm();
  return Object.fromEntries(fieldNames.map(name => [name, form.getTextField(name).getText()]));
}

test('A5 Tafqeet converts locally on input and opens a real receipt sample with one click', async ({ page, traffic }, info) => {
  const scripts = scriptRequests(page);
  await page.goto(tafqeet, { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  expect(scripts).toEqual(['tafqeet.js']);
  expect(traffic.workers).toEqual([]);

  const amount = page.getByRole('textbox', { name: 'المبلغ', exact: true });
  const currency = page.getByRole('combobox', { name: 'العملة', exact: true });
  const output = page.locator('output');
  await expect(currency.locator('option')).toHaveCount(8);
  await page.keyboard.press('Tab');
  await expect(amount).toBeFocused();
  await amount.fill('٢٩٩٫٥٠');
  await expect(output).toContainText('تسعة وتسعون ريالًا سعوديًا وخمسون هللةً');
  await expect(output).toHaveText(/^فقط .* لا غير$/);

  const screenDir = process.env.ARABIFORM_A5_SCREENSHOT_DIR;
  if (base === '/' && screenDir && info.project.name === 'desktop') {
    await mkdir(screenDir, { recursive: true });
    await page.evaluate(async () => {
      await document.fonts.ready;
      (document.activeElement as HTMLElement | null)?.blur();
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
    await page.screenshot({ path: join(screenDir, 'ar-a5-tafqeet-desktop.png'), fullPage: true, animations: 'disabled' });
  }

  await page.locator('[data-currency-pill="KWD"]').click();
  await expect(currency).toHaveValue('KWD');
  await amount.fill('2.015');
  await expect(output).toContainText('ديناران كويتيان وخمسة عشر فلسًا');
  await currency.selectOption('SAR');
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  await expect(output).toContainText('المنازل العشرية');
  await amount.fill('2');
  await page.getByRole('checkbox').uncheck();
  await expect(output).toHaveText('ريالان سعوديان');
  await expect(amount).not.toHaveAttribute('aria-invalid');
  expect(scripts).toContain('tafqeet-engine.js');
  expect(scripts).not.toContainEqual(expect.stringMatching(/pdf|harfbuzz|shaping|fonts|qr|WorkbenchRuntime/i));
  expect(traffic.workers).toEqual([]);
  await auditPage(page, 'idle');
  await noOverflow(page);

  const launch = page.getByTestId('launch-mena-receipt-voucher');
  await expect(launch).toHaveAttribute('href', workbench + hash('receipt-voucher'));
  await expect(page.getByTestId('launch-mena-tax-invoice')).toHaveAttribute('href', workbench + hash('tax-invoice'));
  await launch.click();
  await expect(page).toHaveURL(workbench + hash('receipt-voucher'));
  await readySample(page, 'receipt-voucher');
  expect(traffic.workers).toContainEqual(expect.stringMatching(/\/pdf\.worker[^/]*\.m?js$/));
  const fields = await exportedFields(page, 'RC-001.pdf', ['Amount', 'Tafqeet']);
  expect(fields.Amount).toBe('299.50');
  expect(fields.Tafqeet).toContain('تسعة وتسعون ريالًا سعوديًا وخمسون هللةً');
});

test('A5 static document guides reach their samples and the invoice recalculates VAT from an edited row', async ({ page, traffic }, info) => {
  const scripts = scriptRequests(page);
  await page.goto(receipt, { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { level: 1 })).toContainText('سند قبض وسند صرف');
  await expect(page.getByTestId('launch-mena-receipt-voucher')).toHaveAttribute('href', workbench + hash('receipt-voucher'));
  const screenDir = process.env.ARABIFORM_A5_SCREENSHOT_DIR;
  if (base === '/' && screenDir && info.project.name === 'mobile') {
    await mkdir(screenDir, { recursive: true });
    await page.evaluate(async () => {
      await document.fonts.ready;
      (document.activeElement as HTMLElement | null)?.blur();
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
    await page.screenshot({ path: join(screenDir, 'mobile-a5-ar-receipt-390.png'), fullPage: true, animations: 'disabled' });
  }
  await auditPage(page, 'idle');
  await noOverflow(page);
  await page.goto(invoice, { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { level: 1 })).toContainText('فاتورة ضريبية وعرض سعر');
  await expect(page.getByText(/لا يدعم إصدار الفواتير الإلكترونية/)).toContainText('ZATCA');
  await expect(page.getByTestId('launch-mena-quotation')).toHaveAttribute('href', workbench + hash('quotation'));
  expect(scripts).toEqual([]);
  expect(traffic.workers).toEqual([]);
  await noOverflow(page);

  const launch = page.getByTestId('launch-mena-tax-invoice');
  await page.keyboard.press('Tab');
  await expect(launch).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(workbench + hash('tax-invoice'));
  await readySample(page, 'tax-invoice');
  const expectedFields = ['Subtotal', 'VatAmount', 'Amount', 'Tafqeet'];
  const before = await exportedFields(page, 'INV-001.pdf', expectedFields);
  expect(before.Subtotal).toBe('241.24');
  expect(before.VatAmount).toBe('36.19');
  expect(before.Amount).toBe('277.43');

  await page.locator('button[aria-controls="edit-cells"]').click();
  const subtotal = page.getByTestId('roster-cell').and(page.locator('[data-roster-column="Subtotal"]'));
  await subtotal.fill('-1');
  await expect(page.getByTestId('flagged-count')).toHaveText('1');
  await expect(page.getByTestId('selected-diagnostics')).toContainText('أدخل مبلغًا عشريًا غير سالب');
  await subtotal.fill('100.00');
  await expect(page.getByTestId('ready-count')).toHaveText('2');
  const after = await exportedFields(page, 'INV-001.pdf', expectedFields);
  expect(after.Subtotal).toBe('100.00');
  expect(after.VatAmount).toBe('15.00');
  expect(after.Amount).toBe('115.00');
  expect(after.Tafqeet).toContain('خمسة عشر ريالًا سعوديًا');
  expect(after.Tafqeet).not.toBe(before.Tafqeet);
});

test('A5 the on-demand workbench gallery fills quotation and HR samples and preserves leading zeros', async ({ page, traffic }, info) => {
  const screenDir = process.env.ARABIFORM_A5_SCREENSHOT_DIR;
  if (base === '/' && screenDir && info.project.name === 'desktop') {
    await page.goto(base + 'arabic-pdf-form-filler', { waitUntil: 'networkidle' });
    await page.getByText('MENA starter templates', { exact: true }).click();
    await expect(page.getByTestId('mena-starter-gallery')).toBeVisible();
    await auditPage(page, 'idle');
    await mkdir(screenDir, { recursive: true });
    await page.evaluate(async () => {
      await document.fonts.ready;
      (document.activeElement as HTMLElement | null)?.blur();
      document.getElementById('sample-workflows-heading')?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    await page.screenshot({ path: join(screenDir, 'desktop-a5-starter-gallery.png'), animations: 'disabled' });
  }
  const scripts = scriptRequests(page);
  await page.goto(workbench, { waitUntil: 'networkidle' });
  expect(scripts).toEqual(['index.js']);
  expect(traffic.workers).toEqual([]);
  const summary = page.getByText('نماذج جاهزة للشرق الأوسط وشمال أفريقيا', { exact: true });
  await summary.click();
  const gallery = page.getByTestId('mena-starter-gallery');
  await expect(gallery.getByRole('button')).toHaveCount(10);
  for (const button of await gallery.getByRole('button').all()) await expect(button).toContainText('عينة اصطناعية');
  expect(scripts).not.toContainEqual(expect.stringMatching(/pdf|harfbuzz|shaping|fonts|qr|engine/));
  expect(traffic.workers).toEqual([]);
  await gallery.getByTestId('mena-starter-quotation').click();
  await readySample(page, 'quotation');
  const quote = await exportedFields(page, 'QT-001.pdf', ['Amount', 'Tafqeet']);
  expect(quote.Amount).toBe('1500.125');
  expect(quote.Tafqeet).toContain('بيسةً');

  const certificate = gallery.getByTestId('mena-starter-hr-certificate');
  await certificate.click();
  await readySample(page, 'hr-certificate');
  await expect(certificate).toHaveAttribute('aria-current', 'true');
  expect(await exportedFields(page, '00123.pdf', ['EmployeeID', 'Iqama Number'])).toEqual({
    EmployeeID: '00123',
    'Iqama Number': '0001234567',
  });
});
