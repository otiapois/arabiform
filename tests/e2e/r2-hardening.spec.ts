import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import type { Page } from '@playwright/test';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { expect, noOverflow, test } from './browser';

const base = normalizeBasePath(process.env.VITE_BASE);

interface FileReadGate {
  started: boolean;
  release: () => void;
}

async function holdReplacementPdf(page: Page) {
  await page.addInitScript(() => {
    const original = File.prototype.arrayBuffer;
    let release!: () => void;
    const wait = new Promise<void>(resolve => { release = resolve; });
    const gate: FileReadGate = { started: false, release };
    (window as Window & { r2ReadGate?: FileReadGate }).r2ReadGate = gate;
    File.prototype.arrayBuffer = async function () {
      if (this.name === 'replacement.pdf') {
        gate.started = true;
        await wait;
      }
      return original.call(this);
    };
  });
}

async function formFile(name: string, fields: readonly string[], defaults: Readonly<Record<string, string>> = {}) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([460, 340]);
  const form = pdf.getForm();
  fields.forEach((field, index) => {
    const text = form.createTextField(field);
    text.addToPage(page, { x: 36, y: 265 - index * 56, width: 380, height: 32 });
    if (defaults[field] !== undefined) text.setText(defaults[field]);
  });
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()) };
}

const rosterFile = (name: string, data: string, mimeType = 'text/tab-separated-values') =>
  ({ name, mimeType, buffer: Buffer.from(data) });

async function openBatch(page: Page) {
  await page.goto(base + '?lang=en', { waitUntil: 'networkidle' });
  await page.getByTestId('p2-tab-batch').click();
}

async function downloadOnlyForm(page: Page) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('p2-batch-download-btn').click(),
  ]);
  expect(download.suggestedFilename()).toBe('arabiform-batch.zip');
  expect(await download.failure()).toBeNull();
  const files = unzipSync(await readFile((await download.path())!));
  const pdfs = Object.entries(files).filter(([name]) => name.endsWith('.pdf'));
  expect(pdfs).toHaveLength(1);
  return (await PDFDocument.load(pdfs[0]![1])).getForm();
}

test('R2 suspends previous batch downloads while a replacement is read and never reuses a rejected roster', async ({ page }, info) => {
  await holdReplacementPdf(page);
  await openBatch(page);
  const pdf = page.getByTestId('pdf-upload');
  const roster = page.getByTestId('roster-upload');
  const ready = page.getByTestId('p2-batch-download-btn');
  const actionable = page.locator('[data-testid="p2-batch-download-btn"]:enabled');

  await pdf.setInputFiles(await formFile('previous.pdf', ['ID', 'OldName']));
  await roster.setInputFiles(rosterFile('previous.tsv', 'ID\tOldName\r\n00001\tEarlier recipient\r\n'));
  await expect(ready).toBeEnabled();

  await pdf.setInputFiles(await formFile('replacement.pdf', ['ID', 'NewName']));
  await page.waitForFunction(() => (window as Window & { r2ReadGate?: FileReadGate }).r2ReadGate?.started);
  try {
    await expect(actionable).toHaveCount(0);
    await roster.setInputFiles(rosterFile('current.tsv', '\ufeffID\tNewName\r\n00123\t"New recipient"\r\n'));
    await expect(page.getByTestId('p2-batch-sheet-drop')).toContainText('current.tsv');
    await expect(actionable).toHaveCount(0);
  } finally {
    await page.evaluate(() => (window as Window & { r2ReadGate?: FileReadGate }).r2ReadGate?.release());
  }

  await expect(ready).toBeEnabled();
  await expect(page.getByTestId('p2-batch-pdf-drop')).toContainText('replacement.pdf');
  await expect(page.getByTestId('p2-batch-sheet-drop')).toContainText('current.tsv');
  const form = await downloadOnlyForm(page);
  expect(form.getTextField('ID').getText()).toBe('00123');
  expect(form.getTextField('NewName').getText()).toBe('New recipient');
  expect(form.getFieldMaybe('OldName')).toBeUndefined();

  await roster.setInputFiles(rosterFile('rejected.xls', 'Not an Excel workbook', 'application/vnd.ms-excel'));
  await expect(page.getByTestId('p2-batch-error')).toContainText('.xls');
  await pdf.setInputFiles(await formFile('third.pdf', ['ID', 'NewName']));
  await expect(page.getByTestId('p2-batch-pdf-drop')).toContainText('third.pdf');
  await expect(page.getByTestId('p2-batch-sheet-drop')).not.toContainText('current.tsv');
  await expect(actionable).toHaveCount(0);
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath('r2-replacement-guard.png'), animations: 'disabled' });
});

