import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { unzipSync } from 'fflate';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { lookupCsv, lookupWorkbook } from '../core/m30-lookup-proof';
import { p25Certificates } from '../core/p25-certificate-proof';
import { expect, noOverflow, test } from './browser';

const base = normalizeBasePath(process.env.VITE_BASE);
const landing = base + 'ar/arabic-appreciation-certificate-pdf/';

function readCertificate(filename: string): { text: string; pages: number; images: number } {
  const result = execFileSync('python', ['-c', [
    'import fitz, json, sys',
    'with fitz.open(sys.argv[1]) as doc:',
    '    print(json.dumps(dict(text=doc[0].get_text(), pages=len(doc), images=len(doc[0].get_images())), ensure_ascii=False))',
  ].join('\n'), filename], { encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' } });
  return JSON.parse(result);
}

for (const id of Object.keys(p25Certificates) as Array<keyof typeof p25Certificates>) {
  test(`P2.5 ${id} preselects the document language and downloads a local unsigned certificate`, async ({ page }, info) => {
    const { language, recipient, issuer, reason, title } = p25Certificates[id];
    const fontScripts: string[] = [];
    page.on('request', request => {
      const path = new URL(request.url()).pathname;
      if (request.resourceType() === 'script' && /\/(?:fonts(?:-cjk)?|shaping)-/.test(path)) fontScripts.push(path);
    });
    await page.goto(base + '?template=' + id);
    const selected = page.getByTestId('p2-tpl-' + id);
    await expect(selected).toHaveAttribute('aria-pressed', 'true');
    const preview = page.getByTestId('p2-a4-preview');
    await expect(preview).toHaveAttribute('lang', language === 'zh' ? 'zh-CN' : language);
    await expect(preview).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr');
    await expect(preview.getByTestId('p2-a4-stamp-slot')).toBeVisible();
    await expect(preview.getByTestId('p2-a4-stamp-img')).toHaveCount(0);
    await expect(page.getByTestId('p2-result-card')).toHaveCount(0);
    expect(fontScripts).toEqual([]);
    for (const [key, value] of Object.entries({ clientOrEmployee: recipient, companyName: issuer, description: reason, date: '2024-03-11' })) {
      await page.locator('#p2-field-' + key).fill(value);
    }
    await page.getByTestId('p2-layer2-toggle').click();
    await page.locator('#p2-field-docNo').fill('00123');
    await page.locator('#p2-field-hours').fill('');
    await page.locator('#p2-field-signerRight').fill('');
    await expect(preview).toContainText('00123');
    if (language === 'ar') await expect(preview).toContainText('١ رمضان ١٤٤٥ هـ');
    await noOverflow(page);

    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('p2-download-pdf').click()]);
    expect(download.suggestedFilename()).toMatch(/\.pdf$/u);
    const filename = info.outputPath('certificate.pdf');
    await download.saveAs(filename);
    const printed = readCertificate(filename);
    expect(printed).toMatchObject({ pages: 1, images: 0 });
    for (const value of [recipient, issuer, reason, title, '00123', '2024-03-11']) expect(printed.text).toContain(value);
    expect(printed.text).not.toMatch(/N\/A|____|\uFFFD/u);
    if (language === 'ar') expect(printed.text).toContain('١ رمضان ١٤٤٥ هـ');
    else expect(printed.text).not.toMatch(/[\u0600-\u06ff]/u);
    expect(fontScripts.filter(path => path.includes('/fonts-cjk-'))).toHaveLength(language === 'zh' ? 1 : 0);

    const screenshots = process.env.ARABIFORM_P25_SCREENSHOT_DIR;
    if (screenshots && (language === 'ar' ? info.project.name === 'mobile' : info.project.name === 'desktop')) {
      await mkdir(screenshots, { recursive: true });
      await preview.scrollIntoViewIfNeeded();
      await page.screenshot({ path: resolve(screenshots, `p25-${info.project.name}-${language}.png`), animations: 'disabled' });
    }
    if (language === 'en') {
      for (const query of ['?template=__proto__', '?template=en-certificate&template=zh-appreciation']) {
        await page.goto(base + query);
        await expect(page.getByTestId('p2-tpl-en-invoice')).toHaveAttribute('aria-pressed', 'true');
      }
    }
  });
}

test('P2.5 Arabic script-free landing opens a built-in certificate for Excel or CSV batch export', async ({ page }, info) => {
  const scripts: string[] = [];
  page.on('request', request => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });
  await page.goto(landing, { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('script, style')).toHaveCount(0);
  expect(scripts).toEqual([]);
  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
  expect(new URL(canonical!).pathname).toBe(base === '/' ? landing.slice(0, -1) : landing);
  await expect(page.locator('link[hreflang="ar"]')).toHaveAttribute('href', canonical!);
  await noOverflow(page);

  await page.locator('a[href*="template=ar-certificate-appreciation"][href*="tab=batch"]').click();
  await expect(page.getByTestId('p2-tab-batch')).toHaveAttribute('aria-selected', 'true');
  const roster = [
    ['Recipient', 'Issuer', 'Reason', 'Date', 'Serial'],
    ['مُحَمَّد سَالِم', 'مركز التدريب', 'إتمام دورة', '2024-03-11', '00123'],
    ['مَرْيَم عَادِل', 'مركز التدريب', 'إتمام دورة', '2024-03-11', '00007'],
    ['مُحَمَّد عَادِل', 'مركز التدريب', 'إتمام دورة', '2026-02-29', '00008'],
  ];
  const workbook = info.project.name === 'mobile';
  const bytes = workbook
    ? lookupWorkbook('شهادات', roster.map((values, index) => ({ number: index === 0 ? 1 : index * 3 + 1, values })))
    : lookupCsv(roster);
  await page.locator('#roster-upload').setInputFiles({
    name: workbook ? 'certificates.xlsx' : 'certificates.csv',
    mimeType: workbook ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv',
    buffer: Buffer.from(bytes),
  });
  const rows = page.getByTestId('p2-batch-result').locator('tbody tr');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText('00123');
  await expect(rows.nth(2)).toHaveClass('is-skipped');
  if (workbook) await expect(rows.nth(2).locator('td').first()).toHaveText('10');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('p2-batch-download-btn').click()]);
  expect(download.suggestedFilename()).toMatch(/\.zip$/u);
  const archive = unzipSync(await readFile((await download.path())!));
  expect(Object.keys(archive)).toHaveLength(2);
  const texts = [];
  for (const [index, member] of Object.values(archive).entries()) {
    const file = info.outputPath(`batch-certificate-${index}.pdf`);
    await writeFile(file, member);
    texts.push(readCertificate(file).text);
  }
  expect(texts.join('\n')).toContain('00123');
  expect(texts.join('\n')).toContain('00007');
  expect(texts.join('\n')).not.toContain('00008');

  await page.getByTestId('p2-batch-sample-btn').click();
  await expect(rows).toHaveCount(2);
  const [sample] = await Promise.all([page.waitForEvent('download'), page.getByTestId('p2-batch-download-btn').click()]);
  expect(Object.keys(unzipSync(await readFile((await sample.path())!)))).toHaveLength(2);
});
