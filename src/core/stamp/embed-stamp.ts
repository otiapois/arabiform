import { BlendMode, rgb, type PDFDocument, type PDFImage, type PDFPage } from 'pdf-lib';
import { readStampPageGeometry } from '../pdf/corner-stamp';
import { intersectPageBounds } from '../pdf/template';
import type { MenaStarterId } from '../templates/mena-starter-ids';

export type StampMode = 'hidden' | 'blank-slot' | 'image';
export type StampInput = { mode: 'hidden' | 'blank-slot' } |
  { mode: 'image'; bytes?: Uint8Array; format?: 'png' | 'jpeg'; diameterMm?: number; opacity?: number; multiply?: boolean };
export type StampBounds = { x: number; y: number; width: number; height: number };
export type StampWarning = { code: 'low-resolution'; widthPx: number; heightPx: number };
export type StampPlacement = {
  bounds: StampBounds; diameterMm: number; widthPx: number; heightPx: number; warning?: StampWarning;
};
export type StampResult = { mode: 'hidden' } | { mode: 'blank-slot'; bounds: StampBounds } |
  ({ mode: 'image' } & StampPlacement);
export interface StampAnchor {
  x: number;
  y: number;
  userUnit?: number;
  label?: string;
  drawLabel?: (label: string, x: number, y: number) => void;
  avoidBounds?: readonly StampBounds[];
}

const PT_PER_MM = 72 / 25.4;
const MIN_DIAMETER_MM = 32;
const MAX_DIAMETER_MM = 45;
const DEFAULT_DIAMETER_MM = 40;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 25_000_000;

const hiddenDefaults = new Set(['en-invoice', 'en-quotation', 'en-payslip', 'zh-quotation', 'zh-payslip']);

export function defaultStampModeForTemplate(templateId: string): 'hidden' | 'blank-slot' {
  return hiddenDefaults.has(templateId) ? 'hidden' : 'blank-slot';
}

export function stampLabelForTemplate(templateId: `ar-${string}` | `en-${string}` | `zh-${string}` | MenaStarterId): string {
  return templateId.startsWith('en-') ? 'Authorized Stamp' : templateId.startsWith('zh-') ? '公司盖章处' : 'ختم الشركة';
}

export function stampDiameterMm(value = DEFAULT_DIAMETER_MM): number {
  if (!Number.isFinite(value)) throw new Error('stamp-invalid-size');
  return Math.max(MIN_DIAMETER_MM, Math.min(MAX_DIAMETER_MM, value));
}

function checkAnchor({ x, y, userUnit = 1 }: StampAnchor): number {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(userUnit) || userUnit <= 0) {
    throw new Error('stamp-invalid-anchor');
  }
  return userUnit;
}

function checkDimensions(width: number, height: number) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
      width < 1 || height < 1 || width * height > MAX_IMAGE_PIXELS) throw new Error('stamp-invalid-dimensions');
}

export function stampImagePlacement(widthPx: number, heightPx: number, anchor: StampAnchor, size?: number): StampPlacement {
  checkDimensions(widthPx, heightPx);
  const diameterMm = stampDiameterMm(size);
  const scale = (diameterMm * PT_PER_MM) / checkAnchor(anchor) / Math.max(widthPx, heightPx);
  const width = widthPx * scale;
  const height = heightPx * scale;
  const bounds = centeredBounds(anchor, width, height);
  const warning = widthPx < 300 ? { code: 'low-resolution' as const, widthPx, heightPx } : undefined;
  return { bounds, diameterMm, widthPx, heightPx, ...(warning && { warning }) };
}

export function visibleStampMode(stamp: StampInput): StampMode {
  if (stamp?.mode === 'image') return stamp.bytes === undefined ? 'hidden' : 'image';
  if (stamp?.mode === 'hidden' || stamp?.mode === 'blank-slot') return stamp.mode;
  throw new Error('stamp-invalid-mode');
}

/** The footer can reserve the maximum image extent before decoding any bytes. */
export function stampReservedDiameter(stamp: StampInput): number {
  const mode = visibleStampMode(stamp);
  return (mode === 'hidden' ? 0 : mode === 'blank-slot' ? MIN_DIAMETER_MM :
    stampDiameterMm(stamp.mode === 'image' ? stamp.diameterMm : undefined)) * PT_PER_MM;
}

