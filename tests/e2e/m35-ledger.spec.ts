import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import type { Page, TestInfo } from '@playwright/test';
import { unzipSync } from 'fflate';
import Papa from 'papaparse';
import { PDFDocument } from 'pdf-lib';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { ledgerDemo } from '../../src/web/ledger-demo';
import { expect, noOverflow, test } from './browser';
import { download } from './downloads';
import { auditPage } from './m10-accessibility';

const base = normalizeBasePath(process.env.VITE_BASE);
const arabicPath = base + 'ar/pdf-mail-merge' + (base === '/' ? '' : '/');
const sha = (value: Uint8Array) => createHash('sha256').update(value).digest('hex');
const filenames = {
  pdf: 'master-custody-index.pdf', csv: 'master-custody-register.csv',
  xlsx: 'master-custody-register.xlsx', audit: 'master-custody-audit.json',
};
const labels = {
  en: {
    disclosure: 'Consolidate Batches', picker: 'Choose custody manifests (.json)',
    demo: 'Synthetic 3-Batch Semester Archive Demo', synthetic: 'Viewing synthetic receipts',
    checked: 'Receipt structure checked', scope: /unsigned receipts do not verify the issuer or the PDF files/,
    blocked: 'Downloads on hold', strict: 'Block cross-batch record duplicates', same: 'Require the same template',
    findings: ['Duplicate record across batches', 'Template fingerprints differ', 'Redacted and unredacted batches mixed'],
    files: { pdf: 'Master Index PDF (.pdf)', csv: 'Master CSV (.csv)', xlsx: 'Master XLSX (.xlsx)', audit: 'Master Audit JSON (.json)' },
  },
  ar: {
    disclosure: 'دمج بيانات حيازة الدفعات', picker: 'اختر بيانات الحيازة (.json)',
    demo: 'جرّب أرشيف فصل دراسي اصطناعي من ثلاث دفعات', synthetic: 'البيانات المعروضة اصطناعية',
    checked: 'اكتمل فحص بنية بيانات الحيازة', scope: /البيانات غير موقّعة، ولا يتحقّق الفحص من هوية الجهة المصدرة أو من ملفات المستندات نفسها/,
    blocked: 'التنزيل معلّق', strict: 'امنع التنزيل عند تكرار السجلات بين الدفعات', same: 'اشترط استخدام القالب نفسه',
    findings: ['سجل مكرّر بين الدفعات', 'اختلاف بصمات القوالب', 'دفعات محجوبة جزئيًا وأخرى غير محجوبة'],
    files: { pdf: 'فهرس الأرشيف الموحّد (.pdf)', csv: 'السجل الموحّد (.csv)', xlsx: 'السجل الموحّد (.xlsx)', audit: 'تقرير التدقيق الموحّد (.json)' },
  },
};

function heavyAssets(paths: string[]) {
  return paths.filter(path => {
    // CSS on the Arabic guide already uses local display fonts. Track the PDF engine and embedding chunks.
    const chunk = /\/assets\/(.+)-[\w-]{8}\.m?js$/.exec(path)?.[1] ?? '';
    return /\.(?:pdf|wasm)$/.test(path) || /^(?:pdf|ledger-exports)|(?:^|[-.])(?:fontkit|fonts|harfbuzz|shaping|qr)(?:[-.]|$)/i.test(chunk);
  });
}

async function openLedger(page: Page, copy: typeof labels.en) {
  const verify = page.getByTestId('mode-verify');
  await verify.focus();
  await page.keyboard.press('Enter');
  await expect(verify).toHaveAttribute('aria-pressed', 'true');
  const summary = page.locator('summary').filter({ hasText: copy.disclosure });
  await expect(summary).toHaveAccessibleName(copy.disclosure);
  await expect(page.getByTestId('ledger-panel')).toHaveCount(0);
  return summary;
}

async function capture(page: Page, info: TestInfo, locale: 'en' | 'ar') {
  const dir = process.env.ARABIFORM_M35_SCREENSHOT_DIR;
  if (!dir || base !== '/' || info.project.name === 'mobile' && locale === 'en') return;
  const filename = info.project.name === 'mobile' ? 'mobile-m35-ledger.png' : `desktop-m35-ledger-${locale}.png`;
  await mkdir(dir, { recursive: true });
  await page.evaluate(async mobile => {
    await document.fonts.ready;
    const status = document.querySelector('[data-testid="ledger-status"]')!.getBoundingClientRect();
    const heading = document.querySelector('#ledger-heading')!.getBoundingClientRect();
    const downloads = document.querySelector('.ledger-downloads')!.getBoundingClientRect();
    const top = mobile ? status.top - 12 : Math.max(heading.top - 12, downloads.bottom - window.innerHeight + 20);
    window.scrollBy({ top, behavior: 'instant' });
  }, info.project.name === 'mobile');
  await page.screenshot({ path: join(dir, filename), animations: 'disabled' });
}

