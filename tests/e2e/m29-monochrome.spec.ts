import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Locator, Page, TestInfo } from '@playwright/test';
import { unzipSync } from 'fflate';
import { decodePDFRawStream, PDFDocument, PDFRawStream, rgb } from 'pdf-lib';
import { expect, noOverflow, test } from './browser';
import { auditPage } from './m10-accessibility';

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
const proofSwitch = 'grayscale-print-proof';
const printSwitch = 'monochrome-print-output';
const badge = 'monochrome-contrast';

async function open(page: Page, ar: boolean) {
  const paths: string[] = [];
  page.context().on('request', request => paths.push(new URL(request.url()).pathname));
  await page.goto(ar ? '/ar/pdf-mail-merge' : '/arabic-pdf-form-filler', { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('dir', ar ? 'rtl' : 'ltr');
  const idle = [...paths];
  expect(idle.filter(path => /\.m?js$/i.test(path))).toEqual([expect.stringMatching(/^\/assets\/index-[\w-]+\.js$/)]);
  expect(idle.filter(path => /\.(pdf|csv|xlsx)$/i.test(path))).toEqual([]);
  await noOverflow(page);
  const fixture = resolve('fixtures/m24');
  const template = await PDFDocument.load(await readFile(join(fixture, 'visitor-badge.pdf')));
  const sheet = template.getPage(0);
  // A visible cyan strip belongs to the uploaded artwork and must survive both output modes.
  const crop = sheet.getCropBox();
  sheet.drawRectangle({ x: crop.x + 18, y: crop.y + crop.height - 7, width: 150, height: 4, color: rgb(0, 0.75, 0.9) });
  await page.getByTestId('pdf-upload').setInputFiles({
    name: 'Synthetic visitor badge.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await template.save()),
  });
  const [header, row] = (await readFile(join(fixture, 'visitor-roster.csv'), 'utf8')).split(/\r?\n/);
  await page.getByTestId('roster-upload').setInputFiles({
    name: 'Synthetic visitor roster.csv', mimeType: 'text/csv', buffer: Buffer.from(header + '\n' + row + '\n'),
  });
  await expect(page.getByTestId('ready-count')).toHaveText('1');
  await expect(page.getByTestId('pdf-canvas')).toHaveAttribute('data-rendered', 'true');
  return idle;
}

async function save(page: Page, control: Locator, folder: string, name: string) {
  const [download] = await Promise.all([page.waitForEvent('download'), control.click()]);
  expect(download.suggestedFilename()).toBe(name);
  await mkdir(folder, { recursive: true });
  const path = join(folder, name);
  await download.saveAs(path);
  expect(await download.failure()).toBeNull();
  return { path, bytes: await readFile(path) };
}

function python<T>(program: string, args: string[]): T {
  return JSON.parse(execFileSync('python', ['-c', program, ...args], {
    encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' }, windowsHide: true,
  }));
}

async function canvasChroma(canvas: Locator, path: string) {
  await canvas.scrollIntoViewIfNeeded();
  await canvas.screenshot({ path, animations: 'disabled' });
  return python<{ chroma: number; dark: number }>(`
import json, sys
from PIL import Image

image = Image.open(sys.argv[1]).convert("RGB")
# The specimen's heading and added color strip sit above the mapping controls.
pixels = image.crop((3, 3, image.width - 3, int(image.height * 0.24))).tobytes()
triples = list(zip(pixels[0::3], pixels[1::3], pixels[2::3]))
print(json.dumps({"chroma": sum(max(rgb) != min(rgb) for rgb in triples),
                  "dark": sum(max(rgb) < 140 for rgb in triples)}))
`, [path]);
}

function renderedInks(canvas: Locator) {
  return canvas.evaluate((page: HTMLCanvasElement) => {
    if (page.dataset.rendered !== 'true') return null;
    // The preview's page viewport is the CropBox of the A6 specimen.
    const x = page.width / (105 * 72 / 25.4);
    const y = page.height / (148 * 72 / 25.4);
    const context = page.getContext('2d')!;
    function sample(left: number, top: number, width: number, height: number) {
      const pixels = context.getImageData(left, top, width, height).data;
      let chroma = 0, dark = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i]!, g = pixels[i + 1]!, b = pixels[i + 2]!;
        if (r !== g || g !== b) chroma++;
        if (Math.max(r, g, b) < 140) dark++;
      }
      return { chroma, dark };
    }
    return {
      // Use the vector border. Edge can give neutral text colored LCD subpixel edges.
      seal: sample(page.width - 122 * x, page.height - 63 * y, 100 * x, 3 * y),
      qr: sample(9 * x, page.height - 57 * y, 48 * x, 48 * y),
      art: sample(24 * x, 4 * y, 121 * x, 2 * y),
    };
  });
}

