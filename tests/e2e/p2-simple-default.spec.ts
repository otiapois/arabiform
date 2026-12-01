import { execFileSync } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { expect, noOverflow, test } from './browser';

const base = normalizeBasePath(process.env.VITE_BASE);

function extractPdfText(pdfPath: string): string {
  return execFileSync(
    'python',
    ['-c', 'import fitz,sys; doc=fitz.open(sys.argv[1]); print("\\n".join(p.get_text() for p in doc))', pdfPath],
    { encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' } },
  );
}

test('P2 default home delivers clean action header, single 🌐 dropdown with roving focus, 2 tabs, and 12 language-isolated templates', async ({ page }) => {
  await page.goto(base, { waitUntil: 'networkidle' });
  await noOverflow(page);

  // AF-01: Action title in header, ZERO brand pill in <header>, brand attribution only in <footer>
  await expect(page.getByTestId('p2-header-title')).toHaveText('Auto-Fill PDF Forms');
  await expect(page.locator('header')).not.toContainText('ArabiForm');
  await expect(page.locator('footer')).toContainText('ArabiForm');

  // AF-02: Exactly 2 tabs
  await expect(page.getByRole('tab')).toHaveCount(2);

  // AF-03: Strictly 1 collapsed 🌐 dropdown in entire DOM
  const langTrigger = page.getByTestId('p2-lang-trigger');
  await expect(langTrigger).toHaveCount(1);
  await expect(langTrigger).toHaveAttribute('aria-expanded', 'false');

  // ZERO arabiform-scope-checklist.txt & ZERO non-FAQ <details> inside <main>
  await expect(page.locator('main details:not(.site-faq details)')).toHaveCount(0);
  expect(await page.content()).not.toContain('arabiform-scope-checklist.txt');

  // Keyboard roving focus on language dropdown (العربية -> English -> 简体中文)
  await langTrigger.click();
  const menu = page.getByTestId('p2-lang-menu');
  await expect(menu).toBeVisible();
  const items = menu.getByRole('menuitemradio');
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText('العربية');
  await expect(items.nth(1)).toContainText('English');
  await expect(items.nth(2)).toContainText('简体中文');
  await expect(items.nth(1)).toBeFocused();

  await page.keyboard.press('ArrowDown');
  await expect(items.nth(2)).toBeFocused();
  await page.keyboard.press('Home');
  await expect(items.nth(0)).toBeFocused();
  await page.keyboard.press('End');
  await expect(items.nth(2)).toBeFocused();
  await page.keyboard.press('Enter');

  // Switched to zh-CN: header, html lang/dir, ?lang=zh, localStorage dual keys, pure ZH template
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByTestId('p2-header-title')).toHaveText('单据 PDF 自动填表');
  expect(new URL(page.url()).searchParams.get('lang')).toBe('zh');
  expect(await page.evaluate(() => [
    localStorage.getItem('arabiform.locale'),
    localStorage.getItem('smart-tools-language'),
  ])).toEqual(['zh-CN', 'zh']);

  // AF-04 & AF-15: ZH default quotation has ZERO Arabic & ZERO fake stamp!
  const preview = page.getByTestId('p2-a4-preview');
  const zhPreviewText = await preview.innerText();
  expect(zhPreviewText).toContain('报价单');
  expect(zhPreviewText).not.toMatch(/[\u0600-\u06FF]/);
  await expect(page.getByTestId('p2-a4-stamp-slot')).toHaveCount(0);
  await expect(page.getByTestId('p2-a4-stamp-img')).toHaveCount(0);

  // ZH certificate hides money result card and defaults stamp to honest blank-slot
  await page.getByTestId('p2-tpl-zh-certificate').click();
  await expect(page.getByTestId('p2-result-card')).toHaveCount(0);
  await expect(page.getByTestId('p2-a4-stamp-slot')).toBeVisible();
  await expect(page.getByTestId('p2-a4-stamp-slot')).toContainText('公司盖章处');

  // PM-P2-02: Switching docLang to English inside ZH UI pins blank stamp slot strictly to "Company stamp"
  await page.getByTestId('p2-doclang-en').click();
  await page.getByTestId('p2-stamp-mode-blank').click();
  await expect(page.getByTestId('p2-a4-stamp-slot')).toContainText('Company stamp');
  await expect(page.getByTestId('p2-a4-stamp-slot')).not.toContainText('公司盖章处');

  // Switch to Arabic via dropdown: RTL, EOSB Art. 84/85 live calculation + exact 5-year = 1/3 notice + 10 MENA catalog
  await langTrigger.click();
  await page.getByTestId('p2-lang-opt-ar').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByTestId('p2-header-title')).toHaveText('تعبئة وإنشاء نماذج PDF');
  expect(new URL(page.url()).searchParams.get('lang')).toBe('ar');
  await expect(page.getByTestId('p2-result-total')).toContainText('30,000.00 SAR');
  await expect(page.getByTestId('p2-a4-stamp-slot')).toBeVisible();

  // Trigger exact 5-year resignation boundary (Art. 85 = 1/3 = 10,000.00 SAR)
  await page.locator('#p2-field-settlementReason').selectOption('resignation');
  await expect(page.getByTestId('p2-result-total')).toContainText('10,000.00 SAR');
  await expect(page.getByTestId('p2-eosb-5yr-notice')).toBeVisible();

  // Open "View all 10 MENA templates" dialog
  await page.getByTestId('p2-all-mena-btn').click();
  const menaDialog = page.getByTestId('p2-all-mena-dialog');
  await expect(menaDialog).toBeVisible();
  await expect(menaDialog.locator('.p2-mena-item')).toHaveCount(10);
  await page.keyboard.press('Escape');
  await expect(menaDialog).toBeHidden();

  // Reloading preserves persisted Arabic locale
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});

