import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { expect, noOverflow, test } from './browser';

const base = normalizeBasePath(process.env.VITE_BASE);

/**
 * Approved technical abbreviations, autonyms, file formats, and proper nouns
 * that legitimately appear inside non-English UIs.
 */
const ALLOWED_LATIN_TOKENS = new Set([
  'pdf', 'pdfs', 'csv', 'excel', 'xlsx', 'xls', 'tsv', 'zip', 'png', 'jpg', 'jpeg', 'json',
  'a4', 'sar', 'usd', 'gbp', 'eur', 'cad', 'aud', 'cny', 'vat', 'cr', 'gosi', 'hrsd', 'qiwa',
  'ca', 'mit', 'xfa', 'csp', 'rtl', 'ltr', 'utf', 'sha', 'cli', 'bidi', 'acroform', 'harfbuzz',
  'arabiform', 'english', 'noto', 'naskh', 'arabic', 'sans', 'ttf', 'otf', 'mm', 'px', 'id',
  'connect', 'src', 'none', 'n/a', 'na', 'yyyy', 'dd', 'qt', 'ps', 'inv', 'fs', 'zm', 'row',
  'index', 'padded', 'today', 'iso', 'ar', 'column', 'token', 'justfill', 'automailmerge',
  'adobe', 'acrobat', 'pdfrally', 'fillpdffromcsv', 'winansi', 'cannot', 'encode', 'mo',
  'y', 'a', 'b', 'ok', 'v', 'en', 'zh', 'cn', 'iban', 'vip', 'gcc', 'eml', 'qr', 'ascii', 'mod', 'esc',
  'omr', 'kwd', 'bhd', 'qar', 'egp', 'npm', 'node', 'js', 'zatca', 'tafqeet', 'days', 'days',
]);

async function findEnglishLeaks(page: import('@playwright/test').Page, skipSelectors: string[] = []): Promise<string[]> {
  const texts: string[] = await page.evaluate((skips) => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent) continue;
      if (parent.closest('script, style, template, [hidden], .sr-only')) continue;
      if (skips.some((sel) => parent.closest(sel))) continue;
      const style = window.getComputedStyle(parent);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const rect = parent.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      const val = (node.textContent ?? '').trim();
      if (val) out.push(val);
    }
    return out;
  }, skipSelectors);

  const leaks: string[] = [];
  for (const snippet of texts) {
    // Strip template placeholders like {{Column}} or {{ID}}
    const cleaned = snippet.replace(/\{\{[^}]+\}\}/g, ' ').replace(/connect-src\s+'none'/gi, ' ');
    const words = cleaned.match(/[A-Za-z][A-Za-z'-]{1,}/g);
    if (!words) continue;
    const unknown = words.filter((w) => !ALLOWED_LATIN_TOKENS.has(w.toLowerCase()));
    // Flag any untranslated English phrase (2+ non-whitelisted words) or common English UI leak words
    if (
      unknown.length >= 2 ||
      unknown.some((w) => /^(?:download|upload|settings|template|required|optional|preview|export|import|cancel|save|close|fields|batch|rows|summary|advanced|privacy|stamp|signature|invoice|receipt|quotation|payslip|choose|select|loading|error|warning|ready|skipped)$/i.test(w))
    ) {
      leaks.push(`${snippet} -> [${unknown.join(', ')}]`);
    }
  }
  return leaks;
}