async function capture(page: Page, info: TestInfo, ar: boolean) {
  const dir = process.env.ARABIFORM_M29_SCREENSHOT_DIR;
  const mobile = info.project.name === 'mobile';
  if (!dir || (mobile && !ar)) return;
  await mkdir(dir, { recursive: true });
  const name = mobile ? 'mobile-m29-monochrome.png' : ar ? 'desktop-m29-monochrome-ar.png' : 'desktop-m29-monochrome-en.png';
  await page.locator('#preview-heading').evaluate(async el => {
    await document.fonts.ready;
    el.scrollIntoView({ block: 'start', behavior: 'instant' });
    await new Promise<void>(ready => requestAnimationFrame(() => requestAnimationFrame(() => ready())));
  });
  await expect(page.getByTestId(proofSwitch)).toBeInViewport();
  await expect(page.getByTestId('pdf-canvas')).toBeInViewport();
  await page.screenshot({ path: join(dir, name), animations: 'disabled' });
}

for (const lang of ['en', 'ar'] as const) {
  const ar = lang === 'ar';
  const mergedName = ar ? 'نزّل ملف PDF مدمجًا للطباعة' : 'Download Merged Printable PDF';

  test(`M29 ${lang} grays the live raster with a keyboard switch independently of PDF output`, async ({ page }, info) => {
    const idle = await open(page, ar);
    const proof = page.getByTestId(proofSwitch), output = page.getByTestId(printSwitch), canvas = page.getByTestId('pdf-canvas');
    await expect(proof).toHaveAccessibleName(ar ? 'معاينة الطباعة بتدرجات الرمادي' : 'Grayscale print proof');
    await expect(output).toHaveAccessibleName(ar ? 'تصدير ملفات PDF أحادية اللون للطباعة (DeviceGray)' : 'Emit DeviceGray monochrome print PDFs');
    await expect(proof).not.toBeChecked();
    await expect(output).not.toBeChecked();
    await expect(page.getByTestId(badge)).toHaveCount(0);
    const before = await canvasChroma(canvas, info.outputPath('preview-color.png'));
    expect(before.chroma).toBeGreaterThan(100);
    await proof.focus();
    await page.keyboard.press('Space');
    await expect(proof).toBeFocused();
    await expect(proof).toBeChecked();
    await expect(proof).toHaveAccessibleDescription(ar ? /للمعاينة فقط/ : /Preview only/);
    await expect(output).not.toBeChecked();
    await expect(canvas).toHaveCSS('filter', 'grayscale(1)');
    const gray = await canvasChroma(canvas, info.outputPath('preview-gray.png'));
    expect(gray.chroma).toBe(0);
    expect(gray.dark).toBeGreaterThan(100);
    await proof.uncheck();
    const restored = await canvasChroma(canvas, info.outputPath('preview-restored.png'));
    expect(restored).toEqual(before);
    await proof.check();
    await output.focus();
    await page.keyboard.press('Space');
    await expect(output).toBeFocused();
    await expect(output).toBeChecked();
    await expect(proof).toBeChecked();
    await expect(page.getByTestId(badge)).toHaveText(ar ? 'رمز QR 21:1 · النص 21:1 · الختم ≥ 10:1' : 'QR 21:1 · Text 21:1 · Seal ≥ 10:1');
    await expect(canvas).toHaveAttribute('data-rendered', 'true');
    const access = await auditPage(page, 'workbench');
    await noOverflow(page);
    await capture(page, info, ar);
    await proof.uncheck();
    await expect(output).toBeChecked();
    await expect(canvas).toHaveCSS('filter', 'none');
    await writeFile(info.outputPath('proof.json'), JSON.stringify({ idle, before, gray, restored, access }, null, 2));
  });

  test(`M29 ${lang} downloads DeviceGray inks with original source color, a QR receipt and matching certificate`, async ({ page }, info) => {
    test.slow();
    await open(page, ar);
    await page.getByTestId('qr-stamp-toggle').click();
    await page.getByTestId('qr-stamp-placement').selectOption('bottom-left');
    await page.getByTestId('qr-custody-record').check();
    const qr = page.getByTestId('qr-stamp-preview');
    await expect(qr).toBeVisible();
    await page.getByTestId('approval-seal-toggle').click();
    await page.getByTestId('seal-preset-approved').click();
    await page.getByTestId('approval-seal-corner').selectOption('bottom-right');
    await page.getByTestId('include-cover-sheet').check();
    const proof = page.getByTestId(proofSwitch), output = page.getByTestId(printSwitch);
    const canvas = page.getByTestId('pdf-canvas');
    const merged = page.getByRole('button', { name: mergedName, exact: true });
    const manifest = page.getByTestId('custody-download');
    const manifestName = 'arabiform-custody-manifest.json';
    await expect(merged).toBeEnabled();
    await expect.poll(async () => (await renderedInks(canvas))?.seal.chroma ?? 0).toBeGreaterThan(60);
    const colorInks = (await renderedInks(canvas))!;
    await proof.check();
    await expect(output).not.toBeChecked();
    const color = await save(page, merged, info.outputPath('color'), 'arabiform-merged.pdf');
    const readManifest = async (label: string) => JSON.parse(
      (await save(page, manifest, info.outputPath(label), manifestName)).bytes.toString('utf8'),
    );
    const defaultReceipt = await readManifest('color');
    expect(defaultReceipt.monochromeProof).toBeUndefined();
    expect(defaultReceipt.mergedPdfSha256).toBe(sha256(color.bytes));

    await output.check();
    const pending = await readManifest('pending');
    expect(pending.mergedPdfSha256).toBeUndefined();
    expect(pending.monochromeProof).toBeUndefined();
    await proof.uncheck();
    await expect.poll(async () => (await renderedInks(canvas))?.seal.chroma ?? -1).toBe(0);
    const monoInks = (await renderedInks(canvas))!;
    expect(monoInks.seal.dark).toBeGreaterThan(60);
    expect(monoInks.art.chroma).toBeGreaterThan(100);
    expect(monoInks.art).toEqual(colorInks.art);
    expect(monoInks.qr.chroma).toBe(0);
    expect(monoInks.qr.dark).toBeGreaterThan(100);
    const mono = await save(page, merged, info.outputPath('mono'), 'arabiform-merged.pdf');
    const monoReceipt = await readManifest('mono');
    expect(monoReceipt).toMatchObject({
      monochromeProof: true, colorSpace: 'DeviceGray', contrastRatios: { text: 21, qr: 21 },
      mergedPdfSha256: sha256(mono.bytes), selectedRowNumbers: [1],
      qrRecords: [{ rowNumber: 1, payload: expect.stringMatching(/^ARABIFORM:1:[a-f0-9]{12}:1$/) }],
    });
    expect(monoReceipt.qrRecords).toEqual(defaultReceipt.qrRecords);
    expect(monoReceipt.contrastRatios.seal).toBe(21);
    const certificate = await save(page, page.getByTestId('print-certificate-download'), info.outputPath('mono'), 'print-shop-certificate.pdf');
    const details = JSON.parse((await PDFDocument.load(certificate.bytes)).getSubject()!);
    expect(details).toMatchObject({
      monochromeProof: true, colorSpace: 'DeviceGray', contrastRatios: monoReceipt.contrastRatios,
    });
    const results = python<{ sealColorPixels: number; sealGrayPixels: number; qrWhite: number; qrBlack: number }>(`
import json, re, sys
import pymupdf
from PIL import Image

def raster(page, area):
    pix = page.get_pixmap(matrix=pymupdf.Matrix(4, 4), clip=area, alpha=False)
    return Image.frombytes("RGB", (pix.width, pix.height), pix.samples)

def chroma(image):
    data = image.tobytes()
    return sum(r != g or g != b for r, g, b in zip(data[0::3], data[1::3], data[2::3]))

with (pymupdf.open(sys.argv[1]) as before, pymupdf.open(sys.argv[2]) as after,
      pymupdf.open(sys.argv[3]) as receipt):
    assert len(before) == len(after) == 2
    assert sys.argv[4] in receipt[0].get_text().replace("\\n", "")
    color_page, gray_page = before[-1], after[-1]
    width, height = gray_page.rect.width, gray_page.rect.height
    seal = pymupdf.Rect(width - 135, height - 63, width - 9, height - 9)
    strip = pymupdf.Rect(24, 4, 145, 6)
    qr = pymupdf.Rect(9, height - 57, 57, height - 9)
    original, preserved = raster(color_page, strip), raster(gray_page, strip)
    assert original.tobytes() == preserved.tobytes() and chroma(preserved) > 100
    color_seal, gray_seal = raster(color_page, seal), raster(gray_page, seal)
    assert chroma(color_seal) > 100 and chroma(gray_seal) == 0
    assert any(re.search(rb"(?m)^0 G\\s*$", after.xref_stream(xref))
               for xref in range(1, after.xref_length()) if after.xref_is_stream(xref))
    code = raster(gray_page, qr)
    assert chroma(code) == 0
    assert raster(color_page, qr).tobytes() == code.tobytes()
    values = code.convert("L").histogram()
    counts = {"sealColorPixels": chroma(color_seal), "sealGrayPixels": chroma(gray_seal),
              "qrWhite": values[255], "qrBlack": values[0]}
    assert min(counts["qrBlack"], counts["qrWhite"]) > 1000
    print(json.dumps(counts))
`, [color.path, mono.path, certificate.path, monoReceipt.mergedPdfSha256]);
    const zip = await save(page, page.getByTestId('download-zip'), info.outputPath('mono'), 'arabiform-clean.zip');
    const members = unzipSync(zip.bytes);
    const names = Object.keys(members).filter(name => name.endsWith('.pdf'));
    expect(names).toHaveLength(1);
    const member = members[names[0]!]!;
    const editable = await PDFDocument.load(member);
    const name = editable.getForm().getTextField('Name');
    expect(name.getText()).toBeTruthy();
    const appearance = name.acroField.getWidgets()[0]!.getAppearances()?.normal;
    if (!(appearance instanceof PDFRawStream)) throw new Error('Expected the downloaded Name field to have an appearance stream.');
    const operators = Buffer.from(decodePDFRawStream(appearance).decode()).toString('ascii');
    expect(operators).toMatch(/^0 g$/m);
    expect(operators).toMatch(/^1 g$/m);
    expect(operators).not.toMatch(/ (?:rg|RG)$/m);
    const combined = await readManifest('combined');
    expect(combined).toMatchObject({
      monochromeProof: true, colorSpace: 'DeviceGray', contrastRatios: monoReceipt.contrastRatios,
      entries: [{ sha256: sha256(member) }], mergedPdfSha256: sha256(mono.bytes),
    });
    await noOverflow(page);
    await writeFile(info.outputPath('printed-proof.json'), JSON.stringify({ ...results, colorInks, monoInks, monoReceipt }, null, 2));
  });
}

