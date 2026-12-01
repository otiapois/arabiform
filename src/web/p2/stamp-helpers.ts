import { removeWhiteBackgroundRgba } from '../stamp/remove-white-bg';
import type { DocLanguage } from './simple-i18n';

export interface ProcessedStamp {
  readonly previewDataUrl: string;
  readonly pngBytes: Uint8Array;
  readonly widthPx: number;
  readonly heightPx: number;
  readonly lowResolution: boolean;
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const comma = dataUrl.indexOf(',');
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('stamp-image-load-failed'));
    img.src = src;
  });
}

/** Processes a local stamp data URL via Canvas + P2-Core's removeWhiteBackgroundRgba (0 network requests). */
export async function processStampImage(sourceDataUrl: string, removeWhiteBg: boolean): Promise<ProcessedStamp> {
  const img = await loadImageElement(sourceDataUrl);
  const widthPx = Math.max(1, img.naturalWidth || img.width);
  const heightPx = Math.max(1, img.naturalHeight || img.height);
  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas-2d-unavailable');
  ctx.drawImage(img, 0, 0, widthPx, heightPx);
  if (removeWhiteBg) {
    const frame = ctx.getImageData(0, 0, widthPx, heightPx);
    const cleaned = removeWhiteBackgroundRgba(frame.data, widthPx, heightPx);
    ctx.putImageData(new ImageData(new Uint8ClampedArray(cleaned), widthPx, heightPx), 0, 0);
  }
  const previewDataUrl = canvas.toDataURL('image/png');
  return {
    previewDataUrl,
    pngBytes: dataUrlToBytes(previewDataUrl),
    widthPx,
    heightPx,
    lowResolution: widthPx < 300,
  };
}

/** Synthesizes an off-white paper stamp locally on Canvas so users can test white-bg removal and low-res warnings offline. */
export function generateSampleStampDataUrl(docLang: DocLanguage, lowRes = false): string {
  const size = lowRes ? 200 : 420;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  // Deliberately draw warm off-white paper background so toggling "Remove white background" shows a clear difference.
  ctx.fillStyle = '#F5F2EA';
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.42;
  const ink = docLang === 'zh' ? '#B91C1C' : '#0F4C3A';

  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = Math.max(3, size * 0.022);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = Math.max(1.5, size * 0.008);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const topLabel = docLang === 'zh' ? '示例印章' : docLang === 'ar' ? 'نموذج ختم' : 'SAMPLE STAMP';
  const midLabel = docLang === 'zh' ? '★' : docLang === 'ar' ? 'النور' : 'APPROVED';
  const botLabel = docLang === 'zh' ? '财务专用' : docLang === 'ar' ? 'للمراجعة' : 'LOCAL DEMO';

  ctx.font = `700 ${Math.round(size * 0.088)}px sans-serif`;
  ctx.fillText(topLabel, cx, cy - r * 0.42);
  ctx.font = `700 ${Math.round(size * (docLang === 'zh' ? 0.2 : 0.105))}px sans-serif`;
  ctx.fillText(midLabel, cx, cy);
  ctx.font = `600 ${Math.round(size * 0.075)}px sans-serif`;
  ctx.fillText(botLabel, cx, cy + r * 0.44);

  return canvas.toDataURL('image/png');
}
