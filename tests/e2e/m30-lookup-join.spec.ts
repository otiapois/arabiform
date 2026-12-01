import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Locator, Page, TestInfo } from '@playwright/test';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { expect, noOverflow, test } from './browser';
import { auditPage } from './m10-accessibility';

const xlsxType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

function workbook(sheets: readonly { name: string; rows: readonly (readonly [number, ...string[]])[]; hidden?: true }[]) {
  const spreadsheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const pkg = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const files: Record<string, string> = {
    '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${spreadsheet}" xmlns:r="${rel}"><sheets>${sheets.map(({ name, hidden }, i) => `<sheet name="${name}" sheetId="${i + 1}" r:id="rId${i + 1}"${hidden ? ' state="hidden"' : ''}/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${pkg}">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`,
  };
  for (const [{ rows }, i] of sheets.map((sheet, index) => [sheet, index + 1] as const)) {
    files[`xl/worksheets/sheet${i}.xml`] = `<worksheet xmlns="${spreadsheet}"><sheetData>${rows.map(([row, ...values]) =>
      `<row r="${row}">${values.map((value, column) => `<c r="${String.fromCharCode(65 + column)}${row}" t="inlineStr"><is><t>${value}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
  }
  return Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([path, source]) => [path, strToU8(source)]))));
}

async function save(page: Page, control: Locator, info: TestInfo, name: string) {
  const [download] = await Promise.all([page.waitForEvent('download'), control.click()]);
  expect(download.suggestedFilename()).toBe(name);
  await mkdir(info.outputDir, { recursive: true });
  const path = info.outputPath(name);
  await download.saveAs(path);
  expect(await download.failure()).toBeNull();
  return readFile(path);
}

async function capture(page: Page, info: TestInfo, arabic: boolean) {
  const directory = process.env.ARABIFORM_M30_SCREENSHOT_DIR;
  const mobile = info.project.name === 'mobile';
  if (!directory || (mobile && !arabic)) return;
  const name = mobile ? 'mobile-m30-lookup-join.png' : `desktop-m30-lookup-join-${arabic ? 'ar' : 'en'}.png`;
  await page.getByTestId('lookup-join-toggle').evaluate(async (element, mobile) => {
    await document.fonts.ready;
    element.scrollIntoView({ block: 'start', behavior: 'instant' });
    window.scrollBy({ top: mobile ? -24 : -80, behavior: 'instant' });
    await new Promise<void>((ready) => requestAnimationFrame(() => requestAnimationFrame(() => ready())));
  }, mobile);
  for (const id of ['lookup-primary-key', 'lookup-table-key', 'lookup-match-rate']) {
    await expect(page.getByTestId(id)).toBeInViewport({ ratio: 1 });
  }
  if (!mobile) for (const name of ['Department', 'Signatory']) {
    await expect(page.locator(`select[data-pdf-field="${name}"]`)).toBeInViewport({ ratio: 1 });
  }
  await mkdir(directory, { recursive: true });
  await page.screenshot({ path: join(directory, name), animations: 'disabled' });
}

for (const lang of ['en', 'ar'] as const) {
  const arabic = lang === 'ar';
  const route = arabic ? '/ar/pdf-mail-merge' : '/arabic-pdf-form-filler';
  const label = arabic ? 'إرفاق جدول البحث (CSV/XLSX)' : 'Attach lookup table (CSV/XLSX)';
  const demo = arabic ? 'نموذج اصطناعي ثنائي اللغة للموظفين والأقسام' : 'Synthetic Bilingual HR Employees + Departments Lookup Demo';

  test(`M30 ${lang} preserves idle loading and renders the exact synthetic CSV join in real downloaded PDFs`, async ({ page, traffic }, info) => {
    const scripts: string[] = [];
    page.context().on('request', (request) => {
      const path = new URL(request.url()).pathname;
      if (/\.m?js$/i.test(path)) scripts.push(path);
    });
    await page.goto(route, { waitUntil: 'networkidle' });
    await expect(page).toHaveTitle(arabic ? 'دمج بيانات CSV وExcel في نماذج PDF | ArabiForm' : 'Arabic PDF Form Filler from CSV or Excel | ArabiForm');
    await expect(page.locator('html')).toHaveAttribute('dir', arabic ? 'rtl' : 'ltr');
    expect(scripts).toEqual([expect.stringMatching(/^\/assets\/index-[\w-]+\.js$/)]);
    expect(traffic.workers).toEqual([]);
    const disclosure = page.getByTestId('lookup-join-toggle');
    await expect(disclosure).toHaveAccessibleName(label);
    if (arabic) await expect(disclosure.locator('bdi[dir="ltr"]')).toHaveText('(CSV/XLSX)');
    await disclosure.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: demo })).toBeVisible();
    expect(scripts.some((path) => path.includes('LookupJoinDrawer-'))).toBe(true);
    expect(scripts.filter((path) => /lookup-demo|lookup-source|pdf|qr|font/i.test(path))).toEqual([]);
    expect(traffic.workers).toEqual([]);
    await page.getByRole('button', { name: demo }).click();
    const primaryKey = page.getByTestId('lookup-primary-key'), lookupKey = page.getByTestId('lookup-table-key');
    await expect(primaryKey).toHaveAccessibleName(arabic ? 'مفتاح الجدول الأساسي' : 'Primary Key');
    await expect(lookupKey).toHaveAccessibleName(arabic ? 'مفتاح جدول البحث' : 'Lookup Key');
    await expect(primaryKey).toHaveValue('DeptCode');
    await expect(lookupKey).toHaveValue('Code');
    const match = page.getByTestId('lookup-match-rate');
    await expect(match).toHaveAttribute('data-lookup-status', 'ready');
    await expect(match).toHaveAttribute('data-matched', '2');
    await expect(match).toContainText('(2/2)');
    await expect(page.getByTestId('ready-count')).toHaveText('2');
    await expect(page.getByTestId('pdf-canvas')).toHaveAttribute('data-rendered', 'true');
    await expect(page.getByTestId('draft-download')).toBeDisabled();
    await expect(page.getByTestId('draft-upload')).toBeDisabled();
    const department = page.locator('select[data-pdf-field="Department"]');
    await expect(department).toHaveValue('Lookup.Department');
    await expect(department.locator('optgroup').filter({ has: page.locator('option[value="Lookup.Department"]') }))
      .toHaveAttribute('label', arabic ? 'أعمدة جدول البحث (مرتبطة محليًا)' : 'Lookup columns (joined locally)');
    await expect(page.locator('select[data-pdf-field="Signatory"]')).toHaveValue('Lookup.Signatory');
    await noOverflow(page);
    const access = await auditPage(page, 'workbench');
    await mkdir(info.outputDir, { recursive: true });
    await writeFile(info.outputPath('accessibility.json'), JSON.stringify(access, null, 2));
    await capture(page, info, arabic);

    const archive = unzipSync(await save(page, page.getByTestId('download-zip'), info, 'arabiform-clean.zip'));
    const values = [
      ['00007', 'لَيْلَى نُور / Layla Nour', 'شُؤُون الموظفين / People', 'مَرْيَم حَسَن / Maryam Hasan'],
      ['00008', 'عُمَر مَنصور / Omar Mansour', 'العَمَلِيّات / Operations', 'يُوسُف سَعيد / Yusuf Said'],
    ];
    expect(Object.keys(archive)).toEqual(values.map(([id]) => id + '.pdf'));
    for (const [id, ...expected] of values) {
      const bytes = archive[id + '.pdf']!;
      const form = (await PDFDocument.load(bytes)).getForm();
      expect(['ID', 'Name', 'Department', 'Signatory'].map((name) => form.getTextField(name).getText())).toEqual([id, ...expected]);
    }
    const receipt = JSON.parse((await save(page, page.getByTestId('custody-download'), info, 'arabiform-custody-manifest.json')).toString());
    expect(receipt.lookupJoin).toMatchObject({ primaryKeyColumn: 'DeptCode', lookupKeyColumn: 'Code', unmatchedKeysCount: 0 });
    for (const { filename, sha256: digest } of receipt.entries) expect(digest).toBe(sha256(archive[filename]!));
  });

  test(`M30 ${lang} keeps XLSX sources separate, holds duplicate and unknown keys, and invalidates stale outputs`, async ({ page }, info) => {
    await page.goto(route);
    await page.getByTestId('lookup-join-toggle').click();
    await page.getByRole('button', { name: demo }).click();
    const download = page.getByTestId('download-zip'), custody = page.getByTestId('custody-download');
    const primaryKey = page.getByTestId('lookup-primary-key'), lookupKey = page.getByTestId('lookup-table-key');
    const match = page.getByTestId('lookup-match-rate'), policy = page.getByTestId('lookup-unmatched-policy');
    const department = page.locator('select[data-pdf-field="Department"]');
    await expect(download).toBeEnabled();

    const primary = workbook([
      { name: 'Decoy Employees', rows: [[1, 'ID', 'Name', 'DeptCode'], [2, '00000', 'Decoy', '7']] },
      { name: 'فريق الموظفين', rows: [[1, 'ID', 'Name', 'DeptCode'], [2, '00101', 'لَيْلَى نُور', '007'], [6, '00102', 'عُمَر مَنصور', 'UNKNOWN']] },
    ]);
    const secondary = workbook([
      { name: 'Duplicate', rows: [[1, 'Code', 'Department', 'Signatory'], [3, '007', 'مُكرّر', 'أحمد'], [8, '007', 'مُكرّر', 'يُوسُف']] },
      { name: 'الأقسام الرسمية', rows: [[1, 'Code', 'Department', 'Signatory'], [2, '007', 'شُؤُون / People', 'مَرْيَم / Maryam'], [5, '7', 'عمليات / Operations', 'يُوسُف / Yusuf']] },
      { name: 'Hidden', hidden: true, rows: [[1, 'Code', 'Department', 'Signatory'], [2, 'UNKNOWN', 'Hidden', 'Hidden']] },
    ]);
    await page.getByTestId('roster-upload').setInputFiles({ name: 'ملف الموظفين.xlsx', mimeType: xlsxType, buffer: primary });
    await page.getByTestId('worksheet').selectOption('فريق الموظفين');
    await expect(download).toBeDisabled();
    await expect(custody).toBeDisabled();
    await expect(department.locator('option[value="Lookup.Department"]')).toHaveCount(0);
    await page.getByTestId('lookup-upload').setInputFiles({ name: 'بيانات الأقسام.xlsx', mimeType: xlsxType, buffer: secondary });
    const lookupWorksheet = page.getByTestId('lookup-worksheet');
    await expect(lookupWorksheet).toHaveValue('Duplicate');
    await expect(lookupWorksheet.locator('option')).toHaveCount(2);
    await primaryKey.selectOption('DeptCode');
    await lookupKey.selectOption('Code');
    await expect(match).toHaveAttribute('data-lookup-status', 'blocked');
    const duplicate = page.locator('[data-lookup-issue="duplicate-lookup-key"]');
    await expect(duplicate).toContainText('007');
    await expect(duplicate).toContainText('3, 8');
    await policy.selectOption('allow-blank');
    await expect(download).toBeDisabled();
    await expect(custody).toBeDisabled();
    await expect(match).toHaveAttribute('data-lookup-status', 'blocked');

    await lookupWorksheet.selectOption('الأقسام الرسمية');
    await expect(page.getByTestId('worksheet')).toHaveValue('فريق الموظفين');
    await expect(lookupKey).toHaveValue('');
    await expect(match).toHaveCount(0);
    await lookupKey.selectOption('Code');
    await expect(policy).toHaveValue('block-unmatched');
    const unknown = page.locator('[data-lookup-issue="unmatched-primary-key"]');
    await expect(unknown).toContainText('UNKNOWN');
    await expect(unknown.locator('bdi[dir="ltr"]')).toHaveText('6');
    await expect(match).toHaveAttribute('data-matched', '1');
    await expect(match).toHaveAttribute('data-lookup-status', 'blocked');
    await expect(download).toBeDisabled();
    await expect(custody).toBeDisabled();
    await policy.selectOption('allow-blank');
    await expect(match).toHaveAttribute('data-lookup-status', 'ready');
    await expect(match).toContainText('(1/2)');
    await expect(download).toBeEnabled();
    await expect(department).toHaveValue('Lookup.Department');
    await noOverflow(page);

    const archive = unzipSync(await save(page, download, info, 'arabiform-clean.zip'));
    expect(Object.keys(archive)).toEqual(['00101.pdf', '00102.pdf']);
    const found = (await PDFDocument.load(archive['00101.pdf']!)).getForm();
    const blank = (await PDFDocument.load(archive['00102.pdf']!)).getForm();
    expect(found.getTextField('Department').getText()).toBe('شُؤُون / People');
    expect(found.getTextField('Signatory').getText()).toBe('مَرْيَم / Maryam');
    expect(blank.getTextField('Department').getText() ?? '').toBe('');
    expect(blank.getTextField('Signatory').getText() ?? '').toBe('');
    expect(blank.getTextField('ID').getText()).toBe('00102');
    const receipt = JSON.parse((await save(page, custody, info, 'arabiform-custody-manifest.json')).toString());
    const lookupJoin = { primaryKeyColumn: 'DeptCode', lookupKeyColumn: 'Code', unmatchedPolicy: 'allow-blank', trimWhitespace: false, unmatchedKeysCount: 1 };
    expect(receipt).toMatchObject({ rosterSha256: sha256(primary), lookupTableSha256: sha256(secondary),
      sheetName: 'فريق الموظفين', lookupSheetName: 'الأقسام الرسمية', lookupJoin, selectedRowNumbers: [1, 2] });
    expect(receipt.entries).toEqual(Object.entries(archive).map(([filename, bytes]) => ({ filename, sha256: sha256(bytes), bytes: bytes.byteLength })));
    const audit = page.getByRole('button', { name: arabic ? 'نزّل تقرير الفحص (JSON)' : 'Download Preflight Audit (.json)', exact: true });
    const auditData = JSON.parse((await save(page, audit, info, 'arabiform-preflight.json')).toString());
    expect(auditData.lookupJoin).toEqual(lookupJoin);
    expect(auditData.rows).toHaveLength(2);
    const csv = page.getByRole('button', { name: arabic ? 'نزّل تقرير الفحص (CSV)' : 'Download Preflight Audit (.csv)', exact: true });
    const csvLines = (await save(page, csv, info, 'arabiform-preflight.csv')).toString().trim().split(/\r?\n/);
    expect(csvLines[0]).toMatch(/,unmatchedKeysCount$/);
    expect(csvLines.slice(1)).toEqual([expect.stringMatching(/,1$/), expect.stringMatching(/,1$/)]);

    await page.getByTestId('lookup-upload').setInputFiles({ name: 'new lookup.csv', mimeType: 'text/csv', buffer: Buffer.from('Code,Other\n007,New\n') });
    await expect(primaryKey).toHaveValue('');
    await expect(lookupKey).toHaveValue('');
    await expect(download).toBeDisabled();
    await expect(custody).toBeDisabled();
    await expect(department.locator('option[value="Lookup.Department"]')).toHaveCount(0);
    await page.getByTestId('lookup-remove').click();
    await expect(download).toBeEnabled();
    await expect(page.getByTestId('draft-download')).toBeEnabled();
    await expect(department).toHaveValue('');
    const removed = JSON.parse((await save(page, custody, info, 'arabiform-custody-manifest.json')).toString());
    expect(removed).not.toHaveProperty('lookupTableSha256');
    expect(removed).not.toHaveProperty('entries');
    expect(removed.rosterSha256).toBe(sha256(primary));

    await page.getByTestId('roster-upload').setInputFiles({ name: 'key-only employees.csv', mimeType: 'text/csv',
      buffer: Buffer.from('Code\r\n007\r\n""\r\n7\r\n\r\n') });
    await page.locator('select[data-pdf-field="ID"]').selectOption('Code');
    await expect(page.getByTestId('total-count')).toHaveText('2');
    await page.getByTestId('queue-row').nth(1).locator('.row-link').click();
    await page.locator('button[aria-controls="edit-cells"]').click();
    const cell = page.getByTestId('roster-cell').filter({ visible: true }).and(page.locator('[data-roster-column="Code"]'));
    await expect(cell).toHaveValue('7');
    await cell.fill('007');
    await page.locator('button[aria-controls="edit-cells"]').click();
    await page.getByTestId('lookup-upload').setInputFiles({ name: 'key-only lookup.csv', mimeType: 'text/csv',
      buffer: Buffer.from('JoinCode,Department\n007,People\n') });
    await primaryKey.selectOption('Code');
    await lookupKey.selectOption('JoinCode');
    await expect(page.getByTestId('total-count')).toHaveText('3');
    await expect(match).toHaveAttribute('data-matched', '2');
    await expect(match).toHaveAttribute('data-lookup-status', 'blocked');
    await expect(unknown.locator('bdi[dir="ltr"]')).toHaveText('3');
    await expect(download).toBeDisabled();
    await page.getByTestId('lookup-remove').click();
    await expect(page.getByTestId('total-count')).toHaveText('2');
    await page.locator('button[aria-controls="edit-cells"]').click();
    await expect(cell).toHaveValue('007');
  });
}
