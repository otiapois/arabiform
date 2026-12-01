import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Locator } from '@playwright/test';
import { unzipSync } from 'fflate';
import Papa from 'papaparse';
import { PDFDocument } from 'pdf-lib';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { expect, golden, noOverflow, test } from './browser';
import { download } from './downloads';
import { auditPage } from './m10-accessibility';

const base = normalizeBasePath(process.env.VITE_BASE);
const source = [
  { ID: '00123', Name: 'ليلى', Department: 'CON' },
  { ID: '00123', Name: 'ليلى', Department: 'CON' },
  { ID: '00891', Name: 'Noor', Department: 'Ops/الرياض\u202e:' },
  { ID: '00007', Name: 'علي', Department: 'الرياض' },
  { ID: '00042', Name: 'Omar', Department: 'North...' },
  { ID: '00068', Name: 'Mona', Department: 'con' },
];
const labels = {
  en: {
    studio: 'Archive Path & Filename Preview', zip: 'Download Clean PDFs (.zip)',
    custody: 'Download Custody Manifest (.json)', merged: 'Download Merged Printable PDF',
    audit: 'Download Preflight Audit (.json)', preset: 'Export mapping preset', draft: 'Save Draft (.json)',
  },
  ar: {
    studio: 'معاينة مسارات الأرشيف وأسماء الملفات', zip: 'نزّل ملفات PDF الجاهزة (ZIP)',
    custody: 'نزّل بيان سلسلة الحيازة (.json)', merged: 'نزّل ملف PDF مدمجًا للطباعة',
    audit: 'نزّل تقرير الفحص (JSON)', preset: 'صدّر إعدادات الربط', draft: 'احفظ المسودة (.json)',
  },
};

async function pathBounds(panel: Locator) {
  const bounds = await panel.evaluate(element => {
    const { left, right } = element.getBoundingClientRect();
    return [...element.querySelectorAll('.archive-path-list .filename')].map(path => {
      const range = document.createRange();
      range.selectNodeContents(path);
      const pathBounds = range.getBoundingClientRect();
      return { left: pathBounds.left - left, right: right - pathBounds.right };
    });
  });
  expect(bounds.length).toBeGreaterThan(0);
  expect(bounds.every(({ left, right }) => left >= 0 && right >= 0)).toBe(true);
  return bounds;
}

