import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFOperator, PDFOperatorNames as Op, PDFString, setDashPattern,
  setFillingGrayscaleColor, setStrokingGrayscaleColor, type PDFPage } from 'pdf-lib';
import { ApprovalSealError, isSealDate, type ApprovalSealSettings } from './approval-seal-settings';
import { appendPositionedText, type AppearanceFont } from './appearances';
import { copyBundledFont } from './bundled-fonts';
import { boundsOverlap, cornerStampLayout, readStampPageGeometry } from './corner-stamp';
import { PRINT_GRAY, type ColorMode } from './monochrome';
import { SEAL_INK_HEX, type SealGeometry, type SealPreset } from './seal-presets';
import { createShaper, fitText, type ArabicRunLayout, type FontBytes, type FontKey } from './shaping';
import { intersectPageBounds, key, number, readBounds, rotationOf, widgetFlags, type RectangleBounds } from './template';

const widthPt = 126;
const heightPt = 44;
const ink = [0.12, 0.23, 0.29].map(number);
const op = PDFOperator.of;

export type SealBatchContext = { date: string; batchId: string };

const sealDimensions = {
  'rectangular-double-border': [126, 54],
  'rounded-badge': [126, 54],
  'circular-ring': [110, 110],
} as const satisfies Record<SealGeometry, readonly [number, number]>;

function physicalSealLayout(
  media: RectangleBounds, crop: RectangleBounds, angle: number, userUnit: number, placement: ApprovalSealSettings['placement'],
  width: number, height: number,
) {
  const layout = cornerStampLayout(media, crop, angle, userUnit, placement, width, height);
  if (!layout || Math.max(...layout.bounds.map(Math.abs)) * Number.EPSILON >= 0.4 / (64 * userUnit)) return undefined;
  const [a, b, c, d, x, y] = layout.matrix;
  return { bounds: layout.bounds, matrix: [a / userUnit, b / userUnit, c / userUnit, d / userUnit, x, y] as const };
}

export function approvalSealLayout(
  media: RectangleBounds, crop: RectangleBounds, angle: number, userUnit: number, placement: ApprovalSealSettings['placement'],
) {
  return physicalSealLayout(media, crop, angle, userUnit, placement, widthPt, heightPt);
}

export function sealPresetLayout(
  media: RectangleBounds, crop: RectangleBounds, trim: RectangleBounds, angle: number, userUnit: number,
  { geometry, placement }: Pick<SealPreset, 'geometry' | 'placement'>,
) {
  if (![...media, ...crop, ...trim, userUnit].every(Number.isFinite) || userUnit <= 0 || !Number.isSafeInteger(angle)) return undefined;
  const printBox = intersectPageBounds(crop, trim);
  const [width, height] = sealDimensions[geometry];
  const layout = printBox && physicalSealLayout(media, printBox, angle, userUnit, placement, width, height);
  // A single-precision renderer must retain a subpixel safety budget at 4x.
  if (!layout || Math.max(...layout.bounds.map(Math.abs)) * userUnit * 2 ** -24 >= 0.125) return undefined;
  return layout;
}

function widgetName(widget: PDFDict): string | undefined {
  const parts: string[] = [];
  const visited = new Set<PDFDict>();
  for (let node: PDFDict | undefined = widget; node && !visited.has(node); node = node.lookupMaybe(key('Parent'), PDFDict)) {
    visited.add(node);
    const name = node.lookup(key('T'));
    if (name instanceof PDFString || name instanceof PDFHexString) parts.unshift(name.decodeText());
  }
  return parts.length ? parts.join('.') : undefined;
}