test('P2 required validation, empty-field auto-hide in preview & real PDF, and honest 3-mode stamp', async ({ page }, info) => {
  await page.goto(`${base}?lang=en`, { waitUntil: 'networkidle' });
  await noOverflow(page);

  // AF-04: Pure EN Invoice defaults to USD, ZERO Arabic, hidden stamp
  await expect(page.getByTestId('p2-a4-preview')).not.toContainText(/[\u0600-\u06FF]/);
  await expect(page.getByTestId('p2-result-total')).toContainText('$');
  await expect(page.getByTestId('p2-a4-stamp-slot')).toHaveCount(0);

  // AF-05 & AF-06: Prominent crimson * Required pills + non-silent validation on submit
  await expect(page.getByTestId('p2-req-itemDescription')).toContainText('Required');
  await expect(page.getByTestId('p2-req-unitPrice')).toContainText('Required');
  await page.locator('#p2-field-itemDescription').fill('');
  await page.getByTestId('p2-download-pdf').click();
  await expect(page.getByTestId('p2-validation-alert')).toBeVisible();
  await expect(page.locator('#p2-field-itemDescription')).toHaveAttribute('aria-invalid', 'true');

  // Restore required field & test AF-07/AF-08 Layer 2 empty-field auto-hide synced to REAL PDF
  await page.locator('#p2-field-itemDescription').fill('Annual Support Retainer');
  const layer2Toggle = page.getByTestId('p2-layer2-toggle');
  await expect(layer2Toggle).toHaveAttribute('aria-expanded', 'false');
  await layer2Toggle.click();
  await expect(layer2Toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByTestId('p2-layer2-panel')).toBeVisible();

  // Clear optional fields (taxId, docNo, paymentTerms) and verify they vanish from live A4 preview
  await page.locator('#p2-field-taxId').fill('');
  await page.locator('#p2-field-docNo').fill('');
  await page.locator('#p2-field-paymentTerms').fill('');
  const previewText = await page.getByTestId('p2-a4-preview').innerText();
  expect(previewText).not.toContain('INV-00123');
  expect(previewText).not.toContain('Net 15');
  expect(previewText).not.toContain('N/A');

  // AF-15..AF-20: Honest 3-mode stamp controls (sharp 420px vs low-res 200px warning + slider + legal notice)
  await page.getByTestId('p2-stamp-mode-image').click();
  await expect(page.getByTestId('p2-stamp-legal')).toBeVisible();
  await page.getByTestId('p2-stamp-sample-low').click();
  await expect(page.getByTestId('p2-stamp-status')).toContainText('200');
  await expect(page.getByTestId('p2-stamp-status')).toHaveClass(/is-warn/);

  await page.getByTestId('p2-stamp-sample-ok').click();
  await expect(page.getByTestId('p2-stamp-status')).toContainText('420');
  await expect(page.getByTestId('p2-stamp-status')).toHaveClass(/is-ok/);
  await expect(page.getByTestId('p2-a4-stamp-img')).toBeVisible();
  await expect(page.getByTestId('p2-a4-stamp-img')).toHaveClass(/p2-mul/);

  // Download REAL PDF and verify %PDF- header, real content, and ZERO blank optional fields
  const [enDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('p2-download-pdf').click(),
  ]);
  expect(enDownload.suggestedFilename()).toMatch(/\.pdf$/i);
  const enPdfPath = info.outputPath('p2-en-invoice.pdf');
  await enDownload.saveAs(enPdfPath);
  const enBytes = await readFile(enPdfPath);
  expect(enBytes.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect((await PDFDocument.load(enBytes)).getPageCount()).toBe(1);
  const enText = extractPdfText(enPdfPath);
  expect(enText).toContain('Annual Support Retainer');
  expect(enText).not.toContain('INV-00123');
  expect(enText).not.toContain('N/A');

  // Switch to ZH and download real Chinese PDF verifying CJK font embedding
  await page.getByTestId('p2-lang-trigger').click();
  await page.getByTestId('p2-lang-opt-zh-CN').click();
  const [zhDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('p2-download-pdf').click(),
  ]);
  expect(zhDownload.suggestedFilename()).toMatch(/\.pdf$/i);
  const zhPdfPath = info.outputPath('p2-zh-quotation.pdf');
  await zhDownload.saveAs(zhPdfPath);
  const zhText = extractPdfText(zhPdfPath);
  expect(zhText).toContain('华星贸易有限公司');
  expect(zhText).toContain('人民币');
});