for (const target of [
  { lang: 'zh-CN', query: 'zh' },
  { lang: 'ar', query: 'ar' },
] as const) {
  test(`GATE-I18N-DEEP: zero untranslated English leaks across default / surfaces in ${target.lang}`, async ({ page }) => {
    await page.goto(`${base}?lang=${target.query}`, { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('lang', target.lang);
    await expect(page.locator('html')).toHaveAttribute('dir', target.lang === 'ar' ? 'rtl' : 'ltr');
    await noOverflow(page);

    // For AR, skip the intentionally bilingual A4 document canvas (which carries Arabic + English labels for MENA formal forms)
    const skip = target.lang === 'ar' ? ['[data-testid="p2-a4-preview"]'] : [];

    // 1. Default Tab 1 + Layer 2 expanded + Stamp Upload expanded
    await page.getByTestId('p2-layer2-toggle').click();
    await page.getByTestId('p2-stamp-mode-image').click();
    await page.getByTestId('p2-stamp-sample-ok').click();

    // 2. Advanced settings expanded + all FAQ items expanded
    await page.getByTestId('p2-adv-toggle').click();
    for (const summary of await page.locator('.site-faq summary').all()) {
      await summary.click();
    }

    const tab1Leaks = await findEnglishLeaks(page, skip);
    expect(tab1Leaks, `Tab 1 / Layer 2 / Stamp / Advanced / FAQ English leaks in ${target.lang}`).toEqual([]);

    // 2b. P2.5 Appreciation Certificate template + Layer 2 expanded — zero English leaks
    const certTestId = target.lang === 'zh-CN' ? 'p2-tpl-zh-appreciation' : 'p2-tpl-ar-certificate-appreciation';
    await page.getByTestId(certTestId).click();
    const certLeaks = await findEnglishLeaks(page, []);
    expect(certLeaks, `P2.5 Appreciation Certificate English leaks in ${target.lang}`).toEqual([]);

    // 3. Custom Template Modal — Path A & Path B
    await page.getByTestId('p2-open-custom').click();
    await expect(page.getByTestId('p2-custom-modal')).toBeVisible();
    const modalPathALeaks = await findEnglishLeaks(page, skip);
    expect(modalPathALeaks, `Custom Modal Path A leaks in ${target.lang}`).toEqual([]);

    await page.getByTestId('p2-custom-path-b').click();
    const modalPathBLeaks = await findEnglishLeaks(page, skip);
    expect(modalPathBLeaks, `Custom Modal Path B leaks in ${target.lang}`).toEqual([]);
    await page.getByTestId('p2-custom-close').click();

    // 4. Tab 2 Batch — idle & sample batch result
    await page.getByTestId('p2-tab-batch').click();
    await page.getByTestId('p2-batch-sample-btn').click();
    await expect(page.getByTestId('p2-batch-result')).toBeVisible();
    const tab2Leaks = await findEnglishLeaks(page, skip);
    expect(tab2Leaks, `Tab 2 Batch leaks in ${target.lang}`).toEqual([]);
  });

  test(`GATE-I18N-DEEP: zero untranslated English leaks on legacy /?mode=advanced (ALL drawers, prepress & shortcuts) in ${target.lang}`, async ({ page }) => {
    await page.goto(`${base}?mode=advanced&lang=${target.query}`, { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('lang', target.lang);
    await expect(page.locator('html')).toHaveAttribute('dir', target.lang === 'ar' ? 'rtl' : 'ltr');
    await expect(page.locator('.workbench')).toBeVisible();
    await noOverflow(page);

    // Expand EVERY collapsed <details> drawer in the advanced workbench (glossary, lookup, rules, validation, print options, seal, CLI, archive, MENA starters)
    for (let pass = 0; pass < 2; pass++) {
      const closedSummaries = page.locator('details:not([open]) > summary');
      const count = await closedSummaries.count();
      for (let i = 0; i < count; i++) {
        const s = closedSummaries.nth(i);
        if (await s.isVisible()) await s.click();
      }
      await page.waitForLoadState('networkidle');
    }

    // Also expand nested Starter CLI recipe button if present
    const cliRecipeBtn = page.locator('[data-testid="starter-cli-recipe"] > button');
    if (await cliRecipeBtn.isVisible() && (await cliRecipeBtn.getAttribute('aria-expanded')) === 'false') {
      await cliRecipeBtn.click();
      await page.waitForLoadState('networkidle');
    }

    // Skip aria-hidden bilingual PDF seal graphic specimens (.seal-card-mark), intentional bilingual MENA card alt-titles, & code textarea CLI flags
    const advSkip = ['.seal-card-mark', '.mena-card-alt-title', '[data-testid="cli-command-code"]', 'option[lang="en"]'];
    const advLeaks = await findEnglishLeaks(page, advSkip);
    expect(advLeaks, `Legacy /?mode=advanced expanded drawers English leaks in ${target.lang}`).toEqual([]);

    // Open Pre-Export Health Check dialog and sweep it
    await page.locator('#check-before-export').click();
    await expect(page.getByTestId('prepress-dialog')).toBeVisible();
    const prepressLeaks = await findEnglishLeaks(page, advSkip);
    expect(prepressLeaks, `Pre-Export Health Check dialog English leaks in ${target.lang}`).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('prepress-dialog')).toBeHidden();

    // Open Keyboard Shortcuts dialog and sweep it
    await page.getByTestId('shortcuts-open').click();
    await expect(page.getByTestId('shortcuts-dialog')).toBeVisible();
    const shortcutLeaks = await findEnglishLeaks(page, advSkip);
    expect(shortcutLeaks, `Keyboard Shortcuts dialog English leaks in ${target.lang}`).toEqual([]);
    await page.keyboard.press('Escape');
  });
}