function planPage(page: PDFPage, pageNumber: number, settings: ApprovalSealSettings, qrFootprint?: RectangleBounds) {
  const unsafeGeometry = () => new ApprovalSealError({ code: 'approval-seal-page-too-small', pageNumber });
  try {
    const geometry = readStampPageGeometry(page);
    if (!geometry) throw unsafeGeometry();
    const { media, crop, angle, userUnit } = geometry;
    const preset = 'version' in settings;
    const trim = preset ? page.node.lookupMaybe(key('TrimBox'), PDFArray) : undefined;
    if (trim && trim.size() !== 4) throw unsafeGeometry();
    const layout = preset ? sealPresetLayout(media, crop, trim ? readBounds(trim) : crop, angle, userUnit, settings)
      : approvalSealLayout(media, crop, angle, userUnit, settings.placement);
    if (!layout) throw unsafeGeometry();
    const annots = page.node.Annots();
    for (let index = 0; annots && index < annots.size(); index++) {
      const widget = annots.lookup(index, PDFDict);
      if (widget.lookupMaybe(key('Subtype'), PDFName) !== key('Widget')) continue;
      const flags = widgetFlags(widget);
      // NoView widgets can still print. Hidden widgets never occupy printable space.
      const hidden = preset ? 2 : 1 | 2;
      if (flags & hidden || flags & 32 && !(flags & 4)) continue;
      // A rotation-independent widget paints in a different frame than its raw rectangle.
      if (preset && rotationOf(angle) && flags & 16) throw unsafeGeometry();
      const rect = widget.lookupMaybe(key('Rect'), PDFArray);
      if (!rect || rect.size() !== 4) throw unsafeGeometry();
      const bounds = readBounds(rect);
      if (!bounds.every(Number.isFinite)) throw unsafeGeometry();
      if (boundsOverlap(layout.bounds, bounds)) {
        throw new ApprovalSealError({ code: 'approval-seal-widget-overlap', pageNumber, fieldName: widgetName(widget) });
      }
    }
    if (qrFootprint && boundsOverlap(layout.bounds, qrFootprint)) throw new ApprovalSealError({ code: 'approval-seal-qr-overlap', pageNumber });
    return layout.matrix;
  } catch (error) {
    if (error instanceof ApprovalSealError) throw error;
    throw unsafeGeometry();
  }
}

export function layoutSealLabels(
  settings: ApprovalSealSettings, shaper: ReturnType<typeof createShaper>, context?: SealBatchContext,
) {
  const textBands = [];
  if ('version' in settings) {
    const [width, height] = sealDimensions[settings.geometry];
    const subline = settings.subline === '{{Date}}' ? context?.date : settings.subline === '{{BatchId}}' ? context?.batchId : undefined;
    if (settings.subline === '{{Date}}' ? !isSealDate(subline)
      : settings.subline === '{{BatchId}}' && !/^[a-f0-9]{8}-[a-f0-9]{8}$/.test(subline ?? '')) {
      throw new ApprovalSealError({ code: 'approval-seal-invalid-settings' });
    }
    const center = height / 2;
    const bands = [
      { text: settings.labelAr, low: 4, high: 19, max: 15 },
      { text: settings.labelEn, low: subline ? -11 : -14, high: subline ? 0 : -2, max: 11 },
      ...(subline ? [{ text: subline, low: -22, high: -13, max: 8 }] : []),
    ];
    for (const { text, low, high, max } of bands) {
      // At the band's furthest edge, the chord is narrowest. Leave four
      // physical points inside the circular outer stroke for both glyph axes.
      const halfWidth = settings.geometry === 'circular-ring'
        ? Math.sqrt((width / 2 - 4) ** 2 - Math.max(Math.abs(low), Math.abs(high)) ** 2) : width / 2 - 8;
      textBands.push({ text, bottom: center + low, top: center + high, max, halfWidth, centerX: width / 2 });
    }
  } else {
    textBands.push(
      { text: settings.labelEn, bottom: 29, top: 39, max: 10, halfWidth: widthPt / 2 - 7, centerX: widthPt / 2 },
      { text: settings.labelAr, bottom: 14, top: 29, max: 13, halfWidth: widthPt / 2 - 7, centerX: widthPt / 2 },
      { text: settings.issueDate, bottom: 5, top: 13, max: 8, halfWidth: widthPt / 2 - 7, centerX: widthPt / 2 },
    );
  }
  return textBands.map(({ text, bottom, top, max, halfWidth, centerX }) => {
    const padding = centerX - halfWidth;
    const placement = fitText(shaper, text, false, { innerWidth: 2 * halfWidth, innerHeight: top - bottom, padding,
      min: 6, max, alignOverride: 'center' });
    if ('code' in placement || !placement.lines[0]?.line.painted) throw new ApprovalSealError({ code: 'approval-seal-text-unrenderable' });
    const lines = placement.lines.map((line) => ({ ...line, baseline: line.baseline + bottom - padding }));
    return { text, lines, size: placement.size };
  });
}

function rectangleFrame(inset: number, weight: number, width: number, height: number) {
  return [op(Op.SetLineWidth, [number(weight)]),
    op(Op.AppendRectangle, [inset, inset, width - 2 * inset, height - 2 * inset].map(number)), op(Op.StrokePath)];
}