for (const lang of ['en', 'ar'] as const) {
  test(`M32 ${lang} loads the path studio on request and matches real archives, custody and audit`, async ({ page, traffic }, info) => {
    const copy = labels[lang];
    const route = lang === 'ar' ? base + 'ar/pdf-mail-merge' + (base === '/' ? '' : '/') : base + 'arabic-pdf-form-filler' + (base === '/' ? '' : '/');
    const requests: string[] = [];
    page.context().on('request', request => requests.push(new URL(request.url()).pathname));
    await page.goto(route, { waitUntil: 'networkidle' });
    const idle = [...requests];
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    expect(idle.filter(path => /\.m?js$/i.test(path))).toEqual([expect.stringMatching(/^\/.*assets\/index-[\w-]+\.js$/)]);
    expect(idle.filter(path => /\.(?:pdf|wasm)$|\/assets\/[^/]*(?:pdf|qr|font|harfbuzz|archive-path)/i.test(path))).toEqual([]);
    expect(traffic.workers).toEqual([]);
    await noOverflow(page);

    await page.getByTestId('pdf-upload').setInputFiles(golden('template.pdf'));
    const localDate = await page.evaluate(() => new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()));
    await page.getByTestId('roster-upload').setInputFiles({
      name: 'Synthetic archive roster.csv', mimeType: 'text/csv',
      buffer: Buffer.from(Papa.unparse(source) + '\r\n'),
    });
    await expect(page.getByTestId('ready-count')).toHaveText('6');
    const legacy = await download(page, copy.zip, info.outputPath('legacy'), 'arabiform-clean.zip');
    const legacyPaths = Object.keys(unzipSync(await readFile(legacy)));
    expect(legacyPaths).toHaveLength(6);
    expect(legacyPaths.every(path => !path.includes('/'))).toBe(true);
    expect(requests.some(path => /\/assets\/(?:ArchivePath|path-planner)/.test(path))).toBe(false);

    const panel = page.getByTestId('archive-path-studio');
    const summary = panel.getByText(copy.studio, { exact: true });
    await summary.focus();
    await page.keyboard.press('Enter');
    const enable = page.getByTestId('archive-path-enabled');
    await expect(enable).toBeVisible();
    await expect(enable).not.toBeChecked();
    await enable.check();
    const folder = page.getByTestId('archive-folder-pattern');
    const mode = page.getByTestId('archive-filename-mode');
    await panel.getByRole('button', { name: '{{Department}}', exact: true }).click();
    await panel.getByRole('button', { name: '[[@TODAY_ISO]]', exact: true }).click();
    await expect(folder).toHaveValue('{{Department}}/[[@TODAY_ISO]]');
    await expect(panel.getByRole('button', { name: '{{ID}}', exact: true })).toBeVisible();
    await page.locator('.pattern-input').fill('{{ID}}_{{Name}}.pdf');
    const previews = panel.getByTestId('archive-preview-path');
    await expect(previews).toHaveCount(5);
    await expect(previews.nth(1)).toHaveText(/00123_.*_02\.pdf$/);
    const [first, duplicate, third, fourth, fifth] = await previews.allTextContents();
    expect(first).toBe(`_CON/${localDate}/00123_ليلى.pdf`);
    expect(third).toMatch(/^[^/]*الرياض[^/]*\/\d{4}-\d{2}-\d{2}\/00891_Noor\.pdf$/);
    expect(fourth).toMatch(/^الرياض\/.*\/00007_علي\.pdf$/);
    expect(fifth).toMatch(/^North\/.*\/00042_Omar\.pdf$/);
    const preview = [first!, duplicate!, third!, fourth!, fifth!];
    expect(preview.every(path => !/[<>:"\\|?*\u202e]/u.test(path) && path.length <= 180)).toBe(true);
    await expect(panel.getByTestId('archive-adjustment-count')).toHaveAttribute('data-count', '5');
    const suffix = panel.locator('bdi[dir="ltr"] .filename-extension').first();
    await expect(suffix).toHaveText('.pdf');
    const suffixLefts = await suffix.evaluate(element => {
      const text = element.firstChild!;
      return Array.from(text.textContent!, (_, index) => {
        const range = document.createRange();
        range.setStart(text, index);
        range.setEnd(text, index + 1);
        return range.getBoundingClientRect().left;
      });
    });
    expect(suffixLefts).toEqual([...new Set(suffixLefts)].sort((a, b) => a - b));
    const bounds = await pathBounds(panel);
    expect(requests.some(path => /\/assets\/ArchivePathStudio-[\w-]+\.js$/.test(path))).toBe(true);
    expect(requests.some(path => /\/assets\/path-planner-[\w-]+\.js$/.test(path))).toBe(true);
    await noOverflow(page);

    const screenDir = process.env.ARABIFORM_M32_SCREENSHOT_DIR;
    if (base === '/' && screenDir && (info.project.name === 'desktop' || lang === 'ar')) {
      await mkdir(screenDir, { recursive: true });
      await panel.evaluate(async element => {
        await document.fonts.ready;
        element.scrollIntoView({ block: 'start', behavior: 'instant' });
        window.scrollBy({ top: -12, behavior: 'instant' });
      });
      const filename = info.project.name === 'desktop' ? `desktop-m32-path-studio-${lang}.png` : 'mobile-m32-path-studio.png';
      await page.screenshot({ path: join(screenDir, filename), animations: 'disabled' });
    }
    const contrast = await auditPage(page, 'workbench');

    const plannedOnly = JSON.parse(await readFile(await download(page, copy.custody, info.outputPath('planned'), 'arabiform-custody-manifest.json'), 'utf8'));
    expect(plannedOnly.entries).toBeUndefined();
    expect(plannedOnly.plannedArchivePaths.slice(0, 5)).toEqual(preview.map((path, index) => ({ rowNumber: index + 1, path })));
    const zip = await download(page, copy.zip, info.outputPath('nested'), 'arabiform-clean.zip');
    const members = unzipSync(await readFile(zip));
    const memberPaths = Object.keys(members);
    expect(memberPaths).toHaveLength(6);
    expect(memberPaths.slice(0, 5)).toEqual(preview);
    expect(memberPaths[5]).toBe(`_con_02/${localDate}/00068_Mona.pdf`);
    for (const [index, path] of memberPaths.entries()) {
      const pdf = await PDFDocument.load(members[path]!);
      expect(pdf.getForm().getTextField('ID').getText()).toBe(source[index]!.ID);
      expect(pdf.getForm().getTextField('Name').getText()).toBe(source[index]!.Name);
    }
    const custody = JSON.parse(await readFile(await download(page, copy.custody, info.outputPath('nested'), 'arabiform-custody-manifest.json'), 'utf8'));
    expect(custody.plannedArchivePaths).toEqual(memberPaths.map((path, index) => ({ rowNumber: index + 1, path })));
    expect(custody.pathSanitizations).toEqual(expect.arrayContaining([
      { rowNumber: 1, path: first, reasons: expect.arrayContaining(['reserved-name']) },
      { rowNumber: 2, path: duplicate, reasons: expect.arrayContaining(['collision-dedup']) },
      { rowNumber: 3, path: third, reasons: expect.arrayContaining(['sanitized']) },
    ]));
    expect(custody.entries.map(({ zipPath, bytes, sha256 }: { zipPath: string; bytes: number; sha256: string }) =>
      [zipPath, bytes, sha256])).toEqual(memberPaths.map(path => [
      path, members[path]!.length, createHash('sha256').update(members[path]!).digest('hex'),
    ]));
    const audit = JSON.parse(await readFile(await download(page, copy.audit, info.outputPath('nested'), 'arabiform-preflight.json'), 'utf8'));
    expect(audit.map(({ zipPath }: { zipPath: string }) => zipPath)).toEqual(memberPaths);
    expect(audit[1].pathSanitizations).toContain('collision-dedup');
    await expect(page.getByTestId('queue-row').nth(1).locator('.filename')).toHaveText(duplicate!);

    if (info.project.name === 'desktop' && lang === 'en') {
      const auditCsv = await readFile(await download(page, 'Download Preflight Audit (.csv)', info.outputPath('nested'), 'arabiform-preflight.csv'), 'utf8');
      const auditedRows = Papa.parse<{ zipPath: string; pathSanitizations: string }>(auditCsv, { header: true, skipEmptyLines: true });
      expect(auditedRows.errors).toEqual([]);
      expect(auditedRows.data.map(({ zipPath }) => zipPath)).toEqual(memberPaths);
      expect(JSON.parse(auditedRows.data[1]!.pathSanitizations)).toContain('collision-dedup');
      const selected = page.getByTestId('queue-row-select').nth(1);
      await selected.check();
      await expect(previews).toHaveText([duplicate!]);
      await expect(panel.getByTestId('archive-adjustment-count')).toHaveAttribute('data-count', '1');
      await page.getByTestId('clear-selection').click();
      await expect(previews).toHaveCount(0);
      await expect(page.getByTestId('download-zip')).toBeDisabled();
      await selected.check();
      await expect(previews).toHaveText([duplicate!]);
      await page.getByTestId('flatten-zip').check();
      const printable = unzipSync(await readFile(await download(page, copy.zip, info.outputPath('flattened'), 'arabiform-clean.zip')));
      expect(Object.keys(printable)).toEqual([duplicate]);
      const flat = await PDFDocument.load(printable[duplicate!]!);
      expect(flat.getPageCount()).toBe(1);
      expect(flat.getForm().getFields()).toHaveLength(0);
      const printReceipt = JSON.parse(await readFile(await download(page, copy.custody, info.outputPath('flattened'), 'arabiform-custody-manifest.json'), 'utf8'));
      expect(printReceipt.plannedArchivePaths).toEqual([{ rowNumber: 2, path: duplicate }]);
      expect(printReceipt.entries[0].sha256).toBe(createHash('sha256').update(printable[duplicate!]!).digest('hex'));
      await page.getByTestId('use-all-ready').click();
    }

    await mode.selectOption('ascii-safe');
    await expect(previews.nth(0)).not.toHaveText(first!);
    const ascii = await previews.allTextContents();
    expect(ascii.every(path => /^[\x20-\x7e]+$/.test(path))).toBe(true);
    await expect(page.getByTestId('group-by-column')).toBeDisabled();
    const presetPath = await download(page, copy.preset, info.outputPath('settings'), 'arabiform-mapping-preset.json');
    const settings = { folderPattern: '{{Department}}/[[@TODAY_ISO]]', filenameMode: 'ascii-safe' };
    expect(JSON.parse(await readFile(presetPath, 'utf8'))).toMatchObject({ version: 16, archivePathSettings: settings });
    const draftPath = await download(page, copy.draft, info.outputPath('settings'), 'arabiform-batch-draft.json');
    expect(JSON.parse(await readFile(draftPath, 'utf8')).settings).toMatchObject({ version: 16, archivePathSettings: settings });

    await page.locator('.pattern-input').fill('{{ID}}-' + 'X'.repeat(240) + '.pdf');
    await expect(previews.nth(0)).toHaveText(/\/00123-X{100,}\.pdf$/);
    expect((await previews.nth(0).textContent())!.length).toBe(180);
    const longBounds = await pathBounds(panel);
    await noOverflow(page);
    await folder.fill('archive/../{{Department}}');
    await expect(panel.getByRole('alert')).toBeVisible();
    await expect(previews).toHaveCount(0);
    await expect(page.getByTestId('download-zip')).toBeDisabled();
    await expect(page.getByRole('button', { name: copy.merged, exact: true })).toBeDisabled();
    await expect(page.getByTestId('preset-download')).toBeDisabled();
    await expect(page.getByTestId('custody-download')).toBeDisabled();
    await page.getByTestId('preset-upload').setInputFiles(presetPath);
    await expect(folder).toHaveValue(settings.folderPattern);
    await expect(mode).toHaveValue(settings.filenameMode);
    await expect(previews).toHaveText(ascii);
    if (info.project.name === 'desktop' && lang === 'en') {
      await folder.fill('Temporary');
      await page.getByTestId('draft-upload').setInputFiles(draftPath);
      await expect(folder).toHaveValue(settings.folderPattern);
      await expect(previews).toHaveText(ascii);
      await folder.fill('{{Unknown}}');
      await expect(panel.getByRole('alert')).toContainText('missing from this roster');
      await expect(page.getByTestId('download-zip')).toBeDisabled();
      await folder.fill('{{Name}}');
      await expect(previews).toHaveCount(5);
      await page.getByTestId('redacted-review-toggle').click();
      await page.locator('[data-mask-field="Name"]').selectOption('full-mask');
      await expect(panel.getByRole('alert')).toContainText('protected column');
      await expect(previews).toHaveCount(0);
      await expect(page.getByTestId('download-zip')).toBeDisabled();
      await folder.fill('{{Department}}');
      await expect(previews.nth(0)).toHaveText('_CON/row-0001.pdf');
      expect((await previews.allTextContents()).every(path => /\/row-\d{4}\.pdf$/.test(path))).toBe(true);
      await page.getByTestId('flatten-zip').uncheck();
      const review = unzipSync(await readFile(await download(page, copy.zip, info.outputPath('review'), 'arabiform-clean.zip')));
      const reviewedPdf = await PDFDocument.load(review['_CON/row-0001.pdf']!);
      expect(reviewedPdf.getForm().getTextField('Name').getText()).toBe('****');
      await enable.uncheck();
      await page.getByTestId('group-by-column').selectOption('Department');
      await expect(enable).toBeDisabled();
      await expect(page.getByTestId('download-split')).toBeVisible();
      await page.getByTestId('group-by-column').selectOption('');
      await page.getByTestId('roster-upload').setInputFiles({
        name: 'Synthetic dated roster.csv', mimeType: 'text/csv',
        buffer: Buffer.from(Papa.unparse(source.map(row => ({ ...row, Date: '2025-02-03' }))) + '\r\n'),
      });
      await expect(page.getByTestId('ready-count')).toHaveText('6');
      await enable.check();
      await panel.getByRole('button', { name: '{{Date}}', exact: true }).click();
      await expect(folder).toHaveValue('{{Date}}');
      await expect(previews.nth(0)).toHaveText(/^2025-02-03\/.+\.pdf$/);
    }
    await noOverflow(page);
    await writeFile(info.outputPath('archive.json'), JSON.stringify({ idle, requests, memberPaths, custody, contrast, bounds, longBounds, suffixLefts }, null, 2));
  });
}