test('P2 custom template modal (Path A fillable & flat point-and-place + Path B blank A4) and Tab 2 batch ZIP/merged PDF', async ({ page }, info) => {
  await page.goto(`${base}?lang=en`, { waitUntil: 'networkidle' });

  // AF-11 & AF-12: Path A Fillable PDF demo
  await page.getByTestId('p2-open-custom').click();
  await expect(page.getByTestId('p2-custom-modal')).toBeVisible();
  await page.getByTestId('p2-custom-demo-fillable').click();
  await expect(page.getByTestId('p2-custom-save-btn')).toBeVisible();
  await page.getByTestId('p2-custom-save-btn').click();
  await expect(page.getByTestId('p2-custom-modal')).toBeHidden();
  await expect(page.getByTestId('p2-status-toast')).toBeVisible();

  // AF-13: Path A Scanned / Flat PDF point-and-place
  await page.getByTestId('p2-open-custom').click();
  await page.getByTestId('p2-custom-demo-scan').click();
  await expect(page.getByTestId('p2-box-tool-text')).toBeVisible();
  const canvas = page.getByTestId('p2-custom-page-canvas');
  await canvas.click({ position: { x: 80, y: 80 } });
  await page.getByTestId('p2-box-tool-amount').click();
  await canvas.click({ position: { x: 100, y: 150 } });
  await expect(page.getByTestId('p2-placed-count')).toContainText('2');
  await page.getByTestId('p2-custom-save-btn').click();
  await expect(page.getByTestId('p2-custom-modal')).toBeHidden();

  // AF-14: Path B Blank A4 Builder
  await page.getByTestId('p2-open-custom').click();
  await page.getByTestId('p2-custom-path-b').click();
  await page.getByTestId('p2-custom-blank-gen').click();
  await expect(page.getByTestId('p2-custom-modal')).toBeHidden();

  // AF-21, AF-22, AF-24: Tab 2 Batch sample -> REAL ZIP (PK) & REAL Merged PDF (%PDF-)
  await page.getByTestId('p2-tab-batch').click();
  await expect(page.getByTestId('p2-batch-tab')).toBeVisible();
  await page.getByTestId('p2-batch-sample-btn').click();
  await expect(page.getByTestId('p2-batch-result')).toBeVisible();
  await expect(page.getByTestId('p2-batch-result')).toContainText('4');

  const [zipDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('p2-batch-download-btn').click(),
  ]);
  expect(zipDownload.suggestedFilename()).toMatch(/\.zip$/i);
  const zipPath = info.outputPath('p2-batch.zip');
  await zipDownload.saveAs(zipPath);
  const zipBytes = await readFile(zipPath);
  expect(zipBytes[0]).toBe(0x50); // P
  expect(zipBytes[1]).toBe(0x4b); // K
  const members = unzipSync(zipBytes);
  expect(Object.keys(members)).toHaveLength(4);

  await page.getByTestId('p2-batch-fmt-merged').click();
  const [mergedDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('p2-batch-download-btn').click(),
  ]);
  expect(mergedDownload.suggestedFilename()).toMatch(/\.pdf$/i);
  const mergedPath = info.outputPath('p2-merged.pdf');
  await mergedDownload.saveAs(mergedPath);
  const mergedBytes = await readFile(mergedPath);
  expect(mergedBytes.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect((await PDFDocument.load(mergedBytes)).getPageCount()).toBe(4);

  // AF-23: Plain-language Advanced settings disclosure (button[aria-expanded] + region) + link to /?mode=advanced
  const advToggle = page.getByTestId('p2-adv-toggle');
  await expect(advToggle).toHaveAttribute('aria-expanded', 'false');
  await advToggle.click();
  await expect(advToggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByTestId('p2-adv-panel').locator('.p2-adv-card')).toHaveCount(4);
  await noOverflow(page);

  await page.getByTestId('p2-open-advanced-workbench').click();
  await expect(page).toHaveURL(/\?mode=advanced/);
  await expect(page.locator('.workbench')).toBeVisible();
  await expect(page.getByTestId('more-tools-toggle')).toBeVisible();
});