function curvedFrame(width: number, height: number, radius: number, weight: number) {
  const inset = weight / 2;
  const right = width - inset;
  const top = height - inset;
  const tangent = radius * (1 - 4 * (Math.SQRT2 - 1) / 3);
  return [
    op(Op.SetLineWidth, [number(weight)]),
    op(Op.MoveTo, [inset + radius, inset].map(number)),
    op(Op.LineTo, [right - radius, inset].map(number)),
    op(Op.AppendBezierCurve, [right - tangent, inset, right, inset + tangent, right, inset + radius].map(number)),
    op(Op.LineTo, [right, top - radius].map(number)),
    op(Op.AppendBezierCurve, [right, top - tangent, right - tangent, top, right - radius, top].map(number)),
    op(Op.LineTo, [inset + radius, top].map(number)),
    op(Op.AppendBezierCurve, [inset + tangent, top, inset, top - tangent, inset, top - radius].map(number)),
    op(Op.LineTo, [inset, inset + radius].map(number)),
    op(Op.AppendBezierCurve, [inset, inset + tangent, inset + tangent, inset, inset + radius, inset].map(number)),
    op(Op.ClosePath), op(Op.StrokePath),
  ];
}

export function prepareApprovalSeal(settings: ApprovalSealSettings, fonts: FontBytes, context?: SealBatchContext,
  arabicLayout?: ArabicRunLayout, colorMode?: ColorMode,
) {
  const labels = layoutSealLabels(settings, createShaper(fonts, 'auto', undefined, arabicLayout), context);
  const preset = 'version' in settings ? settings : undefined;
  const color = preset ? Array.from(SEAL_INK_HEX[preset.ink].slice(1).matchAll(/../g), ([channel]) => number(parseInt(channel, 16) / 255)) : ink;
  const colors = colorMode === 'monochrome-print'
    ? [setStrokingGrayscaleColor(PRINT_GRAY.seal), setFillingGrayscaleColor(PRINT_GRAY.seal)]
    : [op(Op.StrokingColorRgb, color), op(Op.NonStrokingColorRgb, color)];
  const [width, height] = preset ? sealDimensions[preset.geometry] : [widthPt, heightPt];
  // The outer stroke is centered exactly one half-width inside the planned box.
  const border = !preset ? [...rectangleFrame(0.6, 0.75, width, height), ...rectangleFrame(2.7, 0.4, width, height)]
    : preset.geometry === 'rectangular-double-border'
      ? [...rectangleFrame(0.6, 1.2, width, height), ...rectangleFrame(3.4, 0.55, width, height)]
      : curvedFrame(width, height, preset.geometry === 'circular-ring' ? width / 2 - 0.6 : 10, 1.2);
  const families = new Set(labels.flatMap(({ lines }) => lines.flatMap(({ line }) => line.glyphs.map(({ font }) => font))));
  return {
    layout: (pages: readonly PDFPage[], qrFootprints?: readonly RectangleBounds[]) =>
      pages.map((page, index) => planPage(page, index + 1, settings, qrFootprints?.[index])),
    async paint(doc: PDFDocument, matrices: readonly ReturnType<typeof planPage>[]) {
      const refs = await Promise.all([...families].map(async (family) => {
        const bundled = family === 'arabic' ? 'arabic' : 'latin';
        const name = bundled === 'arabic' ? 'ArabiFormApprovalSealNaskh' : 'ArabiFormApprovalSealSans';
        return [family, await copyBundledFont(doc, fonts, bundled, name)] as const;
      }));
      for (const [index, page] of doc.getPages().entries()) {
        const pageFonts = new Map<FontKey, AppearanceFont>(refs.map(([family, ref]) => [family, {
          ref, name: page.node.newFontDictionary('ArabiFormApprovalSeal', ref).decodeText(),
        }]));
        const operators = [op(Op.PushGraphicsState), op(Op.ConcatTransformationMatrix, matrices[index]!.map(number)),
          ...colors];
        if (preset) operators.push(setDashPattern([], 0), op(Op.SetLineJoinStyle, [number(1)]));
        operators.push(...border);
        for (const { text, lines, size } of labels) appendPositionedText(operators, text, lines, size, (family) => pageFonts.get(family)!);
        page.pushOperators(...operators, op(Op.PopGraphicsState));
      }
    },
  };
}
