import { PDFArray, PDFDict, PDFNumber, type PDFPage } from 'pdf-lib';
import { approvalSealLayout, sealPresetLayout } from '../pdf/approval-seal';
import type { ApprovalSealSettings } from '../pdf/approval-seal-settings';
import { decimalNumber, decimalParts, distanceInPoints, subtractDecimals } from '../pdf/decimal-points';
import { qrStampLayout } from '../pdf/qr-stamp';
import type { BatchQrPrintRequest } from '../pdf/qr-settings';
import { key, readBounds, rotationOf, type RectangleBounds } from '../pdf/template';

export const MIN_SAFE_MARGIN_MM = 3;
export const MAX_SAFE_MARGIN_MM = 15;
export const DEFAULT_SAFE_MARGIN_MM = 5;
export const MM_PER_PT = 127 / 360;
export type Rotation = 0 | 90 | 180 | 270;
export type BoxSource = 'explicit' | 'inherited' | 'default-media' | 'default-crop' | 'trim-inset';
export interface PrepressBox {
  source: BoxSource;
  pdf: RectangleBounds;
  pt: RectangleBounds;
  mm: RectangleBounds;
}
export type EdgeDeficits = Record<'left' | 'bottom' | 'right' | 'top', number>;
export type FootprintKind = 'widget' | 'approval-seal' | 'qr-stamp';
export interface PrepressFootprint {
  kind: FootprintKind;
  fieldName?: string;
  widgetIndex?: number;
  box: PrepressBox;
  deficitMm: EdgeDeficits;
}
export type PrepressQrStamp = Pick<BatchQrPrintRequest, 'placement' | 'sizePt'>;

export function isSafeMarginMm(value: number): boolean {
  return Number.isFinite(value) && value >= MIN_SAFE_MARGIN_MM && value <= MAX_SAFE_MARGIN_MM;
}

export function inherited(page: PDFDict, name: string) {
  const visited = new Set<PDFDict>();
  for (let current: PDFDict | undefined = page; current; current = current.lookupMaybe(key('Parent'), PDFDict)) {
    if (visited.has(current)) throw new Error('cycle in page tree');
    visited.add(current);
    if (current.has(key(name))) return { value: current.lookup(key(name)), source: current === page ? 'explicit' : 'inherited' } as const;
  }
}

export function boxBounds(value: unknown): RectangleBounds {
  if (!(value instanceof PDFArray) || value.size() !== 4) throw new Error('invalid page or widget box');
  const bounds = readBounds(value);
  if (!bounds.every(Number.isFinite) || ![bounds[2] - bounds[0], bounds[3] - bounds[1]].every(Number.isFinite)
    || bounds[2] <= bounds[0] || bounds[3] <= bounds[1]) throw new Error('invalid page or widget box');
  return bounds;
}

export function physicalBox(pdf: RectangleBounds, userUnit: number, source: BoxSource): PrepressBox {
  const toPt = (value: number) => decimalNumber(distanceInPoints(0, value, decimalParts(userUnit)));
  const pt = [toPt(pdf[0]), toPt(pdf[1]), toPt(pdf[2]), toPt(pdf[3])] as const;
  if (!pt.every(Number.isFinite)) throw new Error('invalid physical dimensions');
  return { source, pdf, pt, mm: [pt[0] * MM_PER_PT, pt[1] * MM_PER_PT, pt[2] * MM_PER_PT, pt[3] * MM_PER_PT] };
}

export function innerSafeZone(trim: RectangleBounds, userUnit: number, safeMarginMm: number): PrepressBox | undefined {
  const inset = safeMarginMm / (userUnit * MM_PER_PT);
  const bounds = [trim[0] + inset, trim[1] + inset, trim[2] - inset, trim[3] - inset] as const;
  if (bounds[2] > bounds[0] && bounds[3] > bounds[1]) return physicalBox(bounds, userUnit, 'trim-inset');
}

export function safeZoneDeficits(trim: RectangleBounds, bounds: RectangleBounds, rotation: Rotation, userUnit: number, marginMm: number): EdgeDeficits {
  const unit = decimalParts(userUnit);
  const [margin, marginExponent] = decimalParts(marginMm);
  const deficit = (from: number, to: number) => {
    const [clearance, clearanceExponent] = distanceInPoints(from, to, unit);
    // A physical point is exactly 127/360 mm. Compare before rounding to a Number.
    const remaining = subtractDecimals([margin * 360n, marginExponent], [clearance * 127n, clearanceExponent]);
    return remaining[0] > 0n ? decimalNumber(remaining) / 360 : 0;
  };
  const source = [deficit(trim[0], bounds[0]), deficit(trim[1], bounds[1]), deficit(bounds[2], trim[2]), deficit(bounds[3], trim[3])] as const;
  const shift = rotation / 90;
  return { left: source[shift]!, bottom: source[(shift + 1) % 4]!, right: source[(shift + 2) % 4]!, top: source[(shift + 3) % 4]! };
}

export function readPageBoxes(page: PDFPage, safeMarginMm: number) {
  const mediaAttribute = inherited(page.node, 'MediaBox');
  if (!mediaAttribute) throw new Error('missing MediaBox');
  const cropAttribute = inherited(page.node, 'CropBox');
  const rotate = inherited(page.node, 'Rotate')?.value;
  const unit = page.node.lookup(key('UserUnit'));
  if (rotate !== undefined && !(rotate instanceof PDFNumber) || page.node.has(key('UserUnit')) && !(unit instanceof PDFNumber)) throw new Error('invalid page unit or rotation');
  const angle = rotate?.asNumber() ?? 0;
  const rotation = rotationOf(angle) as Rotation;
  const userUnit = unit instanceof PDFNumber ? unit.asNumber() : 1;
  if (!Number.isSafeInteger(angle) || angle % 90 !== 0 || !Number.isFinite(userUnit) || userUnit <= 0) throw new Error('invalid page unit or rotation');
  const media = physicalBox(boxBounds(mediaAttribute.value), userUnit, mediaAttribute.source);
  const crop = cropAttribute ? physicalBox(boxBounds(cropAttribute.value), userUnit, cropAttribute.source) : { ...media, source: 'default-media' as const };
  const printBox = (name: string) => page.node.has(key(name))
    ? physicalBox(boxBounds(page.node.lookup(key(name))), userUnit, 'explicit')
    : { ...crop, source: 'default-crop' as const };
  const trim = printBox('TrimBox');
  const bleed = printBox('BleedBox');
  return { rotation, userUnit, boxes: { media, crop, trim, bleed }, safeZone: innerSafeZone(trim.pdf, userUnit, safeMarginMm) };
}

export function overlayBounds(page: ReturnType<typeof readPageBoxes>, seal?: ApprovalSealSettings, qr?: PrepressQrStamp) {
  const { boxes: { media, crop, trim }, rotation, userUnit } = page;
  const bounds: { kind: FootprintKind; bounds?: RectangleBounds }[] = [];
  if (seal) {
    const layout = 'version' in seal ? sealPresetLayout(media.pdf, crop.pdf, trim.pdf, rotation, userUnit, seal)
      : approvalSealLayout(media.pdf, crop.pdf, rotation, userUnit, seal.placement);
    bounds.push({ kind: 'approval-seal', bounds: layout?.bounds });
  }
  if (qr) {
    try {
      bounds.push({ kind: 'qr-stamp', bounds: qrStampLayout(media.pdf, crop.pdf, rotation, userUnit, qr.placement, qr.sizePt).bounds });
    } catch {
      bounds.push({ kind: 'qr-stamp' });
    }
  }
  return bounds;
}
