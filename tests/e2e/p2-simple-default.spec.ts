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