function centeredBounds(anchor: StampAnchor, width: number, height: number): StampBounds {
  const x = anchor.x - width / 2;
  const y = anchor.y - height / 2;
  if (![x, y, width, height, x + width, y + height].every(Number.isFinite) || !(x + width > x && y + height > y)) {
    throw new Error('stamp-invalid-anchor');
  }
  return { x, y, width, height };
}

function assertVisibleBounds(bounds: StampBounds, visible: NonNullable<ReturnType<typeof intersectPageBounds>>,
  avoid: readonly StampBounds[] = []) {
  const [left, bottom, right, top] = visible;
  if (bounds.x < left || bounds.y < bottom || bounds.x + bounds.width > right || bounds.y + bounds.height > top) {
    throw new Error('stamp-out-of-bounds');
  }
  if (avoid.some(({ x, y, width, height }) => Math.min(x + width, bounds.x + bounds.width) > Math.max(x, bounds.x) &&
    Math.min(y + height, bounds.y + bounds.height) > Math.max(y, bounds.y))) throw new Error('stamp-widget-overlap');
}

async function loadStampImage(doc: PDFDocument, bytes: Uint8Array, format?: 'png' | 'jpeg'): Promise<PDFImage> {
  if (!(bytes instanceof Uint8Array) || bytes.length < 8 || bytes.length > MAX_IMAGE_BYTES) {
    throw new Error('stamp-invalid-image');
  }
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const png = data.getUint32(0) === 0x89504e47 && data.getUint32(4) === 0x0d0a1a0a;
  const jpeg = data.getUint16(0) === 0xffd8;
  if ((!png && !jpeg) || (format !== undefined && format !== (png ? 'png' : 'jpeg'))) {
    throw new Error('stamp-invalid-image');
  }
  if (png) {
    if (data.byteLength < 33 || data.getUint32(8) !== 13 || data.getUint32(12) !== 0x49484452) {
      throw new Error('stamp-invalid-image');
    }
    checkDimensions(data.getUint32(16), data.getUint32(20));
  }
  try {
    return await (png ? doc.embedPng(bytes) : doc.embedJpg(bytes));
  } catch (cause) {
    throw new Error('stamp-invalid-image', { cause });
  }
}

/** The anchor is the center in source PDF user space. The longest image edge is the physical diameter. */
export async function embedStamp(doc: PDFDocument, page: PDFPage, stamp: StampInput, anchor: StampAnchor): Promise<StampResult> {
  const mode = visibleStampMode(stamp);
  if (mode === 'hidden') return { mode };
  const geometry = readStampPageGeometry(page);
  const visible = geometry && intersectPageBounds(geometry.media, geometry.crop);
  if (!geometry || !visible || doc !== page.doc ||
      (anchor.userUnit !== undefined && anchor.userUnit !== geometry.userUnit)) throw new Error('stamp-invalid-anchor');
  const position = { ...anchor, userUnit: geometry.userUnit };
  const userUnit = checkAnchor(position);
  if (mode === 'blank-slot') {
    const size = stampReservedDiameter(stamp) / userUnit;
    const bounds = centeredBounds(anchor, size, size);
    assertVisibleBounds(bounds, visible, anchor.avoidBounds);
    if (!anchor.label || !anchor.drawLabel) throw new Error('stamp-missing-label');
    page.drawCircle({ x: anchor.x, y: anchor.y, size: size / 2 - 0.5 / userUnit,
      borderColor: rgb(0.47, 0.51, 0.55), borderWidth: 0.75 / userUnit,
      borderDashArray: [2.5 / userUnit, 2 / userUnit] });
    anchor.drawLabel(anchor.label, anchor.x, anchor.y);
    return { mode, bounds };
  }
  if (stamp.mode !== 'image' || !stamp.bytes) throw new Error('stamp-invalid-image');
  const { opacity = 0.9, multiply = true } = stamp;
  if (!Number.isFinite(opacity) || opacity < 0 || opacity > 1 || typeof multiply !== 'boolean') {
    throw new Error('stamp-invalid-blend');
  }
  const image = await loadStampImage(doc, stamp.bytes, stamp.format);
  const placement = stampImagePlacement(image.width, image.height, position, stamp.diameterMm);
  assertVisibleBounds(placement.bounds, visible, anchor.avoidBounds);
  page.drawImage(image, { ...placement.bounds, opacity, blendMode: multiply ? BlendMode.Multiply : BlendMode.Normal });
  return { mode, ...placement };
}
