import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { buildCliRecipe } from '../../src/core/cli/recipe-builder';
import { convertTafqeet } from '../../src/core/tafqeet/engine';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { expect, noOverflow, test } from './browser';

const base = normalizeBasePath(process.env.VITE_BASE);
const route = (path: string) => base + path + (base === '/' ? '' : '/');
const workbench = route('ar/pdf-mail-merge');
const nitaqat = route('ar/saudi-nitaqat-calculator');
const procurement = route('ar/arabic-purchase-order-payslip-pdf');
const launch = (id: string) => workbench + '#mena-starter=' + id;

function scriptsRequested(page: Page) {
  const scripts: string[] = [];
  page.on('request', request => {
    const name = new URL(request.url()).pathname.split('/').at(-1)!;
    if (request.resourceType() === 'script' && name.endsWith('.js')) scripts.push(name.replace(/-[\w-]{8}(?=\.js$)/, ''));
  });
  return scripts;
}

async function waitReady(page: Page, sample: string, csv: string, rowCount: number) {
  await expect(page.getByText(sample + '.pdf', { exact: true }).first()).toBeVisible();
  await expect(page.getByText(csv, { exact: true }).first()).toBeVisible();
  await expect(page.getByTestId('ready-count')).toHaveText(String(rowCount));
  await expect(page.locator('canvas[data-rendered="true"]')).toBeVisible();
}

async function pdfExports(page: Page, expectedFiles: string[]) {
  const [download] = await Promise.all([
    page.waitForEvent('download'), page.getByTestId('download-zip').click(),
  ]);
  expect(await download.failure()).toBeNull();
  const files = unzipSync(await readFile((await download.path())!));
  expect(Object.keys(files).filter(name => name.endsWith('.pdf')).sort()).toEqual([...expectedFiles].sort());
  return Promise.all(expectedFiles.map(async name => (await PDFDocument.load(files[name]!)).getForm()));
}

test('A11 both Arabic routes are two clicks from home, mount-local, and cold without the engines', async ({ page, request, traffic }) => {
  await page.goto(base);
  await page.locator('a.locale').click();
  await expect(page).toHaveURL(workbench);
  const sitemap = await (await request.get(base + 'sitemap.xml')).text();
  expect([...sitemap.matchAll(/<loc>/g)]).toHaveLength(18);
  const scripts = scriptsRequested(page);
  for (const [path, idle] of [[nitaqat, ['calculator.js']], [procurement, []]] as const) {
    const previous = scripts.length;
    const [response] = await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle' }),
      page.locator(`a[href="${path}"]`).click(),
    ]);
    expect(response?.status()).toBe(200);
    expect(response!.headers()['content-security-policy']).toContain("worker-src 'self'");
    expect(response!.headers()['content-security-policy']).toContain("connect-src 'none'");
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(new URL(canonical!).pathname).toBe(path);
    expect(sitemap).toContain('<loc>' + canonical + '</loc>');
    const structured = path === nitaqat
      ? (await page.locator('script[type="application/ld+json"]').allTextContents()).map(schema => JSON.parse(schema))
      : await page.locator('[itemscope][itemtype]:not([itemprop])').evaluateAll(items => items.map(item => ({
        '@type': item.getAttribute('itemtype')?.split('/').at(-1),
        mainEntity: Array.from(item.querySelectorAll('[itemprop="mainEntity"]'), entity => ({
          '@type': entity.getAttribute('itemtype')?.split('/').at(-1),
          name: entity.querySelector('[itemprop="name"]')?.textContent,
          acceptedAnswer: {
            '@type': entity.querySelector('[itemprop="acceptedAnswer"]')?.getAttribute('itemtype')?.split('/').at(-1),
            text: entity.querySelector('[itemprop="acceptedAnswer"] [itemprop="text"]')?.textContent,
          },
        })),
      })));
    if (path === procurement) {
      await expect(page.locator('script, [itemprop~="aggregateRating"], [itemprop~="ratingValue"], [itemprop~="reviewRating"]')).toHaveCount(0);
    }
    expect(structured.map(schema => schema['@type']).sort()).toEqual(['FAQPage', 'SoftwareApplication']);
    const faq = await page.locator('.a11-faq-list > div').evaluateAll(rows => rows.map(row => ({
      '@type': 'Question',
      name: row.querySelector('dt')!.textContent,
      acceptedAnswer: { '@type': 'Answer', text: row.querySelector('dd')!.textContent },
    })));
    expect(structured.find(schema => schema['@type'] === 'FAQPage').mainEntity).toEqual(faq);
    expect(JSON.stringify(structured)).not.toMatch(/aggregateRating|ratingValue|reviewRating/);
    await expect(page.locator('style, [style], form[name]')).toHaveCount(0);
    const description = (await page.locator('meta[name="description"]').getAttribute('content'))!;
    expect(description.length).toBeLessThanOrEqual(155);
    const keywords = path === nitaqat
      ? ['حاسبة نطاقات', 'حساب نسبة التوطين في السعودية', 'تقدير مستقل', 'قوى', 'وزارة الموارد البشرية']
      : ['نموذج أمر شراء PDF عربي', 'نموذج كشف راتب PDF عربي إنجليزي'];
    for (const keyword of keywords) expect(description).toContain(keyword);
    const stylesheet = page.locator('link[rel~="stylesheet"]');
    expect(await stylesheet.count()).toBeGreaterThan(0);
    for (const link of await stylesheet.all()) {
      expect(await link.getAttribute('href')).toMatch(new RegExp('^' + base + 'assets/[\\w.-]+\\.css$'));
    }
    expect(scripts.slice(previous)).toEqual(idle);
    expect(traffic.workers).toEqual([]);
    await noOverflow(page);
    await page.goto(workbench, { waitUntil: 'networkidle' });
  }
});

