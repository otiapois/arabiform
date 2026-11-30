import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { canvasInk, expect, noOverflow, test } from './browser';

const base = normalizeBasePath(process.env.VITE_BASE);
const mounted = (path: string) => base + path + (base === '/' ? '' : '/');
const workbench = mounted('ar/pdf-mail-merge');
const eosb = mounted('ar/saudi-end-of-service-calculator-pdf');
const hijri = mounted('ar/hijri-gregorian-date-converter-pdf');
const hash = (id: string) => '#mena-starter=' + id;

function scriptsRequested(page: Page) {
  const names: string[] = [];
  page.on('request', request => {
    const file = new URL(request.url()).pathname.split('/').at(-1)!;
    if (/\.(?:m?js|wasm)$/i.test(file)) names.push(file.replace(/-[\w-]{8}(?=\.[^.]+$)/, ''));
  });
  return names;
}

async function noCalculatorOverflow(page: Page) {
  const widths = await page.evaluate(() => [window.innerWidth, document.documentElement.scrollWidth, document.body.scrollWidth]);
  expect(Math.max(...widths)).toBeLessThanOrEqual(page.viewportSize()!.width);
}

async function ready(page: Page, template: string, roster: string, rows: number) {
  await expect(page.getByText(template, { exact: true })).toBeVisible();
  await expect(page.getByText(roster, { exact: true })).toBeVisible();
  await expect(page.getByTestId('total-count')).toHaveText(String(rows));
  await expect(page.getByTestId('ready-count')).toHaveText(String(rows));
  await expect(page.getByTestId('flagged-count')).toHaveText('0');
  await canvasInk(page);
  await noOverflow(page);
}

async function exportedFields(page: Page, filename: string, rowCount: number, fields: string[]) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('download-zip').click(),
  ]);
  expect(await download.failure()).toBeNull();
  const files = unzipSync(await readFile((await download.path())!));
  expect(Object.keys(files).filter(name => name.endsWith('.pdf'))).toHaveLength(rowCount);
  expect(files[filename]).toBeDefined();
  const pdf = await PDFDocument.load(files[filename]!);
  const form = pdf.getForm();
  return Object.fromEntries(fields.map(name => [name, form.getTextField(name).getText()]));
}

test('A9 calculators are two clicks from home with RTL canonical HTML and only their standalone idle script', async ({ page, traffic, request }) => {
  await page.goto(base);
  await page.locator('a.locale').click();
  await expect(page).toHaveURL(workbench);
  const sitemap = await (await request.get(base + 'sitemap.xml')).text();
  for (const route of [eosb, hijri]) {
    await expect(page.locator(`a[href="${route}"]`)).toBeVisible();
    const scripts = scriptsRequested(page);
    const [response] = await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle' }),
      page.locator(`a[href="${route}"]`).click(),
    ]);
    expect(response?.status()).toBe(200);
    expect(response!.headers()['content-security-policy']).toContain("connect-src 'none'");
    expect(response!.headers()['content-security-policy']).toContain("form-action 'none'");
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(new URL(canonical!).pathname).toBe(route);
    expect(sitemap).toContain('<loc>' + canonical + '</loc>');
    const schemas = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(schemas.map(value => JSON.parse(value)['@type']).sort()).toEqual(['FAQPage', 'SoftwareApplication']);
    expect(schemas.join('')).not.toMatch(/aggregateRating|ratingValue|reviewRating/);
    await expect(page.locator('form[name], style')).toHaveCount(0);
    for (const style of await page.locator('link[rel="stylesheet"]').all()) {
      expect(await style.getAttribute('href')).toMatch(new RegExp('^' + base + 'assets/[\\w.-]+\\.css$'));
    }
    expect(scripts).toEqual(['calculator.js']);
    expect(traffic.workers).toEqual([]);
    await noCalculatorOverflow(page);
    await page.goto(workbench);
  }
});

