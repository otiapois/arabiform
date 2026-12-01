import type { Page, TestInfo } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { lookupCsv, lookupWorkbook } from '../core/m30-lookup-proof';
import { expect, noOverflow, test } from './browser';

const base = normalizeBasePath(process.env.VITE_BASE);
const landing = base + 'ar/saudi-payroll-gosi-payslip-pdf/';
const arabicPayslip = base + '?lang=ar&template=ar-payslip';
const iban = 'SA3199000000000000000123';
const nationalId = '1000000000';
const storageKey = 'arabiform.custom-templates.v1';
const field = (page: Page, name: string) => page.locator('#p2-field-' + name);

async function download(page: Page, button: string, extension: RegExp) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId(button).click()]);
  expect(file.suggestedFilename()).toMatch(extension);
  expect(await file.failure()).toBeNull();
  return readFile((await file.path())!);
}

async function capture(page: Page, info: TestInfo, project: string, filename: string) {
  const directory = process.env.ARABIFORM_P3_AF_SCREENSHOT_DIR;
  if (!directory || info.project.name !== project) return;
  await mkdir(directory, { recursive: true });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.screenshot({ path: resolve(directory, filename), animations: 'disabled' });
}

async function assertPayslip(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes);
  expect(doc.getPageCount()).toBe(1);
  const form = doc.getForm();
  expect(form.getTextField('EmployeeID').getText()).toBe('00123');
  expect(form.getTextField('GOSI').getText()).toBe('731.25');
  expect(form.getTextField('GosiEmployer').getText()).toBe('881.25');
  expect(form.getTextField('GosiWage').getText()).toBe('7500.00');
  expect(form.getTextField('Amount').getText()).toBe('7254.00');
  const names = form.getFields().map(item => item.getName());
  expect(names).not.toContain('IBAN');
  expect(names).not.toContain('NationalID');
}

test('P3-AF Arabic script-free payroll guide opens the payslip and holds a mismatched bank or net-pay value', async ({ page }, info) => {
  const scripts: string[] = [];
  page.on('request', request => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });
  await page.goto(landing, { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('script, style, link[rel="modulepreload"]')).toHaveCount(0);
  expect(scripts).toEqual([]);
  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
  expect(new URL(canonical!).pathname).toBe(base === '/' ? landing.slice(0, -1) : landing);
  await expect(page.locator('link[hreflang="ar"]')).toHaveAttribute('href', canonical!);
  await noOverflow(page);
  await capture(page, info, 'mobile', 'mobile-p3-payroll-landing-ar.png');

  await page.locator('a[href="' + arabicPayslip + '"]').first().click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByTestId('p2-tpl-salary-payslip')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('p3-payroll-checks')).toBeVisible();
  await page.getByTestId('p2-layer2-toggle').click();
  await field(page, 'baseSalary').fill('6000.00');
  await field(page, 'housing').fill('1500.00');
  await field(page, 'transport').fill('500.00');
  await field(page, 'deductions').fill('14.75');
  await field(page, 'employeeId').fill('00123');
  await field(page, 'payrollNationality').selectOption('saudi');
  await expect(field(page, 'gosi')).toHaveValue('731.25');
  await field(page, 'payrollNationalId').fill(nationalId);
  await field(page, 'payrollIban').fill(iban.slice(0, -1) + '4');
  await field(page, 'payrollNetPay').fill('7254.00');
  const errors = page.getByTestId('p2-download-error');
  let downloads = 0;
  page.on('download', () => { downloads += 1; });
  await page.getByTestId('p2-download-pdf').click();
  await expect(errors).toContainText(/آيبان|IBAN/u);
  expect(downloads).toBe(0);
  await field(page, 'payrollIban').fill(iban);
  await field(page, 'payrollNetPay').fill('7254.01');
  await page.getByTestId('p2-download-pdf').click();
  await expect(errors).toContainText(/صافي/u);
  expect(downloads).toBe(0);

  await field(page, 'payrollNetPay').fill('7254.00');
  await page.getByTestId('p2-stamp-mode-hidden').click();
  await assertPayslip(await download(page, 'p2-download-pdf', /\.pdf$/u));
  expect(downloads).toBe(1);
  await expect(errors).toHaveCount(0);
  await noOverflow(page);
  await page.getByTestId('p3-payroll-checks').scrollIntoViewIfNeeded();
  await capture(page, info, 'desktop', 'desktop-p3-payroll-ar.png');
});