for (const locale of ['en', 'ar'] as const) {
  const copy = labels[locale];
  const arabic = locale === 'ar';
  test(`M35 ${locale} opens the lazy ledger by keyboard, checks the demo, and downloads matching master artifacts`, async ({ page, traffic }, info) => {
    const requests: string[] = [];
    page.context().on('request', request => requests.push(new URL(request.url()).pathname));
    await page.goto(arabic ? arabicPath : base + 'arabic-pdf-form-filler' + (base === '/' ? '' : '/'), { waitUntil: 'networkidle' });
    const cold = requests.slice();
    expect(cold.filter(path => /\.m?js$/.test(path))).toEqual([expect.stringMatching(/\/assets\/index-[\w-]+\.js$/)]);
    expect(heavyAssets(cold)).toEqual([]);
    expect(traffic.workers).toEqual([]);
    await expect(page.locator('html')).toHaveAttribute('dir', arabic ? 'rtl' : 'ltr');
    await expect(page.locator('.quick-goal button')).toHaveCount(6);

    const disclosure = await openLedger(page, copy);
    expect(requests.filter(path => /\/assets\/LedgerConsolidator-/.test(path))).toEqual([]);
    await page.getByTestId('verify-qr').focus();
    await page.keyboard.press('Tab');
    await expect(disclosure).toBeFocused();
    await page.keyboard.press('Space');
    const panel = page.getByRole('region', { name: copy.disclosure });
    const picker = panel.getByLabel(copy.picker, { exact: true });
    await expect(picker).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(picker).toBeFocused();
    await page.keyboard.press('Tab');
    const sample = panel.getByRole('button', { name: copy.demo, exact: true });
    await expect(sample).toBeFocused();
    const opened = requests.slice();
    expect(opened.some(path => /\/assets\/LedgerConsolidator-/.test(path))).toBe(true);
    expect(opened.some(path => /\/assets\/ledger-demo-/.test(path))).toBe(false);
    expect(heavyAssets(opened)).toEqual([]);

    const start = performance.now();
    if (arabic) await sample.press('Enter');
    else await sample.click();
    const status = panel.getByTestId('ledger-status');
    await expect(status).toHaveAttribute('data-state', 'ready');
    await expect(panel.locator('[data-code="TEMPLATE_HASH_DRIFT"]')).toBeVisible();
    const firstFindingsMs = Math.round(performance.now() - start);
    expect(firstFindingsMs).toBeLessThan(2_000);
    const inspected = requests.slice();
    expect(heavyAssets(inspected)).toEqual([]);
    expect(traffic.workers).toEqual([]);
    await expect(status).toContainText(copy.synthetic);
    await expect(status.getByText(copy.checked, { exact: false })).toHaveAttribute('data-tone', 'green');
    await expect(status).toContainText(/3.*6/);
    await expect(panel.getByText(copy.scope)).toBeVisible();
    await expect(panel.getByTestId('ledger-batch')).toHaveCount(3);
    for (const { name } of ledgerDemo()) await expect(panel.getByRole('rowheader').filter({ hasText: name })).toBeVisible();
    for (const heading of copy.findings) await expect(panel.getByRole('heading', { name: heading }).first()).toBeVisible();
    const duplicate = panel.locator('[data-code="CROSS_BATCH_RECORD_COLLISION"]').first();
    await expect(duplicate).toHaveAttribute('data-tone', 'red');
    await expect(duplicate).toHaveAttribute('data-severity', 'advisory');
    const witnesses = duplicate.locator('.ledger-witnesses li');
    await expect(witnesses).toHaveCount(2);
    await expect(witnesses.nth(0)).toContainText(/cohort-a-custody\.json.*1.*2.*00123\.pdf/);
    await expect(witnesses.nth(1)).toContainText(/makeup-b-custody\.json.*1.*3.*00123\.pdf/);
    for (const code of ['TEMPLATE_HASH_DRIFT', 'REDACTED_BATCH_MIXED']) {
      const advisory = panel.locator(`[data-code="${code}"]`);
      await expect(advisory).toHaveAttribute('data-tone', 'red');
      await expect(advisory).toHaveAttribute('data-severity', 'advisory');
      await expect(advisory.locator('.ledger-tag')).toHaveAttribute('data-tone', 'amber');
    }
    await expect(panel.locator('.ledger-digest[dir="ltr"]')).toHaveCount(3);
    await noOverflow(page);
    const contrast = await auditPage(page, 'workbench');
    await capture(page, info, locale);

    if (arabic) for (const name of Object.values(copy.files)) {
      const suffix = panel.getByRole('button', { name, exact: true }).locator('bdi[dir="ltr"]');
      const left = await suffix.evaluate(el => Array.from(el.textContent!, (_, index) => {
        const range = document.createRange();
        range.setStart(el.firstChild!, index);
        range.setEnd(el.firstChild!, index + 1);
        return range.getBoundingClientRect().left;
      }));
      expect(left.every((value, index) => index === 0 || value > left[index - 1]!)).toBe(true);
    }

    const out = info.outputPath('masters');
    const csv = await readFile(await download(page, copy.files.csv, out, filenames.csv));
    const xlsx = await readFile(await download(page, copy.files.xlsx, out, filenames.xlsx));
    const registers = requests.slice();
    expect(heavyAssets(registers)).toEqual([]);
    const audit = JSON.parse(await readFile(await download(page, copy.files.audit, out, filenames.audit), 'utf8'));
    const pdf = await readFile(await download(page, copy.files.pdf, out, filenames.pdf));
    const outputs = requests.slice();
    expect(heavyAssets(outputs).some(path => /\/ledger-exports-/.test(path))).toBe(true);
    expect(heavyAssets(outputs).some(path => /\/fonts-/.test(path))).toBe(true);
    expect(requests.every(path => path.startsWith(base))).toBe(true);
    expect([...csv.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const parsed = Papa.parse<Record<string, string>>(csv.toString('utf8'), { header: true, skipEmptyLines: true });
    expect(parsed.errors).toEqual([]);
    expect(parsed.data).toHaveLength(6);
    expect(parsed.data.filter(row => Object.values(row).includes('00123.pdf'))).toHaveLength(2);
    const workbook = unzipSync(xlsx);
    const cellXml = new TextDecoder().decode(workbook['xl/worksheets/sheet1.xml']);
    expect(cellXml).toMatch(/inlineStr/);
    expect(cellXml).toContain('00123.pdf');
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect((await PDFDocument.load(pdf)).getPageCount()).toBeGreaterThan(0);
    expect(audit).toMatchObject({ kind: 'arabiform-master-custody-audit', unsigned: true,
      recordCollisionScope: 'individual-record-outputs', recordCount: 6 });
    expect(audit.batches).toHaveLength(3);
    for (const source of ledgerDemo()) expect(audit.batches).toContainEqual(expect.objectContaining({ name: source.name, sha256: sha(source.bytes) }));
    for (const [kind, bytes] of Object.entries({ pdf, csv, xlsx })) {
      expect(audit.artifacts[kind]).toEqual({ filename: filenames[kind as 'pdf' | 'csv' | 'xlsx'], sha256: sha(bytes), bytes: bytes.length });
    }

    const strict = panel.getByRole('checkbox', { name: copy.strict, exact: true });
    await strict.focus();
    await page.keyboard.press('Space');
    await expect(status).toHaveAttribute('data-state', 'blocked');
    await expect(status).toContainText(copy.blocked);
    await expect(duplicate).toHaveAttribute('data-severity', 'blocking');
    await expect(panel.getByRole('button', { name: copy.files.pdf, exact: true })).toHaveCount(0);
    await strict.uncheck();
    const same = panel.getByRole('checkbox', { name: copy.same, exact: true });
    await same.check();
    await expect(status).toHaveAttribute('data-state', 'blocked');
    await expect(panel.locator('[data-code="TEMPLATE_HASH_DRIFT"]')).toHaveAttribute('data-severity', 'blocking');
    await expect(panel.getByRole('button', { name: copy.files.audit, exact: true })).toHaveCount(0);
    await same.uncheck();
    await expect(status).toHaveAttribute('data-state', 'ready');
    await expect(panel.getByRole('button', { name: copy.files.audit, exact: true })).toBeEnabled();
    await noOverflow(page);
    await writeFile(info.outputPath('ledger.json'), JSON.stringify({ firstFindingsMs, cold, opened, inspected, registers, outputs, contrast, artifacts: audit.artifacts }, null, 2));
  });
}

test('M35 drops same-named originals, blocks duplicate and invalid receipts, and discards an in-flight download', async ({ page }, info) => {
  await page.goto(base + 'arabic-pdf-form-filler' + (base === '/' ? '' : '/'));
  await (await openLedger(page, labels.en)).click();
  const panel = page.getByTestId('ledger-panel');
  const picker = panel.getByTestId('ledger-manifests');
  const status = panel.getByTestId('ledger-status');
  const csv = panel.getByRole('button', { name: labels.en.files.csv, exact: true });
  const name = 'custody-manifest.json';
  const sources = [2, 17].map((row, index) => JSON.stringify({
    version: 1, templateSha256: 'a'.repeat(64), rosterSha256: String(index + 1).repeat(64),
    entries: [{ filename: index === 0 ? '00123.pdf' : '00007.pdf', bytes: 200, sha256: String(index + 3).repeat(64) }],
    exportScope: 'selected-subset', selectedRowNumbers: [row],
  }));
  const file = (text: string) => ({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
  const transfer = await page.evaluateHandle(({ sources, name }) => {
    const data = new DataTransfer();
    for (const text of sources) data.items.add(new File([text], name, { type: 'application/json' }));
    return data;
  }, { sources, name });
  await panel.getByTestId('ledger-drop').dispatchEvent('drop', { dataTransfer: transfer });
  await transfer.dispose();
  await expect(status).toHaveAttribute('data-state', 'ready');
  await expect(status).toContainText('Batches: 2 · Records: 2');
  await expect(panel.getByRole('rowheader').filter({ hasText: name })).toHaveCount(2);
  for (const index of [1, 2]) await expect(panel.locator(`[data-batch-index="${index}"]`)).toContainText(`Batch ${index}`);
  await expect(panel.getByText('No cross-batch conflicts found in these receipts.', { exact: true })).toBeVisible();
  await noOverflow(page);

  let release!: () => void;
  let requested!: () => void;
  const hold = new Promise<void>(resolve => { release = resolve; });
  const starting = new Promise<void>(resolve => { requested = resolve; });
  await page.route(/\/assets\/ledger-registers-[\w-]+\.js$/, async route => {
    requested();
    await hold;
    await route.continue();
  });
  const unexpected: string[] = [];
  page.on('download', d => unexpected.push(d.suggestedFilename()));
  try {
    await csv.click();
    await starting;
    await expect(panel.getByText('Preparing download…')).toBeVisible();
    await picker.setInputFiles([file(sources[0]!), file(sources[0]!)]);
    await expect(status).toHaveAttribute('data-state', 'blocked');
    const duplicate = panel.locator('[data-code="DUPLICATE_BATCH_DIGEST"]');
    await expect(duplicate).toHaveAttribute('data-severity', 'blocking');
    await expect(duplicate.getByText(/Batch 1.*custody-manifest\.json/)).toBeVisible();
    await expect(duplicate.getByText(/Batch 2.*custody-manifest\.json/)).toBeVisible();
    await expect(csv).toHaveCount(0);
  } finally {
    release();
  }
  await picker.setInputFiles([file(sources[0]!), file('{')]);
  await expect(status).toHaveAttribute('data-state', 'blocked');
  await expect(panel.locator('[data-code="INVALID_MANIFEST"]')).toBeVisible();
  await expect(csv).toHaveCount(0);
  await picker.setInputFiles(file(sources[0]!));
  await expect(status).toContainText('Selected files: 1. Choose 2–12 receipts together.');
  await picker.setInputFiles(Array.from({ length: 13 }, () => file(sources[0]!)));
  await expect(status).toContainText('Selected files: 13. Choose 2–12 receipts together.');
  await expect(csv).toHaveCount(0);
  await expect(panel.getByText('Preparing download…')).toHaveCount(0);
  expect(unexpected).toEqual([]);
  await picker.setInputFiles(sources.map(file));
  await expect(status).toHaveAttribute('data-state', 'ready');
  const recovered = await readFile(await download(page, labels.en.files.csv, info.outputPath('recovered'), filenames.csv));
  expect(recovered.toString('utf8')).toMatch(/00123\.pdf/);
  expect(unexpected).toEqual([filenames.csv]);
  await noOverflow(page);
});