test('A13 Nitaqat planning specimen matches the calculator in both scenarios', async ({ page }) => {
  await page.goto(nitaqat);
  const example = page.locator('section[aria-labelledby="nitaqat-example"]');
  await expect(example.locator('bdi[dir="ltr"]').filter({ hasText: '5 ÷ 20 = 25.00%' })).toBeVisible();
  await expect(example.locator('bdi[dir="ltr"]').filter({ hasText: '7 ÷ 22 ≈ 31.82%' })).toBeVisible();
  await expect(example.locator('.bidi-check-card')).toHaveCount(4);

  const saudi = page.locator('#nitaqat-saudi-count');
  const submit = page.getByRole('button', { name: 'احسب نسبة التوطين' });
  const result = page.locator('#nitaqat-result');
  const percentage = page.locator('#nitaqat-percentage');
  await saudi.fill('5');
  await page.locator('#nitaqat-non-saudi-count').fill('15');
  await submit.click();
  await expect(percentage).toHaveText('25.00%');
  await expect(result).toHaveAttribute('data-band', 'below-target');

  await saudi.fill('6');
  await page.locator('#nitaqat-weighted-saudi-count').fill('2');
  await page.locator('#nitaqat-saudi-weight').fill('50');
  await submit.click();
  await expect(percentage).toHaveText('31.82%');
  await expect(result).toHaveAttribute('data-band', 'meets-target');
  const gauge = result.locator('.a11-gauge');
  await expect(gauge).toHaveAttribute('aria-hidden', 'true');
  expect(await gauge.evaluate(element => {
    const style = getComputedStyle(element);
    return [style.getPropertyValue('--ratio'), style.getPropertyValue('--target')];
  })).toEqual(['31.82', '30']);
  await noOverflow(page);
});