test('A9 Saudi estimator validates inputs, discloses the five-year split, and fills the exact voucher', async ({ page, traffic }) => {
  const scripts = scriptsRequested(page);
  await page.goto(eosb, { waitUntil: 'networkidle' });
  const wage = page.locator('#eosb-wage');
  const calculate = page.getByRole('button', { name: 'احسب المكافأة التقديرية' });
  await wage.fill('-1');
  await page.locator('#eosb-start').fill('2021-01-01');
  await page.locator('#eosb-end').fill('2026-01-01');
  await page.locator('#eosb-reason').selectOption('resignation');
  expect(scripts).toEqual(['calculator.js']);
  await calculate.click();
  await expect(wage).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#eosb-status')).toContainText('غير سالب');
  await expect(page.locator('#eosb-handoff')).toBeHidden();
  await wage.fill('٦١٢٣٫٤٥');
  await calculate.click();
  await expect(page.locator('#eosb-amount')).toHaveText('10205.75 SAR');
  await expect(page.locator('#eosb-disclaimer [lang="en"]')).toContainText('HRSD / Qiwa');
  await expect(page.locator('#eosb-boundary [lang="en"]')).toContainText('uses 2/3');
  await expect(page.locator('#eosb-boundary [lang="en"]')).toContainText('specifies 1/3');
  const words = await page.locator('#eosb-tafqeet').textContent();
  expect(words).toMatch(/[\u0600-\u06ff]/);
  expect(scripts).toContain('saudi-eosb-engine.js');
  expect(scripts).not.toContainEqual(expect.stringMatching(/pdf|harfbuzz|qr|shaping|fonts/i));
  expect(traffic.workers).toEqual([]);
  await noCalculatorOverflow(page);

  const fragment = hash('eosb-settlement-estimate');
  await page.locator('#eosb-handoff').click();
  await expect(page).toHaveURL(workbench + fragment);
  await ready(page, 'eosb-settlement.pdf', 'eosb-settlement-prefilled.csv', 1);
  expect(await page.evaluate(key => sessionStorage.getItem(key), fragment)).toBeNull();
  const fields = await exportedFields(page, 'eosb-settlement.pdf', 1,
    ['EmployeeName', 'EmployeeID', 'StartDate', 'EndDate', 'MonthlyWage', 'Amount', 'Currency', 'Tafqeet', 'BoundaryNotice']);
  expect(fields).toMatchObject({
    StartDate: '2021-01-01', EndDate: '2026-01-01', MonthlyWage: '6123.45', Amount: '10205.75', Currency: 'SAR', Tafqeet: words,
  });
  expect(fields.EmployeeName ?? '').toBe('');
  expect(fields.EmployeeID ?? '').toBe('');
  expect(fields.BoundaryNotice).toContain('specifies 1/3');
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('النتيجة غير متاحة');
  await expect(page.getByText('eosb-settlement-prefilled.csv', { exact: true })).toHaveCount(0);
});

test('A9 Hijri converter runs both directions and fills the converted date into a real delivery note', async ({ page, traffic }) => {
  const scripts = scriptsRequested(page);
  await page.goto(hijri, { waitUntil: 'networkidle' });
  const input = page.locator('#hijri-date');
  const convert = page.getByRole('button', { name: 'حوّل التاريخ' });
  await input.fill('2024-02-30');
  expect(scripts).toEqual(['calculator.js']);
  await convert.click();
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#hijri-status')).toContainText('YYYY-MM-DD');
  await expect(page.locator('#hijri-handoff')).toBeHidden();
  await input.fill('2024-03-12');
  await convert.click();
  await expect(page.locator('#hijri-numeric')).toHaveText('1445-09-02');
  await expect(page.locator('#hijri-arabic')).toHaveText('٢ رمضان ١٤٤٥ هـ');
  await expect(page.locator('#hijri-weekday-ar')).toHaveText('الثلاثاء');
  await expect(page.locator('#hijri-weekday-en')).toHaveText('Tuesday');
  await expect(page.locator('#hijri-note')).toContainText('±١');
  await page.locator('#hijri-direction').selectOption('hijri');
  await expect(page.locator('#hijri-handoff')).toBeHidden();
  await input.fill('1445-09-02');
  await convert.click();
  await expect(page.locator('#gregorian-result')).toHaveText('2024-03-12');
  expect(scripts).toContain('hijri-date-engine.js');
  expect(scripts).not.toContain('saudi-eosb-engine.js');
  expect(scripts).not.toContainEqual(expect.stringMatching(/pdf|harfbuzz|qr|shaping|fonts/i));
  expect(traffic.workers).toEqual([]);
  await noCalculatorOverflow(page);

  const fragment = hash('delivery-note-date');
  await page.locator('#hijri-handoff').click();
  await expect(page).toHaveURL(workbench + fragment);
  await ready(page, 'delivery-note.pdf', 'delivery-note-prefilled.csv', 1);
  expect(await page.evaluate(key => sessionStorage.getItem(key), fragment)).toBeNull();
  const fields = await exportedFields(page, 'delivery-note.pdf', 1, ['GregorianDate', '{{HijriDate}}', 'DeliveryNo', 'ItemCode']);
  expect(fields).toMatchObject({ GregorianDate: '2024-03-12', '{{HijriDate}}': '٢ رمضان ١٤٤٥ هـ' });
  expect(fields.DeliveryNo ?? '').toBe('');
  expect(fields.ItemCode ?? '').toBe('');
});