test('M29 round-trips print mode in a preset and draft and restores legacy output defaults', async ({ page }, info) => {
  await open(page, false);
  const proof = page.getByTestId(proofSwitch), output = page.getByTestId(printSwitch);
  const saved = page.getByTestId('preset-download'), loaded = page.getByTestId('preset-upload');
  const legacy = await save(page, saved, info.outputPath('legacy'), 'arabiform-mapping-preset.json');
  expect(JSON.parse(legacy.bytes.toString('utf8')).version).toBe(1);
  await output.check();
  const preset = await save(page, saved, info.outputPath('preset'), 'arabiform-mapping-preset.json');
  expect(JSON.parse(preset.bytes.toString('utf8'))).toMatchObject({ version: 15, colorMode: 'monochrome-print' });
  const draft = await save(page, page.getByTestId('draft-download'), info.outputPath('draft'), 'arabiform-batch-draft.json');
  expect(JSON.parse(draft.bytes.toString('utf8'))).toMatchObject({ settings: { version: 15, colorMode: 'monochrome-print' } });
  await loaded.setInputFiles(legacy.path);
  await expect(output).not.toBeChecked();
  await expect(proof).not.toBeChecked();
  await loaded.setInputFiles(preset.path);
  await expect(output).toBeChecked();
  await output.uncheck();
  await page.getByTestId('draft-upload').setInputFiles(draft.path);
  await expect(output).toBeChecked();
  await expect(proof).not.toBeChecked();
  await noOverflow(page);
});
