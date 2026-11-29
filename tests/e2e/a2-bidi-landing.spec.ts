import { writeFile } from 'node:fs/promises';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { prepressCopy } from '../../src/web/prepress-copy';
import { expect, noOverflow, test } from './browser';

const base = normalizeBasePath(process.env.VITE_BASE);
const mounted = (path: string) => base + path + (base === '/' ? '' : '/');
const guides = { en: mounted('arabic-pdf-form-filler'), ar: mounted('ar/pdf-mail-merge') };
const landings = { en: mounted('arabic-pdf-bidi-preflight'), ar: mounted('ar/arabic-pdf-bidi-preflight') };
const workbenches = { en: base, ar: guides.ar };

for (const locale of ['en', 'ar'] as const) {
  test(`A2 ${locale} entry-free landing opens its rendered stress demo in one action`, async ({ page, traffic }, info) => {
    const requests: string[] = [];
    page.context().on('request', request => requests.push(new URL(request.url()).pathname));
    const assertMetadata = async (pair: typeof landings) => {
      const canonical = await page.locator('link[rel=canonical]').getAttribute('href');
      const canonicalUrl = new URL(canonical!);
      expect(canonicalUrl.pathname).toBe(pair[locale]);
      const alternates = await page.locator('link[rel=alternate][hreflang]').evaluateAll(links =>
        links.map(link => [link.getAttribute('hreflang'), link.getAttribute('href')]));
      expect(alternates).toEqual([
        ['en', new URL(pair.en, canonicalUrl.origin).href],
        ['ar', new URL(pair.ar, canonicalUrl.origin).href],
        ['x-default', new URL(pair.en, canonicalUrl.origin).href],
      ]);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');
    };

    await page.goto(base);
    await page.locator(`.route-details a[href="${guides[locale]}"]`).click();
    await expect(page).toHaveURL(guides[locale]);
    await assertMetadata(guides);
    await page.waitForLoadState('networkidle');
    const landingStart = requests.length;
    await page.locator(`.route-details a[href="${landings[locale]}"]`).click();
    await expect(page).toHaveURL(landings[locale]);
    await assertMetadata(landings);
    await page.waitForLoadState('networkidle');
    expect(requests.slice(landingStart)).toEqual([landings[locale]]);
    expect(traffic.workers).toEqual([]);
    await expect(page.locator('html')).toHaveJSProperty('scrollWidth', page.viewportSize()!.width);

    const target = workbenches[locale] + '#bidi-preflight-demo';
    const launch = page.getByRole('main').getByRole('link').filter({ hasText: locale === 'ar'
      ? 'جرّب العينة الاصطناعية لاختبار النص المختلط الاتجاه' : 'Try the synthetic mixed-BiDi stress sample' });
    await expect(launch).toHaveAttribute('href', target);
    await expect(launch).toBeInViewport();
    await page.keyboard.press('Tab');
    await expect(launch).toBeFocused();
    await page.screenshot({ path: info.outputPath('landing.png') });
    const demoStart = requests.length;
    await launch.click();
    await expect(page).toHaveURL(target);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');

    const copy = prepressCopy[locale];
    const dialog = page.getByRole('dialog', { name: copy.title, exact: true });
    await expect(dialog.getByRole('button', { name: copy.close, exact: true })).toBeFocused();
    await expect(dialog.getByText(copy.sampleLabel, { exact: true })).toBeVisible();
    await expect(dialog.getByTestId('prepress-status')).toHaveAttribute('data-severity', 'RED');
    await expect(dialog.getByTestId('prepress-guide-layer')).toBeVisible();
    await expect(dialog.locator('[data-finding="SAFE_ZONE_VIOLATION"]').first()).toBeVisible();
    const canvas = dialog.locator('canvas[data-rendered="true"]');
    await expect(canvas).toBeVisible();
    expect(await canvas.evaluate(node => (node as HTMLCanvasElement).width)).toBeGreaterThan(100);
    await page.waitForLoadState('networkidle');
    const demoRequests = requests.slice(demoStart);
    expect(demoRequests.filter(path => /\/prepress-demo-[\w-]+\.js$/.test(path))).toHaveLength(1);
    expect(traffic.workers).toContainEqual(expect.stringMatching(/\/pdf\.worker[^/]*\.m?js$/));
    await page.screenshot({ path: info.outputPath('demo.png') });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.locator('#check-before-export')).toBeFocused();
    await noOverflow(page);
    await writeFile(info.outputPath('landing.json'), JSON.stringify({ locale, idle: requests.slice(landingStart, demoStart), demoRequests }, null, 2));
  });
}