test('P2 verifies layout across ZH, AR RTL, pure EN, and 390px mobile AR (and captures 4 Edge screenshots when requested)', async ({ page }, info) => {
  const shotDir = base === '/' ? process.env.ARABIFORM_P2_SCREENSHOT_DIR : undefined;
  if (shotDir) await mkdir(shotDir, { recursive: true });

  async function settle() {
    await page.evaluate(async () => {
      await document.fonts.ready;
      (document.activeElement as HTMLElement | null)?.blur();
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
  }

  if (info.project.name === 'desktop') {
    await page.setViewportSize({ width: 1440, height: 900 });

    // P2-S1: ZH Quotation clean default (NO fake stamp, * 必填, sticky A4, single 🌐)
    await page.goto(`${base}?lang=zh`, { waitUntil: 'networkidle' });
    await expect(page.getByTestId('p2-header-title')).toHaveText('单据 PDF 自动填表');
    await noOverflow(page);
    await settle();
    if (shotDir) await page.screenshot({ path: join(shotDir, 'P2-S1-zh-quotation-clean.png'), fullPage: false, animations: 'disabled' });

    // P2-S2: AR RTL Saudi EOSB settlement + live calculation + blank stamp slot
    await page.goto(`${base}?lang=ar`, { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await noOverflow(page);
    await settle();
    if (shotDir) await page.screenshot({ path: join(shotDir, 'P2-S2-ar-eosb-rtl.png'), fullPage: false, animations: 'disabled' });

    // P2-S3: Pure EN Invoice USD (ZERO Arabic!)
    await page.goto(`${base}?lang=en`, { waitUntil: 'networkidle' });
    await expect(page.getByTestId('p2-header-title')).toHaveText('Auto-Fill PDF Forms');
    await noOverflow(page);
    await settle();
    if (shotDir) await page.screenshot({ path: join(shotDir, 'P2-S3-en-invoice-pure.png'), fullPage: false, animations: 'disabled' });
  } else if (info.project.name === 'mobile') {
    await page.setViewportSize({ width: 390, height: 844 });

    // P2-S4: Mobile 390x844 AR RTL + Custom template modal open (0px overflow!)
    await page.goto(`${base}?lang=ar`, { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await noOverflow(page);
    await page.getByTestId('p2-open-custom').click();
    await expect(page.getByTestId('p2-custom-modal')).toBeVisible();
    await noOverflow(page);
    await settle();
    if (shotDir) await page.screenshot({ path: join(shotDir, 'P2-S4-mobile-ar-custom-modal.png'), fullPage: false, animations: 'disabled' });
  }
});

test('P2 computed WCAG contrast guard across /, ar, en, zh (desktop + mobile) and P2.5 certificate polish', async ({ page }, info) => {
  interface ContrastViolation {
    readonly label: string;
    readonly ratio: number;
    readonly required: number;
    readonly color: string;
    readonly bg: string;
  }

  async function auditSurfaceContrast(surface: string): Promise<{ minRatio: number; minPrimaryRatio: number; primaryColor: string }> {
    const report = await page.evaluate(() => {
      type Rgba = [number, number, number, number];
      const parseColor = (raw: string): Rgba => {
        const match = raw.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/i);
        if (!match) return [0, 0, 0, 0];
        return [Number(match[1]), Number(match[2]), Number(match[3]), match[4] === undefined ? 1 : Number(match[4])];
      };
      const blend = (fg: Rgba, bg: [number, number, number]): [number, number, number] => {
        const a = fg[3];
        return [
          fg[0] * a + bg[0] * (1 - a),
          fg[1] * a + bg[1] * (1 - a),
          fg[2] * a + bg[2] * (1 - a),
        ];
      };
      const effectiveBg = (el: Element): [number, number, number] => {
        const layers: Rgba[] = [];
        let cur: Element | null = el;
        while (cur) {
          const style = getComputedStyle(cur);
          const bg = parseColor(style.backgroundColor);
          if (bg[3] > 0) layers.push(bg);
          if (bg[3] >= 0.999) break;
          cur = cur.parentElement;
        }
        let rgb: [number, number, number] = [255, 255, 255];
        for (let i = layers.length - 1; i >= 0; i--) {
          rgb = blend(layers[i]!, rgb);
        }
        return rgb;
      };
      const luminance = ([r, g, b]: [number, number, number]): number => {
        const lin = (c: number) => {
          const s = c / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      };
      const contrast = (fg: [number, number, number], bg: [number, number, number]): number => {
        const l1 = luminance(fg);
        const l2 = luminance(bg);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };

      const selectors = [
        '.p2-shell button',
        '.p2-shell a.p2-btn-secondary',
        '.p2-shell label.p2-btn-secondary',
        '.p2-shell .p2-req-pill',
        '.p2-dialog[open] button',
        '.p2-dialog[open] a.p2-btn-secondary',
      ].join(', ');

      const violations: ContrastViolation[] = [];
      let minRatio = 21;
      let minPrimaryRatio = 21;
      let primaryColor = '';

      for (const el of Array.from(document.querySelectorAll(selectors))) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
        const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (!text) continue;

        const bg = effectiveBg(el);
        const fgRgba = parseColor(style.color);
        const fg = blend(fgRgba, bg);
        const ratio = contrast(fg, bg);
        const isPrimary = el.classList.contains('p2-btn-primary');
        const required = isPrimary ? 7.0 : 4.5;

        if (ratio < minRatio) minRatio = ratio;
        if (isPrimary) {
          if (ratio < minPrimaryRatio) minPrimaryRatio = ratio;
          primaryColor = style.color;
        }
        if (ratio < required || (isPrimary && style.color !== 'rgb(255, 255, 255)')) {
          violations.push({
            label: `${el.tagName.toLowerCase()}.${Array.from(el.classList).join('.')} "${text.slice(0, 32)}"`,
            ratio: Math.round(ratio * 100) / 100,
            required,
            color: style.color,
            bg: `rgb(${bg.map((n) => Math.round(n)).join(', ')})`,
          });
        }
      }
      return { violations, minRatio, minPrimaryRatio, primaryColor };
    });

    expect(report.violations, `WCAG contrast violations on ${surface}`).toEqual([]);
    expect(report.minRatio, `Minimum button/badge contrast on ${surface}`).toBeGreaterThanOrEqual(4.5);
    return {
      minRatio: Math.round(report.minRatio * 100) / 100,
      minPrimaryRatio: Math.round(report.minPrimaryRatio * 100) / 100,
      primaryColor: report.primaryColor,
    };
  }

  for (const route of [base, `${base}?lang=ar`, `${base}?lang=en`, `${base}?lang=zh`]) {
    await page.goto(route, { waitUntil: 'networkidle' });
    await noOverflow(page);
    const res = await auditSurfaceContrast(`${info.project.name} ${route}`);
    expect(res.minPrimaryRatio).toBeGreaterThanOrEqual(7.0);
    expect(res.primaryColor).toBe('rgb(255, 255, 255)');
  }

  // Hover state on solid emerald primary CTA + Tab 2 Batch primary CTA + Custom Modal primary CTA + All 10 MENA dialog
  await page.goto(`${base}?lang=zh`, { waitUntil: 'networkidle' });
  const primaryBtn = page.getByTestId('p2-download-pdf');
  await primaryBtn.scrollIntoViewIfNeeded();
  await primaryBtn.hover();
  const hoverRes = await auditSurfaceContrast(`${info.project.name} zh-hover`);
  expect(hoverRes.minPrimaryRatio).toBeGreaterThanOrEqual(7.0);
  expect(hoverRes.primaryColor).toBe('rgb(255, 255, 255)');

  // Tab 2 Batch primary CTA contrast
  await page.getByTestId('p2-tab-batch').click();
  await page.getByTestId('p2-batch-sample-btn').click();
  await expect(page.getByTestId('p2-batch-download-btn')).toBeVisible();
  const batchRes = await auditSurfaceContrast(`${info.project.name} zh-batch`);
  expect(batchRes.minPrimaryRatio).toBeGreaterThanOrEqual(7.0);
  expect(batchRes.primaryColor).toBe('rgb(255, 255, 255)');

  // Custom template modal Path B primary CTA contrast
  await page.getByTestId('p2-tab-single').click();
  await page.getByTestId('p2-open-custom').click();
  await expect(page.getByTestId('p2-custom-modal')).toBeVisible();
  await page.getByTestId('p2-custom-path-b').click();
  await expect(page.getByTestId('p2-custom-blank-gen')).toBeVisible();
  const modalRes = await auditSurfaceContrast(`${info.project.name} zh-custom-modal`);
  expect(modalRes.minPrimaryRatio).toBeGreaterThanOrEqual(7.0);
  expect(modalRes.primaryColor).toBe('rgb(255, 255, 255)');
  await page.getByTestId('p2-custom-close').click();

  // Arabic All 10 MENA dialog contrast
  await page.goto(`${base}?lang=ar`, { waitUntil: 'networkidle' });
  await page.getByTestId('p2-all-mena-btn').click();
  await expect(page.getByTestId('p2-all-mena-dialog')).toBeVisible();
  await auditSurfaceContrast(`${info.project.name} ar-mena-dialog`);
  await page.keyboard.press('Escape');

  // Optional P2.5 visual polish screenshot capture (4 real Edge screenshots for read_file sign-off)
  const polishDir = base === '/' ? process.env.ARABIFORM_P25_POLISH_DIR : undefined;
  if (!polishDir) return;
  await mkdir(polishDir, { recursive: true });

  async function settleVisual() {
    await page.evaluate(async () => {
      await document.fonts.ready;
      (document.activeElement as HTMLElement | null)?.blur();
    });
  }

  if (info.project.name === 'desktop') {
    await page.setViewportSize({ width: 1440, height: 900 });

    // P25-S1: ZH default showing crisp white-on-emerald primary "下载 PDF" button, * 必填 pills & sticky A4 preview
    await page.goto(`${base}?lang=zh`, { waitUntil: 'networkidle' });
    await noOverflow(page);
    await page.getByTestId('p2-download-pdf').scrollIntoViewIfNeeded();
    await settleVisual();
    await page.screenshot({ path: join(polishDir, 'P25-S1-zh-contrast.png'), fullPage: false, animations: 'disabled' });

    // P25-S2: AR RTL Appreciation Certificate deep link (?template=ar-certificate-appreciation&lang=ar)
    await page.goto(`${base}?template=ar-certificate-appreciation&lang=ar`, { waitUntil: 'networkidle' });
    await expect(page.getByTestId('p2-tpl-ar-certificate-appreciation')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('p2-a4-preview')).toContainText('هـ');
    await noOverflow(page);
    await auditSurfaceContrast('desktop ar-cert');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await settleVisual();
    await page.screenshot({ path: join(polishDir, 'P25-S2-ar-cert.png'), fullPage: false, animations: 'disabled' });

    // P25-S3: ZH Appreciation Certificate deep link (?template=zh-appreciation&lang=zh)
    await page.goto(`${base}?template=zh-appreciation&lang=zh`, { waitUntil: 'networkidle' });
    await expect(page.getByTestId('p2-tpl-zh-appreciation')).toHaveAttribute('aria-pressed', 'true');
    await noOverflow(page);
    await auditSurfaceContrast('desktop zh-cert');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await settleVisual();
    await page.screenshot({ path: join(polishDir, 'P25-S3-zh-cert.png'), fullPage: false, animations: 'disabled' });
  } else if (info.project.name === 'mobile') {
    await page.setViewportSize({ width: 390, height: 844 });

    // P25-S4: Mobile 390x844 AR RTL Appreciation Certificate showing crisp emerald "تنزيل PDF" button + formal A4 certificate preview
    await page.goto(`${base}?template=ar-certificate-appreciation&lang=ar`, { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByTestId('p2-a4-preview')).toContainText('هـ');
    await noOverflow(page);
    await auditSurfaceContrast('mobile ar-cert');
    await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="p2-download-pdf"]');
      if (btn) {
        const y = btn.getBoundingClientRect().top + window.scrollY - 76;
        window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
      }
    });
    await settleVisual();
    await page.screenshot({ path: join(polishDir, 'P25-S4-mobile-ar.png'), fullPage: false, animations: 'disabled' });
  }
});

test('Wave R1-FIX-AF: cold EN footer link, real scanned PDF canvas & keyboard box editor, .xls guard, zh-receipt default, Hijri sync, and exact $1.16 preview', async ({ page }, info) => {
  // AF-R1-14: Cold English / first click on footer "Full advanced workbench" navigates immediately
  await page.goto(base, { waitUntil: 'networkidle' });
  await noOverflow(page);
  await page.getByTestId('p2-footer-adv-link').click();
  await expect(page).toHaveURL(/\?mode=advanced/);
  await expect(page.locator('.workbench')).toBeVisible();

  // AF-R1-07: Exact BigInt half-up rounding ($1.16) + qty=0 invalid banner
  await page.goto(`${base}?lang=en`, { waitUntil: 'networkidle' });
  await page.locator('#p2-field-unitPrice').fill('1.00');
  await page.locator('#p2-field-quantity').fill('1.005');
  await page.getByTestId('p2-layer2-toggle').click();
  await page.locator('#p2-field-taxRatePct').fill('15');
  await expect(page.getByTestId('p2-result-total')).toHaveText('$1.16');
  await page.locator('#p2-field-quantity').fill('0');
  await expect(page.getByTestId('p2-result-total')).toHaveText('—');
  await expect(page.getByTestId('p2-summary-invalid')).toBeVisible();
  await page.locator('#p2-field-quantity').fill('1');

  // AF-R1-03: Selecting image stamp mode with no image refuses silent hidden fallback
  await page.getByTestId('p2-stamp-mode-image').click();
  let blockedDownloads = 0;
  const onDl = () => { blockedDownloads += 1; };
  page.on('download', onDl);
  await page.getByTestId('p2-download-pdf').click();
  await expect(page.getByTestId('p2-download-error')).toBeVisible();
  expect(blockedDownloads).toBe(0);
  page.off('download', onDl);
  await page.getByTestId('p2-stamp-mode-hidden').click();

  // AF-R1-12: Scanned PDF renders real <canvas> Page 1 + keyboard Add box + X/Y/W/H edit + Delete
  await page.getByTestId('p2-open-custom').click();
  await page.getByTestId('p2-custom-demo-scan').click();
  const pdfCanvas = page.getByTestId('p2-custom-pdf-canvas');
  await expect(pdfCanvas).toBeVisible();
  await expect(pdfCanvas).toHaveAttribute('data-rendered', 'true', { timeout: 15_000 });
  expect(await pdfCanvas.evaluate((el) => (el as HTMLCanvasElement).width > 100 && (el as HTMLCanvasElement).height > 100)).toBe(true);
  await page.getByTestId('p2-box-add-btn').click();
  await expect(page.getByTestId('p2-placed-count')).toContainText('1');
  await expect(page.getByTestId('p2-box-inspector')).toBeVisible();
  await page.getByTestId('p2-box-label-input').fill('Customer Ref');
  await page.getByTestId('p2-box-x').fill('20');
  await page.getByTestId('p2-box-w').fill('40');
  await page.getByTestId('p2-box-add-btn').click();
  await expect(page.getByTestId('p2-placed-count')).toContainText('2');
  await page.getByTestId('p2-box-delete-btn').click();
  await expect(page.getByTestId('p2-placed-count')).toContainText('1');
  await page.getByTestId('p2-custom-close').click();

  // AF-R1-02: Blank custom template (header-only) exports without fabricated quotation numbers
  await page.getByTestId('p2-open-custom').click();
  await page.getByTestId('p2-custom-path-b').click();
  await page.getByTestId('p2-custom-template-name').fill('Audit Header');
  const checks = page.locator('.p2-cx-secs input[type="checkbox"]');
  await checks.nth(1).uncheck();
  await checks.nth(2).uncheck();
  await checks.nth(3).uncheck();
  await page.getByTestId('p2-custom-blank-gen').click();
  await expect(page.getByTestId('p2-custom-modal')).toBeHidden();
  await page.locator('#p2-field-companyName').fill('Riyadh Ops Co');
  const [blankDl] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('p2-download-pdf').click(),
  ]);
  const blankPath = info.outputPath('r1-blank-header.pdf');
  await blankDl.saveAs(blankPath);
  const blankText = extractPdfText(blankPath);
  expect(blankText).toContain('Audit Header');
  expect(blankText).toContain('Riyadh Ops Co');
  expect(blankText).not.toMatch(/1000|2000|Client|Quotation|Net 15/i);

  // AF-R1-15: Batch upload rejects legacy .xls cleanly
  await page.getByTestId('p2-tab-batch').click();
  await page.getByTestId('roster-upload').setInputFiles({
    name: 'legacy.xls',
    mimeType: 'application/vnd.ms-excel',
    buffer: Buffer.from([0xd0, 0xcf, 0x11, 0xe0]),
  });
  await expect(page.getByTestId('p2-batch-error')).toContainText(/\.xls/i);

  // BUG-R1-BATCH-RACE: Simultaneous back-to-back PDF + CSV upload pairs cleanly without cancelling ingestPdf
  const pdfDoc = await PDFDocument.create();
  const pdfPage = pdfDoc.addPage([595.28, 841.89]);
  const pdfForm = pdfDoc.getForm();
  pdfForm.createTextField('ID').addToPage(pdfPage, { x: 48, y: 740, width: 200, height: 22 });
  pdfForm.createTextField('Name').addToPage(pdfPage, { x: 48, y: 700, width: 200, height: 22 });
  const batchPdfBuf = Buffer.from(await pdfDoc.save());
  const batchTsvBuf = Buffer.from('Paid\tID\tName\n500.00\t00123\tAlice\n', 'utf8');
  await Promise.all([
    page.getByTestId('pdf-upload').setInputFiles({ name: 'pair.pdf', mimeType: 'application/pdf', buffer: batchPdfBuf }),
    page.getByTestId('roster-upload').setInputFiles({ name: 'pair.tsv', mimeType: 'text/tab-separated-values', buffer: batchTsvBuf }),
  ]);
  await expect(page.getByTestId('p2-batch-result')).toBeVisible();
  await expect(page.getByTestId('p2-batch-map-ID')).toHaveValue('ID');
  await expect(page.getByTestId('p2-batch-download-btn')).toBeEnabled();

  // AF-R1-08: Arabic payslip preview Hijri matches gregorianToHijri exactly
  await page.goto(`${base}?lang=ar&template=ar-payslip`, { waitUntil: 'networkidle' });
  await expect(page.getByTestId('p2-a4-preview')).toContainText('١٩ جمادى الآخرة ١٤٤٨ هـ');

  // AF-R1-10: zh-receipt untouched default downloads cleanly with zero missing-glyph error
  await page.goto(`${base}?lang=zh`, { waitUntil: 'networkidle' });
  await page.getByTestId('p2-tpl-zh-receipt').click();
  const [zhReceiptDl] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('p2-download-pdf').click(),
  ]);
  const zhReceiptPath = info.outputPath('r1-zh-receipt.pdf');
  await zhReceiptDl.saveAs(zhReceiptPath);
  const zhReceiptText = extractPdfText(zhReceiptPath);
  expect(zhReceiptText).toContain('林晓梅');
  expect(zhReceiptText).toContain('收款收据');
});
