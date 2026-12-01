import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { expect, noOverflow, test } from './browser';

const base = normalizeBasePath(process.env.VITE_BASE);
const mailMerge = base + 'ar/pdf-mail-merge' + (base === '/' ? '' : '/');
const customPdf = base + 'ar/arabic-custom-pdf-form-builder/';

test('reaches the script-free Arabic custom PDF guide in two clicks and opens the Arabic workbench', async ({ page, request }) => {
  const scripts: string[] = [];
  page.on('request', loaded => {
    if (loaded.resourceType() === 'script') scripts.push(new URL(loaded.url()).pathname);
  });

  await page.goto(base);
  expect(scripts).toEqual([await page.locator('script[type="module"]').getAttribute('src')]);
  await page.locator('footer').locator(`a[href="${mailMerge}"]`).click();
  await expect(page).toHaveURL(url => url.pathname === mailMerge);

  scripts.length = 0;
  const landingResponse = page.waitForResponse(response => new URL(response.url()).pathname === customPdf);
  await page.getByRole('link', { name: 'إنشاء نموذج PDF قابل للتعبئة بالعربية' }).click();
  const response = await landingResponse;
  expect(response.status()).toBe(200);
  expect(response.headers()['content-security-policy']).toContain("connect-src 'none'");
  expect(response.headers()['content-security-policy']).toContain("worker-src 'self'");
  await page.waitForLoadState('load');
  await expect(page).toHaveURL(url => url.pathname === customPdf);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('إنشاء نموذج PDF قابل للتعبئة بالعربية');
  await expect(page.getByText('لا تستخدم الأداة التعرّف الضوئي على الحروف (OCR).', { exact: false })).toBeVisible();
  await expect(page.getByText('اختر ملف CSV أو Excel بصيغة XLSX.', { exact: false })).toBeVisible();
  await expect(page.locator('script, style, [style], link[rel="preload"], link[rel="modulepreload"]')).toHaveCount(0);
  expect(scripts).toEqual([]);
  await noOverflow(page);

  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
  expect(new URL(canonical!).pathname).toBe(customPdf);
  await expect(page.locator('link[rel="alternate"]')).toHaveCount(1);
  await expect(page.locator('link[rel="alternate"][hreflang="ar"]')).toHaveAttribute('href', canonical!);
  const sitemap = await request.get(base + 'sitemap.xml');
  expect(sitemap.ok()).toBe(true);
  expect(await sitemap.text()).toContain(`<loc>${canonical}</loc>`);

  const launch = page.getByRole('link', { name: 'افتح أداة القوالب بالعربية' });
  await expect(launch).toHaveAttribute('href', base + '?lang=ar');
  const contrast = await launch.evaluate(element => {
    function luminance(rgb: string) {
      const [red, green, blue] = rgb.match(/\d+/g)!.map(channel => {
        const value = Number(channel) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
    }
    const { color, backgroundColor } = getComputedStyle(element);
    const values = [luminance(color), luminance(backgroundColor)];
    return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
  });
  expect(contrast.toFixed(2)).toBe('9.93');
  await launch.click();
  await expect(page).toHaveURL(url => url.pathname === base && url.search === '?lang=ar');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('button', { name: /قالب مخصص/ })).toBeVisible();
});