test('P3-AF payroll batch exports only valid CSV and Excel rows with exact employee identifiers', async ({ page }, info) => {
  await page.goto(base + '?lang=en&template=ar-payslip&tab=batch');
  await expect(page.getByTestId('p2-tab-batch')).toHaveAttribute('aria-selected', 'true');
  const input = [
    ['EmployeeName', 'Basic', 'Housing', 'Transport', 'Deductions', 'EmployeeID', 'PaySlipNo', 'GregorianDate', 'Nationality', 'NationalID', 'IBAN', 'NetPay'],
    ['مريم سالم', '6000.00', '1500.00', '500.00', '14.75', '00123', 'PS-00123', '2024-03-11', 'saudi', nationalId, iban, '7254.00'],
    ['نايف سالم', '6000.00', '1500.00', '500.00', '14.75', '00007', 'PS-00007', '2024-03-11', 'saudi', nationalId, iban, '7254.01'],
    ['مها سالم', '6000.00', '1500.00', '500.00', '14.75', '00008', 'PS-00008', '2024-03-11', 'saudi', '', '', ''],
  ];
  const xlsx = info.project.name === 'mobile';
  const bytes = xlsx ? lookupWorkbook('Payroll', input.map((values, index) => ({ number: 1 + index * 4, values }))) : lookupCsv(input);
  await page.getByTestId('roster-upload').setInputFiles({
    name: xlsx ? 'payroll.xlsx' : 'payroll.csv',
    mimeType: xlsx ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv',
    buffer: Buffer.from(bytes),
  });
  const rows = page.getByTestId('p2-batch-result').locator('tbody tr');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText('00123');
  await expect(rows.nth(1)).toHaveClass('is-skipped');
  await expect(rows.nth(1)).toContainText(/net pay/i);
  await expect(rows.nth(2)).toHaveClass('is-skipped');
  if (xlsx) await expect(rows.nth(1).locator('td').first()).toHaveText('9');
  const zip = unzipSync(await download(page, 'p2-batch-download-btn', /\.zip$/u));
  expect(Object.keys(zip)).toHaveLength(1);
  await assertPayslip(Object.values(zip)[0]!);
  await noOverflow(page);
});

test('P3-AF local custom layout survives reload and still fills the original PDF fields before deletion', async ({ page }, info) => {
  await page.goto(base + '?lang=zh', { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  const open = page.getByTestId('p2-open-custom');
  const modal = page.getByTestId('p2-custom-modal');
  const name = '本机样表';
  await open.click();
  await modal.getByTestId('p2-custom-demo-fillable').click();
  await modal.getByTestId('p2-custom-template-name').fill(name);
  await modal.getByTestId('p2-custom-save-btn').click();
  await expect(modal).toBeHidden();
  await expect.poll(() => page.evaluate(key => localStorage.getItem(key), storageKey)).toContain(name);

  await page.reload({ waitUntil: 'networkidle' });
  await open.click();
  const saved = modal.getByTestId('p2-custom-saved-item').filter({ hasText: name });
  await expect(saved).toBeVisible();
  await expect(modal.getByTestId('p2-custom-library')).toBeVisible();
  await noOverflow(page);
  await capture(page, info, 'desktop', 'desktop-p3-custom-template-zh.png');
  await saved.getByTestId('p2-custom-load').click();
  await expect(modal).toBeHidden();
  await expect(page.getByTestId('p2-a4-preview')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByTestId('p2-a4-preview')).toContainText(name);
  await field(page, 'ClientName').fill('Sample Buyer');
  await field(page, 'DocNo').fill('00123');
  const pdf = await PDFDocument.load(await download(page, 'p2-download-pdf', /\.pdf$/u));
  expect(pdf.getForm().getTextField('ClientName').getText()).toBe('Sample Buyer');
  expect(pdf.getForm().getTextField('DocNo').getText()).toBe('00123');

  await open.click();
  await saved.getByTestId('p2-custom-delete').click();
  await expect(saved).toHaveCount(0);
  await expect.poll(() => page.evaluate(key => localStorage.getItem(key) ?? '', storageKey)).not.toContain(name);
  await modal.getByTestId('p2-custom-close').click();
});

test('P3-AF custom template remains usable in-session when its storage quota is denied', async ({ page }) => {
  await page.addInitScript(key => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException('Synthetic quota denial', 'QuotaExceededError');
      setItem.call(this, name, value);
    };
  }, storageKey);
  await page.goto(base, { waitUntil: 'networkidle' });
  const open = page.getByTestId('p2-open-custom');
  const modal = page.getByTestId('p2-custom-modal');
  await open.click();
  await modal.getByTestId('p2-custom-path-b').click();
  await modal.getByTestId('p2-custom-blank-gen').click();
  await expect(modal).toBeHidden();
  await expect(page.getByTestId('p2-status-toast')).toContainText('this tab only');
  await open.click();
  const saved = modal.getByTestId('p2-custom-saved-item');
  await expect(saved).toHaveCount(1);
  await saved.getByTestId('p2-custom-load').click();
  await expect(modal).toBeHidden();
  await expect(page.locator('[data-testid^="p2-tpl-custom:"][aria-pressed="true"]')).toHaveCount(1);
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBeNull();
  await noOverflow(page);
});