test('A9 the gallery opens both synthetic starters with ready PDF rows and recomputes edited Gregorian dates', async ({ page }) => {
  await page.goto(workbench, { waitUntil: 'networkidle' });
  await page.getByText('نماذج جاهزة للشرق الأوسط وشمال أفريقيا', { exact: true }).click();
  const gallery = page.getByTestId('mena-starter-gallery');
  await expect(gallery.getByRole('button')).toHaveCount(10);
  const settlement = gallery.getByTestId('mena-starter-eosb-settlement');
  await expect(settlement).toContainText('عينة اصطناعية');
  await settlement.click();
  await ready(page, 'eosb-settlement.pdf', 'eosb-settlement-synthetic-sample.csv', 2);
  const voucher = await exportedFields(page, '00123.pdf', 2, ['EmployeeID', 'Amount', 'Tafqeet']);
  expect(voucher).toMatchObject({ EmployeeID: '00123', Amount: '8333.33' });
  expect(voucher.Tafqeet).toMatch(/[\u0600-\u06ff]/);

  const delivery = gallery.getByTestId('mena-starter-delivery-note');
  await expect(delivery).toContainText('عينة اصطناعية');
  await delivery.click();
  await ready(page, 'delivery-note.pdf', 'delivery-note-synthetic-sample.csv', 2);
  const names = ['DeliveryNo', 'ItemCode', 'GregorianDate', '{{HijriDate}}'];
  expect(await exportedFields(page, '00123.pdf', 2, names)).toEqual({
    DeliveryNo: '00123', ItemCode: '00007', GregorianDate: '2024-03-11', '{{HijriDate}}': '١ رمضان ١٤٤٥ هـ',
  });

  await page.locator('button[aria-controls="edit-cells"]').click();
  const date = page.getByTestId('roster-cell').and(page.locator('[data-roster-column="GregorianDate"]'));
  await date.fill('2024-02-30');
  await expect(page.getByTestId('flagged-count')).toHaveText('1');
  await expect(page.getByTestId('selected-diagnostics')).toContainText('YYYY-MM-DD');
  await date.fill('2024-03-12');
  await expect(page.getByTestId('ready-count')).toHaveText('2');
  expect(await exportedFields(page, '00123.pdf', 2, names)).toMatchObject({
    GregorianDate: '2024-03-12', '{{HijriDate}}': '٢ رمضان ١٤٤٥ هـ',
  });
});

test('A9 denied transfer storage leaves the calculation available as a local one-row CSV', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Disabled', 'SecurityError'); };
  });
  await page.goto(hijri, { waitUntil: 'networkidle' });
  await page.locator('#hijri-date').fill('2024-03-12');
  await page.getByRole('button', { name: 'حوّل التاريخ' }).click();
  await page.locator('#hijri-handoff').click();
  await expect(page).toHaveURL(hijri);
  await expect(page.locator('#hijri-status')).toContainText('تعذّر فتح القالب');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'نزّل صف التاريخ بصيغة CSV' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('delivery-note-prefilled.csv');
  expect(await readFile((await download.path())!, 'utf8')).toBe('GregorianDate\n2024-03-12\n');
});