test('A11 Nitaqat fails closed at zero and transfers a weighted exact result to a genuine summary PDF once', async ({ page, traffic }) => {
  const scripts = scriptsRequested(page);
  await page.goto(nitaqat, { waitUntil: 'networkidle' });
  const submit = page.getByRole('button', { name: 'احسب نسبة التوطين' });
  const handoff = page.locator('#nitaqat-handoff');
  const backup = page.locator('[data-starter-csv]');
  const saudi = page.locator('#nitaqat-saudi-count');
  expect(scripts).toEqual(['calculator.js']);
  await expect(backup).toBeHidden();
  await saudi.fill('-1');
  await submit.click();
  await expect(saudi).toHaveAttribute('aria-invalid', 'true');
  expect(scripts).toEqual(['calculator.js']);
  await saudi.fill('0');
  await submit.click();
  await expect(page.locator('#nitaqat-status')).toContainText('مجموع الأوزان صفرًا');
  await expect(handoff).toBeHidden();
  await expect(backup).toBeHidden();
  await expect(page.locator('#nitaqat-result')).toBeHidden();
  expect(scripts).toContain('saudi-nitaqat-engine.js');
  expect(scripts).not.toContainEqual(expect.stringMatching(/^(?:pdf|harfbuzz|qr|shaping|fonts)/i));
  expect(traffic.workers).toEqual([]);

  await saudi.fill('١٠');
  await page.locator('#nitaqat-non-saudi-count').fill('20');
  await page.locator('#nitaqat-weighted-saudi-count').fill('4');
  await page.locator('#nitaqat-saudi-weight').fill('٥٠٫٠');
  await page.locator('#nitaqat-weighted-non-saudi-count').fill('4');
  await page.locator('#nitaqat-non-saudi-weight').fill('25');
  await page.locator('#nitaqat-target').fill('40');
  await submit.click();
  await expect(page.locator('#nitaqat-percentage')).toHaveText('36.36%');
  await expect(page.locator('#nitaqat-band')).toHaveText('أقل من هدف التخطيط');
  await page.locator('#nitaqat-target').fill('30');
  await expect(handoff).toBeHidden();
  await expect(backup).toBeHidden();
  await submit.click();
  await expect(page.locator('#nitaqat-band')).toHaveText('يحقق هدف التخطيط');

  const hash = '#mena-starter=saudi-nitaqat-summary';
  await expect(backup).toBeVisible();
  const [copy] = await Promise.all([page.waitForEvent('download'), backup.click()]);
  expect(copy.suggestedFilename()).toBe('saudi-nitaqat-summary.csv');
  expect(await readFile((await copy.path())!, 'utf8')).toContain('36.36%');
  await expect(page).toHaveURL(nitaqat);
  expect(await page.evaluate(key => sessionStorage.getItem(key), hash)).toBeNull();
  await handoff.click();
  await expect(page).toHaveURL(launch('saudi-nitaqat-summary'));
  await waitReady(page, 'saudi-nitaqat-summary', 'saudi-nitaqat-summary.csv', 1);
  expect(await page.evaluate(key => sessionStorage.getItem(key), hash)).toBeNull();
  const [form] = await pdfExports(page, ['saudi-nitaqat-summary.pdf']);
  for (const [field, value] of Object.entries({
    SaudiCount: '10', NonSaudiCount: '20', WeightedSaudiCount: '4', WeightedNonSaudiCount: '4',
    SaudiWeight: '50.00%', NonSaudiWeight: '25.00%', SaudiWeightedWorkers: '12.0000', NonSaudiWeightedWorkers: '21.0000',
    SaudizationPercentage: '36.36%', PlanningTarget: '30.00%',
  })) expect(form!.getTextField(field).getText()).toBe(value);
  expect(form!.getTextField('PlanningBand').getText()).toContain('Meets planning target');
  await page.reload();
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('النتيجة غير متاحة');
  await expect(alert.getByRole('link', { name: 'ارجع إلى الحاسبة' })).toHaveAttribute('href', nitaqat);
  await expect(page.getByText('saudi-nitaqat-summary.csv', { exact: true })).toHaveCount(0);
});

test('A11 opens both localized synthetic starters and exports exact AcroForm values', async ({ page }) => {
  await page.goto(procurement);
  const orderSpecimen = await page.locator('[aria-labelledby="purchase-order-heading"] .a11-spec bdi[dir="ltr"]').allTextContents();
  const payslip = page.locator('[aria-labelledby="salary-payslip-heading"] .a11-spec');
  const payslipSpecimen = await payslip.locator('bdi[dir="ltr"]').allTextContents();
  await expect(payslip.locator('bdi[dir="rtl"]')).toHaveText('١ رمضان ١٤٤٥ هـ');
  expect(payslipSpecimen).toEqual(expect.arrayContaining(['{{Tafqeet}}', '{{HijriDate}}', '±1']));
  await page.locator(`a[href="${launch('purchase-order')}"]`).click();
  await waitReady(page, 'purchase-order', 'purchase-order-synthetic-sample.csv', 2);
  const orders = await pdfExports(page, ['PO-00123.pdf', 'PO-00007.pdf']);
  for (const [index, [id, amount, currency, item, quantity]] of [
    ['PO-00123', '1250.50', 'SAR', 'أَقْلَامٌ', '12'],
    ['PO-00007', '23.015', 'KWD', 'Pens', '4'],
  ].entries()) {
    const form = orders[index]!;
    expect(orderSpecimen).toEqual(expect.arrayContaining([id, `${amount} ${currency}`, '{{Tafqeet}}']));
    expect(form.getTextField('OrderNo').getText()).toBe(id);
    expect(form.getTextField('Amount').getText()).toBe(amount);
    expect(form.getTextField('Currency').getText()).toBe(currency);
    expect(form.getTextField('Item1').getText()).toBe(item);
    expect(form.getTextField('Quantity1').getText()).toBe(quantity);
    expect(form.getTextField('{{Tafqeet}}').getText()).toBe(convertTafqeet(amount!, currency!).text);
  }

  await page.goto(procurement);
  await page.locator(`a[href="${launch('salary-payslip')}"]`).click();
  await waitReady(page, 'salary-payslip', 'salary-payslip-synthetic-sample.csv', 2);
  const payslips = await pdfExports(page, ['PS-00123.pdf', 'PS-00007.pdf']);
  for (const [index, [id, employee, amount, currency, date, hijri]] of [
    ['PS-00123', '00123', '7400.00', 'SAR', '2024-03-11', '١ رمضان ١٤٤٥ هـ'],
    ['PS-00007', '00007', '900.000', 'OMR', '2024-04-10', '١ شوال ١٤٤٥ هـ'],
  ].entries()) {
    const form = payslips[index]!;
    if (index === 0) {
      expect(payslipSpecimen).toEqual(expect.arrayContaining([id, employee, `${amount} ${currency}`, date]));
      for (const [field, value] of Object.entries({ Basic: '6000.00', Housing: '1500.00', Transport: '500.00', GOSI: '585.25', Deductions: '14.75' })) {
        expect(form.getTextField(field).getText()).toBe(value);
        expect(payslipSpecimen).toContain(value);
      }
    }
    expect(form.getTextField('PaySlipNo').getText()).toBe(id);
    expect(form.getTextField('EmployeeID').getText()).toBe(employee);
    expect(form.getTextField('Amount').getText()).toBe(amount);
    expect(form.getTextField('Currency').getText()).toBe(currency);
    expect(form.getTextField('GregorianDate').getText()).toBe(date);
    expect(form.getTextField('{{HijriDate}}').getText()).toBe(hijri);
    expect(form.getTextField('{{Tafqeet}}').getText()).toBe(convertTafqeet(amount!, currency!).text);
  }
});

