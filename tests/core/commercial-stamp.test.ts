import { PDFDict, PDFDocument, PDFName, PDFNumber } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { defaultStampModeForTemplate, embedStamp, stampImagePlacement } from '../../src/core/stamp/embed-stamp';
import { removeWhiteBackgroundRgba } from '../../src/web/stamp/remove-white-bg';

const png = Uint8Array.from(Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR42mP4DwABAgEAXk4nWQAAAABJRU5ErkJggg==', 'base64'));

describe('stamp modes', () => {
  it('defaults only signing documents to blank slots and clamps the long edge with UserUnit scaling', () => {
    expect(defaultStampModeForTemplate('zh-quotation')).toBe('hidden');
    expect(defaultStampModeForTemplate('zh-certificate')).toBe('blank-slot');
    expect(defaultStampModeForTemplate('receipt-voucher')).toBe('blank-slot');
    const small = stampImagePlacement(200, 100, { x: 300, y: 350, userUnit: 2 }, 12);
    expect(small.diameterMm).toBe(32);
    expect(small.bounds.width).toBeCloseTo(32 * 72 / 25.4 / 2);
    expect(small.bounds.height).toBe(small.bounds.width / 2);
    expect(small.bounds.x + small.bounds.width / 2).toBe(300);
    expect(small.warning).toEqual({ code: 'low-resolution', widthPx: 200, heightPx: 100 });
    const large = stampImagePlacement(300, 600, { x: 100, y: 120 }, 99);
    expect(large.diameterMm).toBe(45);
    expect(large.bounds.height).toBeCloseTo(45 * 72 / 25.4);
    expect(large.warning).toBeUndefined();
    expect(stampImagePlacement(299, 600, { x: 100, y: 120 }).warning).toMatchObject({ code: 'low-resolution' });
  });

  it('embeds real image bytes with Multiply and independent opacity, and writes nothing if missing or hidden', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([600, 800]);
    const position = { x: 350, y: 350 };
    expect(await embedStamp(doc, page, { mode: 'hidden' }, position)).toEqual({ mode: 'hidden' });
    expect(await embedStamp(doc, page, { mode: 'image' }, position)).toEqual({ mode: 'hidden' });
    expect(page.node.Contents()).toBeUndefined();
    const result = await embedStamp(doc, page, { mode: 'image', bytes: png, opacity: 0.82 }, position);
    expect(result).toMatchObject({ mode: 'image', diameterMm: 40, warning: { code: 'low-resolution' } });
    const output = await PDFDocument.load(await doc.save());
    const resources = output.getPage(0).node.Resources()!;
    const graphics = resources.lookup(PDFName.of('ExtGState'), PDFDict);
    const blend = graphics.lookup(graphics.keys()[0]!, PDFDict);
    expect(blend.lookup(PDFName.of('BM'), PDFName)).toBe(PDFName.of('Multiply'));
    expect(blend.lookup(PDFName.of('ca'), PDFNumber).asNumber()).toBe(0.82);
    expect(resources.lookup(PDFName.of('XObject'), PDFDict).keys()).toHaveLength(1);
    await expect(embedStamp(doc, page, { mode: 'image', bytes: png }, { x: 8, y: 8 })).rejects.toThrow('stamp-out-of-bounds');
    await expect(embedStamp(doc, page, { mode: 'image', bytes: png }, {
      ...position, avoidBounds: [{ x: 300, y: 300, width: 60, height: 60 }],
    })).rejects.toThrow('stamp-widget-overlap');
  });
});

describe('adaptive white matte removal', () => {
  it('uses pale pink paper as the matte while preserving saturated corner ink', () => {
    const rgba = new Uint8ClampedArray(20 * 20 * 4);
    for (let i = 0; i < rgba.length; i += 4) rgba.set([255, 207, 204, 255], i);
    rgba.set([237, 31, 43, 255], 4);
    const clean = removeWhiteBackgroundRgba(rgba, 20, 20);
    expect(Array.from(clean.slice(0, 4))).toEqual([0, 0, 0, 0]);
    expect(clean[7]).toBe(255);
    expect(clean[4]! - clean[5]!).toBeGreaterThan(180);
  });

  it('removes warm paper and unmixes red/blue edges while multiplying existing straight alpha', () => {
    const paper = [241, 232, 218, 255];
    const reds = [239, 197, 187, 255];
    const pixels = Uint8ClampedArray.from([
      ...paper, ...paper, ...paper, ...paper,
      ...paper, ...reds, 28, 64, 198, 255, ...paper,
      ...paper, 239, 197, 187, 128, 120, 20, 30, 0, ...paper,
      ...paper, ...paper, ...paper, ...paper,
    ]);
    const start = pixels.slice();
    const clear = removeWhiteBackgroundRgba(pixels, 4, 4);
    expect(pixels).toEqual(start);
    expect([...clear.slice(0, 4)]).toEqual([0, 0, 0, 0]);
    expect(clear[23]).toBeGreaterThan(0);
    expect(clear[23]).toBeLessThan(128);
    expect(clear[21]).toBeLessThan(reds[1]!);
    expect(clear[22]).toBeLessThan(reds[2]!);
    expect(clear[27]).toBe(255);
    expect(clear[26]).toBeGreaterThan(clear[24]!);
    expect(clear.slice(36, 39)).toEqual(clear.slice(20, 23));
    // Both source alpha levels are rounded independently when stored in an eight-bit buffer.
    expect(Math.abs(clear[39]! - clear[23]! * 128 / 255)).toBeLessThan(1);
    expect([...clear.slice(40, 44)]).toEqual([0, 0, 0, 0]);
    expect(() => removeWhiteBackgroundRgba(pixels, 3, 4)).toThrow('stamp-invalid-rgba');
  });
});
