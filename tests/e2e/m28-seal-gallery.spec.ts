import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Locator, Page, TestInfo } from '@playwright/test';
import { expect, noOverflow, test } from './browser';
import { auditPage } from './m10-accessibility';

const cards = [
  ['approved', 'معتمد', 'APPROVED', 'rectangular-double-border', 'deep-navy'],
  ['confidential', 'سري للغاية', 'CONFIDENTIAL', 'rectangular-double-border', 'crimson-red'],
  ['draft', 'مسودة', 'DRAFT', 'rounded-badge', 'charcoal'],
  ['paid', 'مدفوع', 'PAID', 'circular-ring', 'forest-green'],
  ['certified-copy', 'صورة طبق الأصل', 'CERTIFIED COPY', 'rounded-badge', 'deep-navy'],
] as const;
const preset = (page: Page, id: string) => page.getByTestId('seal-preset-' + id);
const seal = (page: Page, id: string) => page.getByTestId('approval-seal-' + id);
const merged = (page: Page, ar: boolean) => page.getByRole('button', {
  name: ar ? 'نزّل ملف PDF مدمجًا للطباعة' : 'Download Merged Printable PDF', exact: true,
});

async function open(page: Page, ar: boolean) {
  const requests: string[] = [];
  page.context().on('request', request => requests.push(new URL(request.url()).pathname));
  await page.goto(ar ? '/ar/pdf-mail-merge' : '/arabic-pdf-form-filler', { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('dir', ar ? 'rtl' : 'ltr');
  const idle = [...requests];
  expect(idle.filter(path => /\.m?js$/i.test(path))).toEqual([expect.stringMatching(/^\/assets\/index-[\w-]+\.js$/)]);
  expect(idle.filter(path => /\.(pdf|wasm)$/i.test(path))).toEqual([]);
  await expect(preset(page, 'gallery')).toHaveCount(0);
  await seal(page, 'toggle').click();
  await expect(preset(page, 'gallery').getByRole('button')).toHaveCount(5);
  const activation = requests.slice(idle.length);
  expect(activation.some(path => /ApprovalSealControl-.*\.js$/.test(path))).toBe(true);
  expect(activation.filter(path => /harfbuzz|qrcode|pdf-core|fontkit|pdfjs|\.wasm$/i.test(path))).toEqual([]);
  await noOverflow(page);
  return { idle, activation };
}

async function save(page: Page, control: Locator, dir: string, filename: string) {
  await mkdir(dir, { recursive: true });
  const [file] = await Promise.all([page.waitForEvent('download'), control.click()]);
  expect(file.suggestedFilename()).toBe(filename);
  const path = join(dir, filename);
  await file.saveAs(path);
  expect(await file.failure()).toBeNull();
  return path;
}

async function suffix(control: Locator) {
  const element = control.locator('bdi[dir="ltr"]');
  await expect(element).toHaveText('(.json)');
  const glyphs = await element.evaluate(el => Array.from(el.textContent!, (char, i) => {
    const range = document.createRange();
    range.setStart(el.firstChild!, i);
    range.setEnd(el.firstChild!, i + 1);
    const { left, top, width } = range.getBoundingClientRect();
    return { char, left, top, width };
  }));
  expect(glyphs.every((g, i) => g.top === glyphs[0]!.top && g.width > 0 && (!i || glyphs[i - 1]!.left < g.left))).toBe(true);
  return glyphs;
}

async function capture(page: Page, info: TestInfo, anchor: Locator, filename: string) {
  const dir = process.env.ARABIFORM_CAPTURE_M28_SCREENSHOTS === '1' ? resolve('docs/reports/screenshots/m28') : info.outputPath('screenshots');
  await mkdir(dir, { recursive: true });
  await anchor.evaluate(async el => {
    await document.fonts.ready;
    el.scrollIntoView({ block: 'start', behavior: 'instant' });
    window.scrollBy({ top: -10, behavior: 'instant' });
  });
  await page.screenshot({ path: join(dir, filename), animations: 'disabled' });
}

for (const lang of ['en', 'ar'] as const) {
  const ar = lang === 'ar';
  test('M28 ' + lang + ' gallery activates on demand and custom seals roundtrip with strict JSON', async ({ page }, info) => {
    const loading = await open(page, ar);
    for (const [id, arabic, english, geometry, ink] of cards) {
      const button = preset(page, id);
      await expect(button).toHaveAccessibleName(ar ? arabic + ' / ' + english : english + ' / ' + arabic);
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(seal(page, 'label-ar')).toHaveValue(arabic);
      await expect(seal(page, 'label-en')).toHaveValue(english);
      await expect(preset(page, 'geometry')).toHaveValue(geometry);
      await expect(preset(page, 'ink')).toHaveValue(ink);
    }
    await preset(page, 'geometry').selectOption('circular-ring');
    await expect(preset(page, 'certified-copy')).toHaveAttribute('aria-pressed', 'false');
    await preset(page, 'ink').selectOption('forest-green');
    await preset(page, 'subline').selectOption('{{Date}}');
    await seal(page, 'corner').selectOption('bottom-left');
    const spec = { version: 1, labelAr: 'صورة طبق الأصل', labelEn: 'CERTIFIED COPY', geometry: 'circular-ring',
      ink: 'forest-green', placement: 'bottom-left', subline: '{{Date}}' };
    const upload = preset(page, 'upload'), download = preset(page, 'download');
    await expect(upload).toHaveAccessibleName(ar ? 'استورد قالب ختم (.json)' : 'Import Seal Preset (.json)');
    await expect(download).toHaveAccessibleName(ar ? 'صدّر قالب الختم (.json)' : 'Export Seal Preset (.json)');
    const glyphs = ar ? [await suffix(upload.locator('..')), await suffix(download)] : [];
    const access = await auditPage(page, 'workbench');
    await noOverflow(page);
    if ((info.project.name === 'desktop' && !ar) || (info.project.name === 'mobile' && ar)) {
      await capture(page, info, seal(page, 'toggle'), info.project.name === 'mobile' ? 'mobile-m28-seal-gallery.png' : 'desktop-m28-seal-gallery-en.png');
    }
    const original = await save(page, download, info.outputPath('saved'), 'arabiform-seal-preset.json');
    const bytes = await readFile(original);
    expect(JSON.parse(bytes.toString('utf8'))).toEqual(spec);
    await preset(page, 'draft').click();
    await upload.setInputFiles(original);
    await expect(preset(page, 'import-status')).toHaveAttribute('role', 'status');
    await expect(preset(page, 'geometry')).toHaveValue('circular-ring');
    await expect(preset(page, 'subline')).toHaveValue('{{Date}}');
    await expect(seal(page, 'corner')).toHaveValue('bottom-left');
    const invalid = [Buffer.from('{'), Buffer.from(JSON.stringify({ ...spec, unrecognized: true })), Buffer.concat([bytes, Buffer.alloc(4097 - bytes.length, 32)])];
    for (const buffer of invalid) {
      await upload.setInputFiles(original);
      await expect(preset(page, 'import-status')).toHaveAttribute('role', 'status');
      await upload.setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer });
      await expect(preset(page, 'import-status')).toHaveAttribute('role', 'alert');
      await expect(preset(page, 'import-status')).toContainText(ar ? /صالحًا/ : /valid seal preset JSON/);
    }
    const roundtrip = await save(page, download, info.outputPath('restored'), 'arabiform-seal-preset.json');
    expect(await readFile(roundtrip)).toEqual(bytes);
    await writeFile(info.outputPath('gallery.json'), JSON.stringify({ loading, glyphs, access, spec, rejectedLengths: invalid.map(v => v.length) }, null, 2));
  });

  test('M28 ' + lang + ' real preview and downloaded print files share the safe rectangle and ring placement', async ({ page, traffic }, info) => {
    test.slow();
    const loading = await open(page, ar);
    const source = resolve('fixtures/m24/visitor-badge.pdf');
    const lines = (await readFile(resolve('fixtures/m24/visitor-roster.csv'), 'utf8')).split(/\r?\n/);
    await page.getByTestId('pdf-upload').setInputFiles(source);
    await page.getByTestId('roster-upload').setInputFiles({
      name: 'Synthetic visitor.csv', mimeType: 'text/csv', buffer: Buffer.from(lines.slice(0, 2).join('\r\n') + '\r\n'),
    });
    await expect(page.getByTestId('ready-count')).toHaveText('1');
    await page.getByTestId('qr-stamp-toggle').click();
    await page.getByTestId('qr-stamp-placement').selectOption('bottom-left');
    await page.getByTestId('qr-stamp-pattern').fill('VISITOR-{{Badge ID}}');
    await expect(page.getByTestId('qr-stamp-preview')).toBeVisible();
    const print = merged(page, ar), zip = page.getByTestId('download-zip'), canvas = page.locator('.preview-bed canvas');
    const blank = await save(page, print, info.outputPath('reference'), 'arabiform-merged.pdf');
    const colorPixels = (ink: readonly number[]) => canvas.evaluate((el: HTMLCanvasElement, rgb) => {
      const data = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data;
      let total = 0;
      for (let y = Math.floor(el.height * .7); y < el.height; y++) for (let x = Math.floor(el.width * .52); x < el.width; x++) {
        const i = 4 * (y * el.width + x);
        if (rgb.every((n, k) => Math.abs(n - data[i + k]!) < 4)) total++;
      }
      return total;
    }, ink);
    const palette = { approved: [22, 51, 74], paid: [24, 76, 56] } as const;
    await expect(canvas).toHaveAttribute('data-rendered', 'true');
    for (const rgb of Object.values(palette)) expect(await colorPixels(rgb)).toBe(0);
    const prints: Record<string, unknown> = {};
    for (const id of ['approved', 'paid'] as const) {
      await preset(page, id).click();
      if (id === 'paid') {
        await preset(page, 'subline').selectOption('{{BatchId}}');
        await page.getByTestId('flatten-zip').check();
        for (const [corner, code] of [['top-left', 'approval-seal-widget-overlap'], ['bottom-left', 'approval-seal-qr-overlap']] as const) {
          await seal(page, 'corner').selectOption(corner);
          const status = seal(page, 'status');
          await expect(status).toHaveAttribute('data-code', code);
          const alert = status.getByRole('alert');
          await expect(alert).toBeVisible();
          if (corner === 'top-left') await expect(alert).toContainText('Name');
          const color = await alert.evaluate(el => getComputedStyle(el).color.match(/\d+/g)!.map(Number));
          expect(color[0]!).toBeGreaterThan(color[1]!);
          await expect(print).toBeDisabled();
          await expect(zip).toBeDisabled();
          await expect(canvas).toBeHidden();
        }
        await seal(page, 'corner').selectOption('bottom-right');
      }
      await expect(print).toBeEnabled();
      await expect(canvas).toHaveAttribute('data-rendered', 'true');
      await expect(canvas).toBeVisible();
      await expect.poll(() => colorPixels(palette[id])).toBeGreaterThan(20);
      const inkPixels = await colorPixels(palette[id]);
      if (id === 'paid' && ar && info.project.name === 'desktop') {
        await capture(page, info, page.locator('#preview-heading'), 'desktop-m28-seal-preview-ar.png');
      }
      const printed = await save(page, print, info.outputPath(id), 'arabiform-merged.pdf');
      await page.getByTestId('flatten-zip').check();
      const archive = await save(page, zip, info.outputPath(id), 'arabiform-clean.zip');
      const result = execFileSync('python', ['tests/e2e/m28-seal-print-proof.py', source, blank, printed, archive, id], {
        encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' }, windowsHide: true,
      });
      prints[id] = { inkPixels, ...JSON.parse(result) };
    }
    const mapping = await save(page, page.getByTestId('preset-download'), info.outputPath('mapping'), 'arabiform-mapping-preset.json');
    expect(JSON.parse(await readFile(mapping, 'utf8'))).toMatchObject({
      version: 14, approvalSeal: { version: 1, geometry: 'circular-ring', placement: 'bottom-right', subline: '{{BatchId}}' },
    });
    expect(traffic.workers.some(url => /worker/i.test(url))).toBe(true);
    await noOverflow(page);
    await writeFile(info.outputPath('print.json'), JSON.stringify({ loading, workers: traffic.workers, prints }, null, 2));
  });
}