test('A11 loads the recipe on demand and copies and downloads the command for active settings', async ({ page, context, baseURL }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL });
  const scripts = scriptsRequested(page);
  await page.goto(launch('salary-payslip'));
  const rosterPath = 'salary-payslip-synthetic-sample.csv';
  await waitReady(page, 'salary-payslip', rosterPath, 2);
  const helper = page.getByTestId('cli-command-helper');
  await helper.locator('summary').first().click();
  await expect(helper.getByTestId('cli-command-code')).toBeVisible();
  expect(scripts).toContain('LocalCliCommand.js');
  expect(scripts).not.toContain('CliRecipeSlot.js');
  const recipe = helper.getByTestId('starter-cli-recipe');
  await recipe.locator('button[aria-controls="starter-cli-recipe-fields"]').click();
  await expect(recipe.getByTestId('starter-recipe-roster')).toHaveValue(rosterPath);
  expect(scripts).toContain('CliRecipeSlot.js');
  await expect(recipe).toContainText('{{Tafqeet}}, {{HijriDate}}');
  await expect(recipe).toContainText('من كل صف');

  const outDir = recipe.getByTestId('starter-recipe-output-dir');
  const build = recipe.getByTestId('starter-recipe-build');
  const commandField = recipe.getByTestId('starter-recipe-command');
  await outDir.fill('output; disallowed');
  await build.click();
  await expect(recipe.getByRole('status')).toContainText('أزل الأحرف غير المدعومة');
  await expect(commandField).toHaveCount(0);
  const output = 'Payroll output';
  const filenamePattern = 'Payroll-{{PaySlipNo}}.pdf';
  await outDir.fill(output);
  await page.locator('.pattern-input').fill(filenamePattern);
  await build.click();
  const expected = buildCliRecipe({ templateId: 'salary-payslip', rosterPath, outDir: output, filenamePattern });
  await expect(commandField).toHaveValue(expected.posix);
  await recipe.getByTestId('starter-recipe-copy').click();
  await expect(recipe.getByRole('status')).toContainText('تم نسخ');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(expected.posix);
  await recipe.getByTestId('starter-recipe-shell').selectOption('powershell');
  await expect(commandField).toHaveValue(expected.powershell);
  const [download] = await Promise.all([page.waitForEvent('download'), recipe.getByTestId('starter-recipe-download').click()]);
  expect(download.suggestedFilename()).toBe('salary-payslip-powershell-command.txt');
  expect(await readFile((await download.path())!, 'utf8')).toBe(expected.powershell);
  await page.locator('.pattern-input').fill('{{EmployeeID}}.pdf');
  await expect(commandField).toHaveCount(0);

  const replacement = 'Monthly payroll.csv';
  await page.getByTestId('roster-upload').setInputFiles({
    name: replacement, mimeType: 'text/csv',
    buffer: Buffer.from('PaySlipNo,EmployeeID,EmployeeName,GregorianDate,Basic,Housing,Transport,GOSI,Deductions,Currency\nPS-00042,00042,Sample Worker,2024-03-11,7000,0,0,0,0,SAR\n'),
  });
  await expect(page.getByTestId('ready-count')).toHaveText('1');
  await expect(recipe.getByTestId('starter-recipe-roster')).toHaveValue(replacement);
  await expect(recipe).toContainText('SAR');
  await build.click();
  await expect(commandField).toHaveValue(buildCliRecipe({
    templateId: 'salary-payslip', rosterPath: replacement, outDir: 'output',
    filenamePattern: '{{EmployeeID}}.pdf', currency: 'SAR',
  }).posix);
  await noOverflow(page);
});