test('R2 an unrelated mapping edit leaves a suggested column awaiting explicit confirmation', async ({ page }) => {
  await openBatch(page);
  await page.getByTestId('pdf-upload').setInputFiles(await formFile('mapping.pdf', ['ID', 'Internal Label']));
  await page.getByTestId('roster-upload').setInputFiles(rosterFile('mapping.tsv',
    'ID\tDisplay Label\tOther ID\r\n00123\tCampus A\t00007\r\n'));

  const confirmation = page.getByTestId('p2-batch-confirm-mapping');
  const download = page.getByTestId('p2-batch-download-btn');
  await expect(confirmation).toBeVisible();
  await expect(page.getByTestId('p2-batch-map-Internal Label')).toHaveValue('Display Label');
  await expect(download).toBeDisabled();
  await page.getByTestId('p2-batch-map-ID').selectOption('Other ID');
  await expect(confirmation).toBeVisible();
  await expect(download).toBeDisabled();
  await confirmation.click();
  await expect(download).toBeEnabled();

  const form = await downloadOnlyForm(page);
  expect(form.getTextField('ID').getText()).toBe('00007');
  expect(form.getTextField('Internal Label').getText()).toBe('Campus A');
});

test('R2 reloading the same stamp works and a rejected replacement cannot restore the old image', async ({ page }) => {
  await page.goto(base + '?lang=en', { waitUntil: 'networkidle' });
  await page.getByTestId('p2-stamp-mode-image').click();
  const sample = page.getByTestId('p2-stamp-sample-ok');
  const status = page.getByTestId('p2-stamp-status');
  await sample.click();
  await expect(status).toHaveClass(/is-ok/);
  await sample.click();
  await expect(status).toHaveClass(/is-ok/);
  const controls = page.getByTestId('p2-stamp-controls');
  await controls.getByTestId('p2-stamp-file-input').setInputFiles({
    name: 'rejected.txt', mimeType: 'text/plain', buffer: Buffer.from('Synthetic unsupported stamp file'),
  });
  await expect(controls.getByRole('alert')).toBeVisible();
  const removeBackground = controls.getByTestId('p2-stamp-remove-bg');
  await removeBackground.setChecked(!(await removeBackground.isChecked()));
  await expect(status).toHaveText('No image yet. Upload one or try the sample.');
  await expect(page.getByTestId('p2-a4-stamp-img')).toHaveCount(0);

  const filenames: string[] = [];
  page.on('download', file => filenames.push(file.suggestedFilename()));
  await page.getByTestId('p2-download-pdf').click();
  await expect(page.getByTestId('p2-download-error')).toBeVisible();
  expect(filenames).toEqual([]);
});

test('R2 leaving Batch cancels an in-flight export and the accepted pair remains usable on return', async ({ page }) => {
  const manifest: Record<string, { file: string }> = JSON.parse(await readFile('dist/.vite/manifest.json', 'utf8'));
  const adapterPath = base + manifest['src/web/commercial.ts']!.file;
  let reportStart!: () => void;
  let release!: () => void;
  const started = new Promise<void>(resolve => { reportStart = resolve; });
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route(url => url.pathname === adapterPath, async route => {
    reportStart();
    await gate;
    await route.continue();
  });

  await openBatch(page);
  await page.getByTestId('pdf-upload').setInputFiles(await formFile('active.pdf', ['ID', 'Name']));
  await page.getByTestId('roster-upload').setInputFiles(rosterFile('active.tsv', 'ID\tName\r\n00789\tCase Study\r\n'));
  const download = page.getByTestId('p2-batch-download-btn');
  await expect(download).toBeEnabled();

  const filenames: string[] = [];
  page.on('download', file => filenames.push(file.suggestedFilename()));
  const adapter = page.waitForResponse(response => new URL(response.url()).pathname === adapterPath);
  try {
    await download.click();
    await started;
    await expect(download).toBeDisabled();
    await page.getByTestId('p2-tab-single').click();
  } finally {
    release();
  }
  await (await adapter).finished();
  await page.getByTestId('p2-tab-batch').click();
  await expect(download).toBeEnabled();
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  expect(filenames).toEqual([]);

  const form = await downloadOnlyForm(page);
  expect(form.getTextField('ID').getText()).toBe('00789');
  expect(form.getTextField('Name').getText()).toBe('Case Study');
  expect(filenames).toEqual(['arabiform-batch.zip']);
});

test('R2 single custom PDF clears an explicitly edited field and preserves an untouched source field', async ({ page }) => {
  await page.goto(base + '?lang=en', { waitUntil: 'networkidle' });
  await page.getByTestId('p2-open-custom').click();
  const modal = page.getByTestId('p2-custom-modal');
  const upload = await formFile('previous-values.pdf', ['Recipient', 'Reference', 'OutputID'], {
    Recipient: 'Previous recipient', Reference: 'KEEP 00109',
  });
  await modal.getByTestId('p2-custom-file-input').setInputFiles(upload);
  await modal.getByTestId('p2-custom-template-name').fill('Clear Previous Recipient');
  await modal.getByTestId('p2-custom-save-btn').click();
  await expect(modal).toBeHidden();
  const recipient = page.locator('#p2-field-Recipient');
  await recipient.fill('Temporary edit');
  await recipient.clear();
  await page.locator('#p2-field-OutputID').fill('00123');

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('p2-download-pdf').click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.pdf$/u);
  expect(await download.failure()).toBeNull();
  const form = (await PDFDocument.load(await readFile((await download.path())!))).getForm();
  expect(form.getTextField('Recipient').getText() ?? '').toBe('');
  expect(form.getTextField('Reference').getText()).toBe('KEEP 00109');
  expect(form.getTextField('OutputID').getText()).toBe('00123');
});
