import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { prepressCopy } from '../../src/web/prepress-copy';
import { expect, noOverflow, test } from './browser';
import { download } from './downloads';
import { auditPage } from './m10-accessibility';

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
    await page.locator(`a[href="${guides[locale]}"]`).first().click();
    await expect(page).toHaveURL(guides[locale]);
    await assertMetadata(guides);
    await page.waitForLoadState('networkidle');
    const landingStart = requests.length;
    await page.locator(`.route-details a[href="${landings[locale]}"]`).click();
    await expect(page).toHaveURL(landings[locale]);
    await assertMetadata(landings);
    await page.waitForLoadState('networkidle');
    const landingRequests = requests.slice(landingStart);
    expect(landingRequests[0]).toBe(landings[locale]);
    expect(landingRequests.filter(path => /\.(?:m?js|wasm|pdf)$/i.test(path))).toEqual([]);
    expect(traffic.workers).toEqual([]);
    await noOverflow(page);

    const proof = page.getByTestId('competitor-proof-card');
    await expect(proof).toBeVisible();
    await expect(proof).toContainText('FillPDFfromCSV');
    await expect(proof).toContainText('PDFRally');
    await expect(proof).toContainText('WinAnsi');
    await expect(proof).toContainText('y=1..19');
    await expect(proof).toContainText('00123');

    const target = workbenches[locale] + '#bidi-preflight-demo';
    const launch = page.getByRole('main').getByRole('link').filter({ hasText: locale === 'ar'
      ? 'جرّب العينة الاصطناعية لاختبار النص المختلط الاتجاه' : 'Try the synthetic mixed-BiDi stress sample' });
    await expect(launch).toHaveAttribute('href', target);
    await expect(launch).toBeInViewport();
    await page.keyboard.press('Tab');
    await expect(launch).toBeFocused();

    const screenDir = process.env.ARABIFORM_A2_SCREENSHOT_DIR;
    if (base === '/' && screenDir && locale === 'ar') {
      await mkdir(screenDir, { recursive: true });
      await page.evaluate(async () => {
        await document.fonts.ready;
        (document.activeElement as HTMLElement | null)?.blur();
        window.scrollTo({ top: 0, behavior: 'instant' });
      });
      const filename = info.project.name === 'mobile' ? 'mobile-a2-bidi-seo-ar.png' : 'desktop-a2-bidi-seo-ar.png';
      await page.screenshot({ path: join(screenDir, filename), fullPage: true, animations: 'disabled' });
    }

    const landingAudit = await auditPage(page, 'idle');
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
    await writeFile(info.outputPath('landing.json'), JSON.stringify({
      locale, idle: requests.slice(landingStart, demoStart), demoRequests, landingAudit,
    }, null, 2));
  });
}

test('A2 home organizes More Tools cleanly and opens in-page pricing dialog without losing workbench state', async ({ page }, info) => {
  await page.goto(base + '?mode=advanced', { waitUntil: 'networkidle' });
  await noOverflow(page);

  const moreToggle = page.getByTestId('more-tools-toggle');
  const moreShelf = page.getByTestId('more-tools-shelf');
  await expect(moreToggle).toHaveAttribute('aria-expanded', 'true');
  await expect(moreShelf).toBeVisible();
  await expect(page.getByTestId('mode-extract')).toBeVisible();
  await expect(page.getByTestId('mode-compare-batches')).toBeVisible();

  const pricing = page.getByTestId('pricing-comparison');
  await expect(pricing).toBeVisible();
  await expect(pricing).toContainText('One-Time Batch Pack');
  await expect(pricing).toContainText('JustFill $19/mo');
  await expect(pricing).toContainText('AutoMailMerge $149');
  await expect(pricing).toContainText('Custom Bilingual Arabic PDF Template Service');

  const screenDir = process.env.ARABIFORM_A2_SCREENSHOT_DIR;
  if (base === '/' && screenDir && info.project.name === 'desktop') {
    await mkdir(screenDir, { recursive: true });
    await page.evaluate(async () => {
      await document.fonts.ready;
      (document.activeElement as HTMLElement | null)?.blur();
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
    await page.screenshot({ path: join(screenDir, 'desktop-a2-home-decluttered-pricing.png'), fullPage: true, animations: 'disabled' });
  }

  await moreToggle.click();
  await expect(moreToggle).toHaveAttribute('aria-expanded', 'false');
  await expect(moreShelf).toBeHidden();
  await moreToggle.click();
  await expect(moreToggle).toHaveAttribute('aria-expanded', 'true');
  await expect(moreShelf).toBeVisible();

  await page.getByRole('button', { name: 'Try Synthetic Arabic Sample', exact: true }).click();
  await expect(page.getByTestId('ready-count')).toHaveText('4');

  const oneTimeBtn = page.getByTestId('pricing-cta-one-time');
  await oneTimeBtn.click();
  const modal = page.getByTestId('pricing-action-dialog');
  await expect(modal).toBeVisible();
  await expect(modal).toContainText('One-Time Batch Pack');
  await expect(modal).toContainText('Direct checkout is not configured in this build yet');
  await auditPage(page, 'dialog');
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(oneTimeBtn).toBeFocused();
  await expect(page.getByTestId('ready-count')).toHaveText('4');

  const customBtn = page.getByTestId('pricing-cta-custom');
  await customBtn.click();
  await expect(modal).toBeVisible();
  const checklistPath = await download(page, 'Download Offline Scope Checklist', info.outputPath('checklist'), 'arabiform-scope-checklist.txt');
  expect(checklistPath).toContain('arabiform-scope-checklist.txt');
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(page.getByTestId('ready-count')).toHaveText('4');
  await noOverflow(page);
});
