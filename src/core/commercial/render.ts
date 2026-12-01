import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, PDFName, StandardFonts, TextRenderingMode, popGraphicsState, pushGraphicsState, rgb,
  setCharacterSqueeze, setFillingRgbColor, setTextRenderingMode,
  type PDFPage, type PDFFont, type RGB } from 'pdf-lib';
import { appendPositionedText } from '../pdf/appearances';
import { copyBundledFont } from '../pdf/bundled-fonts';
import { createShaper, fitText, type FontBytes, type Placement } from '../pdf/shaping';
import { cleanSafeBidiIssues } from '../prepress/bidi-tokens';
import { embedStamp, stampLabelForTemplate, stampReservedDiameter, type StampBounds, type StampInput, type StampWarning } from '../stamp/embed-stamp';
import { makeFilenames } from '../roster/filenames';
import { applyNumeralPolicy } from '../shaping/numerals';
import { spellTafqeetAmount } from '../tafqeet/engine';
import { appreciationLabels } from './certificate-templates';
import { spellChineseCents } from './chinese-rmb';
import { CommercialError, formatCommercialCents, parseCommercialCents } from './decimal';
import { spellEnglishCents } from './english-words';
import { planCommercialDocument } from './plan';
import { commercialLabels, type CommercialPdfInput, type CommercialTemplateId } from './templates';

export interface BlankCustomPdfInput {
  readonly title: string;
  readonly docLang: 'ar' | 'en' | 'zh';
  readonly sections: {
    readonly header: boolean;
    readonly party: boolean;
    readonly items: boolean;
    readonly totals: boolean;
    readonly stamp: boolean;
  };
  readonly fields: readonly { readonly key: string; readonly label: string; readonly required?: boolean; readonly kind?: 'text' | 'number' | 'date' }[];
  readonly values: Readonly<Record<string, string>>;
  readonly stamp?: StampInput;
}

export interface CommercialFontOptions {
  cjkFont?: Uint8Array;
  loadCjkFont?: () => Promise<Uint8Array>;
  fonts?: FontBytes;
  loadFonts?: () => Promise<FontBytes>;
}

export interface CommercialLayoutElement {
  key: string;
  kind: 'text' | 'rule' | 'stamp';
  bounds: StampBounds;
  text?: string;
}

export interface CommercialLayout {
  pageWidth: number;
  pageHeight: number;
  pages: { elements: CommercialLayoutElement[] }[];
}

export interface PdfDownload {
  bytes: Uint8Array;
  filename: string;
  mimeType: 'application/pdf';
  warnings: readonly StampWarning[];
}

export interface CommercialPdfResult extends PdfDownload {
  layout: CommercialLayout;
}

const pageWidth = 595.28;
const pageHeight = 841.89;
const margin = 42;
const contentWidth = pageWidth - 2 * margin;
const right = pageWidth - margin;
const accent = rgb(0.13, 0.25, 0.41);
const ink = rgb(0.14, 0.17, 0.20);
const muted = rgb(0.36, 0.40, 0.46);
const lineColor = rgb(0.82, 0.85, 0.89);
const graphemes = { en: new Intl.Segmenter('en'), zh: new Intl.Segmenter('zh') };
const wordBoundaries = {
  en: new Intl.Segmenter('en', { granularity: 'word' }),
  zh: new Intl.Segmenter('zh', { granularity: 'word' }),
};

type Face = { font: PDFFont; characters: Set<number> };
type TextBlock = { key: string; face: Face; lines: { text: string; width: number }[]; size: number; lineHeight: number; height: number };
type ArabicTextBlock = { key: string; placement: Placement; height: number; inkTop: number };
type LeftToRightLanguage = keyof typeof commercialLabels;

async function commercialFaces(doc: PDFDocument, language: LeftToRightLanguage, { cjkFont, loadCjkFont }: CommercialFontOptions) {
  if (language === 'en') {
    const regular = doc.embedStandardFont(StandardFonts.Helvetica);
    const bold = doc.embedStandardFont(StandardFonts.HelveticaBold);
    return { regular: { font: regular, characters: new Set(regular.getCharacterSet()) },
      bold: { font: bold, characters: new Set(bold.getCharacterSet()) } };
  }
  const bytes = cjkFont ?? await loadCjkFont?.();
  if (bytes === undefined) throw new CommercialError('missing-cjk-font');
  if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > 1_500_000) throw new CommercialError('invalid-cjk-font');
  try {
    doc.registerFontkit(fontkit);
    const font = await doc.embedFont(bytes, { subset: false });
    const regular = { font, characters: new Set(font.getCharacterSet()) };
    return { regular, bold: regular };
  } catch (cause) {
    throw new CommercialError('invalid-cjk-font', undefined, { cause });
  }
}

function textBlock(text: string, key: string, face: Face, size: number, width: number, language: LeftToRightLanguage): TextBlock {
  // Keep the text advance away from each side of the intended box to allow glyph overhang.
  const inset = size * 0.2;
  const available = width - 2 * inset;
  const measure = (value: string) => face.font.widthOfTextAtSize(value, size);
  const fits = (value: string) => measure(value.trimEnd()) <= available;
  const lineHeight = Math.max(size * 1.45, face.font.heightAtSize(size) + 3);
  const lines: TextBlock['lines'] = [];
  let line = '';
  const finishLine = () => {
    const value = line.trimEnd();
    lines.push({ text: value, width: measure(value) });
    line = '';
  };

  for (const character of text) {
    if (character !== '\n' && !face.characters.has(character.codePointAt(0)!)) throw new CommercialError('missing-glyph', key);
  }
  for (const paragraph of text.split('\n')) {
    for (const { segment } of wordBoundaries[language].segment(paragraph)) {
      if (fits(line + segment)) {
        line += line ? segment : segment.trimStart();
        continue;
      }
      if (line) finishLine();
      if (fits(segment)) {
        line = segment.trimStart();
        continue;
      }
      // A long ID or a long word is split by grapheme so marks stay with their base.
      for (const { segment: glyph } of graphemes[language].segment(segment)) {
        if (!fits(glyph)) throw new CommercialError('layout-overflow', key);
        if (!fits(line + glyph)) finishLine();
        line += glyph;
      }
    }
    finishLine();
  }
  return { key, face, lines, size, lineHeight, height: lines.length * lineHeight };
}

async function arabicCertificateText(doc: PDFDocument, page: PDFPage, options: CommercialFontOptions, alignOverride: 'center' | 'rtl' = 'center') {
  const fonts = options.fonts ?? await options.loadFonts?.();
  if (!fonts) throw new CommercialError('invalid-request', 'fonts');
  const { prepareSealHarfBuzz } = await import('../pdf/seal-harfbuzz');
  const shape = createShaper(fonts, 'auto', undefined, await prepareSealHarfBuzz(fonts));
  const shaper = { ...shape, line: (text: string) => shape.line(text, 'rtl') };
  const selectionGlyph = shape.line('A', 'ltr');
  if (!selectionGlyph?.painted) throw new CommercialError('missing-glyph', 'fonts');
  const arabic = { name: 'ArabiFormCertificateArabic', ref: await copyBundledFont(doc, fonts, 'arabic', 'NotoNaskhArabic-Regular') };
  const latin = { name: 'ArabiFormCertificateLatin', ref: await copyBundledFont(doc, fonts, 'latin', 'NotoSans-Regular') };
  for (const { name, ref } of [arabic, latin]) page.node.setFontDictionary(PDFName.of(name), ref);

  function block(key: string, text: string, size: number, width: number, customAlign = alignOverride): ArabicTextBlock {
    const padding = size * 0.2;
    const placement = fitText(shaper, cleanSafeBidiIssues(text), true, {
      innerWidth: width - padding * 2, innerHeight: pageHeight - 2 * margin,
      padding, min: size, max: size, alignOverride: customAlign,
    });
    if ('code' in placement) {
      const missing = placement.code === 'unsupported-glyph' || placement.code === 'missing-glyphs';
      throw new CommercialError(missing ? 'missing-glyph' : 'layout-overflow', key);
    }
    const inkTop = Math.max(...placement.lines.map(({ baseline, line }) => baseline + line.bounds.maxY * size));
    const inkBottom = Math.min(...placement.lines.map(({ baseline, line }) => baseline + line.bounds.minY * size));
    return { key, placement, inkTop, height: Math.max(size * 1.45, inkTop - inkBottom + 2 * padding) };
  }

  function draw(item: ArabicTextBlock, atTop: number, x: number, color: RGB, elements: CommercialLayoutElement[]) {
    const { size, lines } = item.placement;
    const operators = [pushGraphicsState(), setFillingRgbColor(color.red, color.green, color.blue)];
    const fontFor = (family: 'arabic' | 'latin' | 'custom') => family === 'arabic' ? arabic : latin;
    for (const { line, baseline, origin } of lines) {
      if (!line.painted) continue;
      const placed = { line, origin: x + origin, baseline: atTop - item.inkTop - size * 0.2 + baseline };
      const [left, right] = line.inkX;
      const inkLeft = placed.origin + left * size;
      // One replacement span preserves logical order even in readers that assign
      // ActualText across individually positioned glyphs. The visible ink still
      // comes from the original HarfBuzz glyphs, including their marks.
      appendPositionedText(operators, '', [placed], size, fontFor);
      operators.push(pushGraphicsState(), setTextRenderingMode(TextRenderingMode.Invisible),
        setCharacterSqueeze(100 * (right - left) / selectionGlyph!.bounds.maxX));
      appendPositionedText(operators, line.text, [{ line: selectionGlyph!, origin: inkLeft, baseline: placed.baseline }], size, fontFor);
      operators.push(popGraphicsState());
      elements.push({ key: item.key, kind: 'text', text: line.text.replace(/[\u2068\u2069]/gu, ''),
        bounds: { x: inkLeft, y: placed.baseline + line.bounds.minY * size,
          width: (right - left) * size, height: (line.bounds.maxY - line.bounds.minY) * size } });
    }
    page.pushOperators(...operators, popGraphicsState());
  }
  return { block, draw };
}

export async function buildCommercialPdf(templateId: CommercialTemplateId, input: CommercialPdfInput,
  options: CommercialFontOptions = {}): Promise<CommercialPdfResult> {
  const plan = planCommercialDocument(templateId, input);
  const { language, kind } = plan.definition;
  const leftToRightLanguage = language === 'zh' ? 'zh' : 'en';
  const labels = commercialLabels[leftToRightLanguage];
  const doc = await PDFDocument.create({ updateMetadata: false });
  doc.setTitle(plan.title);
  doc.setLanguage(language === 'zh' ? 'zh-CN' : language);
  const layout: CommercialLayout = { pageWidth, pageHeight, pages: [] };
  const warnings: StampWarning[] = [];
  let page: PDFPage = doc.addPage([pageWidth, pageHeight]);
  const arabic = language === 'ar' ? await arabicCertificateText(doc, page, options) : undefined;
  const faces = arabic ? undefined : await commercialFaces(doc, leftToRightLanguage, options);
  let elements: CommercialLayoutElement[] = [];
  let top = pageHeight - margin;
  layout.pages.push({ elements });

  function addPage() {
    page = doc.addPage([pageWidth, pageHeight]);
    elements = [];
    layout.pages.push({ elements });
    top = pageHeight - margin;
  }

  function reserve(height: number, key: string) {
    if (!Number.isFinite(height) || height > pageHeight - 2 * margin) throw new CommercialError('layout-overflow', key);
    if (top - height < margin) addPage();
  }

  function block(key: string, text: string, size: number, width = contentWidth, strong = false) {
    return arabic ? arabic.block(key, text, size, width) :
      textBlock(text, key, strong ? faces!.bold : faces!.regular, size, width, leftToRightLanguage);
  }

  function draw(item: TextBlock | ArabicTextBlock, atTop: number, x = margin, width = contentWidth,
    align: 'left' | 'right' | 'center' = 'left', color = ink) {
    if ('placement' in item) {
      arabic!.draw(item, atTop, x, color, elements);
      return;
    }
    const { font } = item.face;
    const ascent = font.heightAtSize(item.size, { descender: false });
    const inset = item.size * 0.2;
    for (const [index, line] of item.lines.entries()) {
      if (!line.text) continue;
      const lineTop = atTop - index * item.lineHeight;
      const y = lineTop - ascent - 1;
      const origin = align === 'left' ? x + inset : align === 'right' ? x + width - inset - line.width : x + (width - line.width) / 2;
      page.drawText(line.text, { x: origin, y, font, size: item.size, color });
      elements.push({ key: item.key, kind: 'text', text: line.text,
        bounds: { x: origin - inset, y: lineTop - item.lineHeight, width: line.width + 2 * inset, height: item.lineHeight } });
    }
  }

  function rule(key: string, y: number, x = margin, width = contentWidth, thickness = 0.5, color = lineColor) {
    page.drawLine({ start: { x, y }, end: { x: x + width, y }, thickness, color });
    elements.push({ key, kind: 'rule', bounds: { x: x - thickness / 2, y: y - thickness / 2,
      width: width + thickness, height: thickness } });
  }

  const result = async (): Promise<CommercialPdfResult> => ({
    bytes: await doc.save(), filename: plan.filename, mimeType: 'application/pdf', warnings, layout,
  });

  if (plan.appreciation) {
    const { issuer, recipient, citation } = plan.appreciation;
    top -= 74;
    const section = (key: string, text: string, size: number, after: number, color = ink, strong = false) => {
      const inset = 28;
      const width = contentWidth - 2 * inset;
      const item = block(key, text, size, width, strong);
      if (top - item.height - after < margin) throw new CommercialError('layout-overflow', key);
      draw(item, top, margin + inset, width, 'center', color);
      top -= item.height + after;
    };
    section('companyName', issuer, 15, 24, muted);
    section('title', plan.title, 30, 19, accent, true);
    section('recipientLabel', appreciationLabels[language].recipient, 11, 5, muted);
    section('clientOrEmployee', recipient, 24, 12, accent, true);
    rule('recipientRule', top, pageWidth / 2 - 66, 132, 0.8, accent);
    top -= 14;
    section('description', citation, 14, 18);
    for (const { key, label, value } of [...plan.fields, ...plan.signatureFields]) {
      section(`${key}Label`, label, 9, 1, muted);
      section(key, value, 11, 7);
    }
    const diameter = stampReservedDiameter(plan.stamp);
    if (diameter) {
      top -= 4;
      if (top - diameter < margin) throw new CommercialError('layout-overflow', 'stamp');
      const stamp = await embedStamp(doc, page, plan.stamp, {
        x: pageWidth / 2, y: top - diameter / 2, label: stampLabelForTemplate(templateId),
        drawLabel: (label, x, y) => {
          const width = diameter - 12;
          const item = block('stampLabel', label, 8, width);
          draw(item, y + item.height / 2, x - width / 2, width, 'center', muted);
        },
      });
      if (stamp.mode !== 'hidden') elements.push({ key: 'stamp', kind: 'stamp', bounds: stamp.bounds });
      if (stamp.mode === 'image' && stamp.warning) warnings.push(stamp.warning);
    }
    return result();
  }

  const title = block('title', plan.title, 27, contentWidth, true);
  draw(title, top, margin, contentWidth, 'left', accent);
  top -= title.height + 6;
  rule('titleRule', top, margin, contentWidth, 1.25, accent);
  top -= 13;

  if (plan.companyName) {
    const company = block('companyName', plan.companyName, 16, contentWidth, true);
    reserve(company.height + 10, company.key);
    draw(company, top);
    top -= company.height + 10;
  }
  const gap = 22;
  const halfWidth = (contentWidth - gap) / 2;
  for (let index = 0; index < plan.fields.length; index += 2) {
    const fields = plan.fields.slice(index, index + 2);
    const cells = fields.map(({ key, label, value }) => ({
      label: block(`${key}Label`, label, 9, halfWidth, true),
      value: block(key, value, 11, halfWidth),
    }));
    const height = Math.max(...cells.map(({ label, value }) => label.height + value.height)) + 9;
    reserve(height, fields[0]!.key);
    for (const [column, cell] of cells.entries()) {
      const x = margin + column * (halfWidth + gap);
      draw(cell.label, top, x, halfWidth, 'left', muted);
      draw(cell.value, top - cell.label.height, x, halfWidth);
    }
    top -= height;
  }
  if (plan.fields.length) top -= 5;

  if (plan.rows.length) {
    const lineItems = kind === 'items';
    const showQuantity = plan.rows.some(({ quantity }) => quantity !== undefined);
    const columns = [
      { label: labels.item, width: contentWidth - (lineItems ? 114 : 0) - (showQuantity ? 62 : 0) - 115 },
      ...(showQuantity ? [{ label: labels.quantity, width: 62 }] : []),
      ...(lineItems ? [{ label: labels.unitPrice, width: 114 }] : []),
      { label: labels.amount, width: 115 },
    ];
    const header = columns.map(({ label, width }) => block('itemHeader', label, 9, width, true));
    const headerHeight = Math.max(...header.map(({ height }) => height)) + 12;
    function drawTableRow(cells: readonly (TextBlock | ArabicTextBlock | undefined)[], atTop: number, color = ink) {
      let x = margin;
      for (const [index, { width }] of columns.entries()) {
        const cell = cells[index];
        if (cell) draw(cell, atTop, x, width, index === 0 ? 'left' : 'right', color);
        x += width;
      }
    }

    for (const [index, row] of plan.rows.entries()) {
      const values = [row.description, ...(showQuantity ? [row.quantity] : []),
        ...(lineItems ? [row.unitPrice] : []), row.amount];
      const cells = values.map((value, column) => value === undefined ? undefined :
        block(column === 0 ? row.key : `${row.key}.${columns.length - column === 1 ? 'amount' :
          showQuantity && column === 1 ? 'quantity' : 'unitPrice'}`, value, 10, columns[column]!.width));
      const height = Math.max(...cells.map((cell) => cell?.height ?? 0)) + 10;
      const startsPage = index === 0 || top - height < margin;
      reserve(height + (startsPage ? headerHeight : 0), row.key);
      if (startsPage) {
        rule('tableTop', top - 1);
        drawTableRow(header, top - 5, accent);
        top -= headerHeight;
        rule('tableHeaderRule', top + 2);
      }
      drawTableRow(cells, top - 2);
      top -= height;
      rule('itemRule', top + 3);
    }
    top -= 12;
  }

  if (plan.totals.length && plan.amountInWords !== undefined) {
    const totalLines = plan.totals.map(({ key, label, value }) => {
      const size = key === 'total' ? 14 : 10;
      return { key, label: block(`${key}Label`, label, size, halfWidth, key === 'total'),
        value: block(key, value, size, halfWidth, key === 'total') };
    });
    const wordsLabel = block('amountInWordsLabel', labels.amountInWords, 9, contentWidth, true);
    const amountWords = block('amountInWords', plan.amountInWords, 11);
    const totalHeight = totalLines.reduce((sum, { label, value }) => sum + Math.max(label.height, value.height) + 6, 0);
    reserve(totalHeight + wordsLabel.height + amountWords.height + 12, 'total');
    for (const line of totalLines) {
      const color = line.key === 'total' ? accent : ink;
      draw(line.label, top, margin, halfWidth, 'left', color);
      draw(line.value, top, right - halfWidth, halfWidth, 'right', color);
      top -= Math.max(line.label.height, line.value.height) + 6;
    }
    draw(wordsLabel, top, margin, contentWidth, 'left', muted);
    draw(amountWords, top - wordsLabel.height);
    top -= wordsLabel.height + amountWords.height + 12;
  }

  if (plan.certificateBody) {
    const body = block('certificateBody', plan.certificateBody, 13);
    const closing = block('certificateClosing', '特此证明。', 12);
    reserve(body.height + closing.height + 21, body.key);
    draw(body, top - 5);
    draw(closing, top - body.height - 14);
    top -= body.height + closing.height + 21;
  }

  if (plan.notes) {
    const label = block('notesLabel', labels.notes, 9, contentWidth, true);
    const notes = block('notes', plan.notes, 10);
    reserve(label.height + notes.height + 8, notes.key);
    draw(label, top, margin, contentWidth, 'left', muted);
    draw(notes, top - label.height);
    top -= label.height + notes.height + 8;
  }

  const diameter = stampReservedDiameter(plan.stamp);
  if (diameter || plan.signatureFields.length) {
    const blankSlot = plan.stamp.mode === 'blank-slot';
    const columns = plan.signatureFields.length + (blankSlot ? 1 : 0);
    const width = Math.min(halfWidth, (contentWidth - (columns - 1) * gap) / Math.max(1, columns));
    const signatures = plan.signatureFields.map(({ key, label, value }) => ({
      key, label: block(`${key}Label`, label, 9, width, true), value: block(key, value, 11, width),
    }));
    const signatureHeight = Math.max(0, ...signatures.map(({ label, value }) => label.height + value.height + 15));
    const imageOverlap = diameter && !blankSlot && signatureHeight ? diameter * 0.42 : 0;
    reserve(8 + Math.max(diameter, signatureHeight + imageOverlap), 'signatures');
    top -= 8;
    for (const [index, { key, label, value }] of signatures.entries()) {
      const atTop = top - imageOverlap;
      const x = signatures.length === 1 && !blankSlot ? right - width :
        margin + (blankSlot && (signatures.length === 1 || index === 1) ? index + 1 : index) * (width + gap);
      draw(label, atTop, x, width, 'left', muted);
      draw(value, atTop - label.height, x, width);
      rule(`${key}Rule`, atTop - label.height - value.height - 7, x, width);
    }
    if (diameter) {
      const x = blankSlot ? (signatures.length === 2 ? margin + width + gap + width / 2 :
        signatures.length === 1 ? margin + width / 2 : right - halfWidth / 2) : right - width / 2;
      const result = await embedStamp(doc, page, plan.stamp, {
        x, y: top - diameter / 2,
        label: stampLabelForTemplate(templateId),
        drawLabel: (label, labelX, labelY) => {
          const item = block('stampLabel', label, 8, diameter - 12);
          draw(item, labelY + item.height / 2, labelX - (diameter - 12) / 2, diameter - 12, 'center', muted);
        },
      });
      if (result.mode !== 'hidden') elements.push({ key: 'stamp', kind: 'stamp', bounds: result.bounds });
      if (result.mode === 'image' && result.warning) warnings.push(result.warning);
    }
  }

  return result();
}

export async function buildBlankCustomPdf(
  input: BlankCustomPdfInput,
  options: CommercialFontOptions = {},
): Promise<CommercialPdfResult> {
  const titleText = input.title?.trim();
  if (!titleText) throw new CommercialError('required-field', 'title');
  const language = input.docLang;
  const leftToRightLanguage: LeftToRightLanguage = language === 'zh' ? 'zh' : 'en';
  const doc = await PDFDocument.create({ updateMetadata: false });
  doc.setTitle(titleText);
  doc.setLanguage(language === 'zh' ? 'zh-CN' : language);
  const layout: CommercialLayout = { pageWidth, pageHeight, pages: [] };
  const warnings: StampWarning[] = [];
  const page: PDFPage = doc.addPage([pageWidth, pageHeight]);
  const arabic = language === 'ar' ? await arabicCertificateText(doc, page, options, 'rtl') : undefined;
  const faces = arabic ? undefined : await commercialFaces(doc, leftToRightLanguage, options);
  const elements: CommercialLayoutElement[] = [];
  let top = pageHeight - margin;
  layout.pages.push({ elements });

  function block(key: string, text: string, size: number, width = contentWidth, strong = false, centerAr = false) {
    return arabic
      ? arabic.block(key, text, size, width, centerAr ? 'center' : 'rtl')
      : textBlock(text, key, strong ? faces!.bold : faces!.regular, size, width, leftToRightLanguage);
  }

  function draw(item: TextBlock | ArabicTextBlock, atTop: number, x = margin, width = contentWidth,
    align: 'left' | 'right' | 'center' = 'left', color = ink) {
    if (atTop - item.height < margin) throw new CommercialError('layout-overflow', item.key);
    if ('placement' in item) {
      arabic!.draw(item, atTop, x, color, elements);
      return;
    }
    const { font } = item.face;
    const ascent = font.heightAtSize(item.size, { descender: false });
    const inset = item.size * 0.2;
    for (const [index, line] of item.lines.entries()) {
      if (!line.text) continue;
      const lineTop = atTop - index * item.lineHeight;
      const y = lineTop - ascent - 1;
      const origin = align === 'left' ? x + inset : align === 'right' ? x + width - inset - line.width : x + (width - line.width) / 2;
      page.drawText(line.text, { x: origin, y, font, size: item.size, color });
      elements.push({ key: item.key, kind: 'text', text: line.text,
        bounds: { x: origin - inset, y: lineTop - item.lineHeight, width: line.width + 2 * inset, height: item.lineHeight } });
    }
  }

  function rule(key: string, y: number, x = margin, width = contentWidth, thickness = 0.5, color = lineColor) {
    if (y - thickness / 2 < margin) throw new CommercialError('layout-overflow', key);
    page.drawLine({ start: { x, y }, end: { x: x + width, y }, thickness, color });
    elements.push({ key, kind: 'rule', bounds: { x: x - thickness / 2, y: y - thickness / 2,
      width: width + thickness, height: thickness } });
  }

  const labelOf = (fieldKey: string, fallback: string) =>
    input.fields.find((f) => f.key === fieldKey)?.label || fallback;
  const valOf = (fieldKey: string) => (input.values[fieldKey] ?? '').trim();

  // Document title (always strictly user's template name)
  const titleBlock = block('title', titleText, 24, contentWidth, true);
  draw(titleBlock, top, margin, contentWidth, language === 'ar' ? 'right' : 'left', accent);
  top -= titleBlock.height + 6;
  rule('titleRule', top, margin, contentWidth, 1.25, accent);
  top -= 14;

  // Header section — ONLY rendered when selected AND non-empty
  if (input.sections.header) {
    const company = valOf('companyName');
    if (company) {
      const companyBlock = block('companyName', company, 15, contentWidth, true);
      draw(companyBlock, top, margin, contentWidth, language === 'ar' ? 'right' : 'left', ink);
      top -= companyBlock.height + 10;
    }
  }

  // Party section — ONLY rendered when selected AND non-empty
  if (input.sections.party) {
    const party = valOf('clientOrEmployee');
    if (party) {
      const lbl = block('partyLabel', labelOf('clientOrEmployee', language === 'zh' ? '客户 / 员工' : language === 'ar' ? 'العميل / الموظف' : 'Customer'), 9, contentWidth, true);
      const val = block('clientOrEmployee', party, 11, contentWidth);
      draw(lbl, top, margin, contentWidth, language === 'ar' ? 'right' : 'left', muted);
      draw(val, top - lbl.height, margin, contentWidth, language === 'ar' ? 'right' : 'left', ink);
      top -= lbl.height + val.height + 12;
    }
  }

  // Items section — ONLY rendered when selected AND non-empty
  if (input.sections.items) {
    const itemDesc = valOf('itemDescription');
    if (itemDesc) {
      const lbl = block('itemsLabel', labelOf('itemDescription', language === 'zh' ? '明细项目' : language === 'ar' ? 'البند' : 'Description'), 9, contentWidth, true);
      const val = block('itemDescription', itemDesc, 11, contentWidth);
      rule('itemTop', top);
      top -= 6;
      draw(lbl, top, margin, contentWidth, language === 'ar' ? 'right' : 'left', muted);
      draw(val, top - lbl.height, margin, contentWidth, language === 'ar' ? 'right' : 'left', ink);
      top -= lbl.height + val.height + 12;
      rule('itemBottom', top + 4);
    }
  }

  // Totals section — ONLY rendered when selected AND user entered a valid amount (ZERO fabricated numbers!)
  if (input.sections.totals) {
    const rawPrice = valOf('unitPrice');
    if (rawPrice) {
      const amount = language === 'ar' ? applyNumeralPolicy(rawPrice, 'western-ascii').replaceAll('٫', '.') : rawPrice;
      const cents = parseCommercialCents(amount, 'unitPrice');
      const formatted = language === 'zh'
        ? `¥${formatCommercialCents(cents)}`
        : language === 'ar'
          ? `${formatCommercialCents(cents)} SAR`
          : `$${formatCommercialCents(cents)}`;
      const words = language === 'zh'
        ? spellChineseCents(cents)
        : language === 'ar'
          ? spellTafqeetAmount({ currency: 'SAR', minorUnits: cents }).text
          : spellEnglishCents(cents, 'USD');
      const totalLabelText = labelOf('unitPrice', language === 'zh' ? '金额合计' : language === 'ar' ? 'الإجمالي' : 'Total');
      const wordsLabelText = language === 'zh' ? '人民币大写' : language === 'ar' ? 'المبلغ كتابةً' : 'Amount in words';
      const totalLbl = block('totalLabel', totalLabelText, 10, contentWidth, true);
      const totalVal = block('total', formatted, 15, contentWidth, true);
      const wordsLbl = block('amountInWordsLabel', wordsLabelText, 9, contentWidth, true);
      const wordsVal = block('amountInWords', words, 11, contentWidth);
      draw(totalLbl, top, margin, contentWidth, language === 'ar' ? 'right' : 'left', muted);
      draw(totalVal, top - totalLbl.height, margin, contentWidth, language === 'ar' ? 'right' : 'left', accent);
      top -= totalLbl.height + totalVal.height + 8;
      draw(wordsLbl, top, margin, contentWidth, language === 'ar' ? 'right' : 'left', muted);
      draw(wordsVal, top - wordsLbl.height, margin, contentWidth, language === 'ar' ? 'right' : 'left', ink);
      top -= wordsLbl.height + wordsVal.height + 14;
    }
  }

  // Stamp & signatory — ONLY when stamp section enabled or stamp explicitly chosen
  const signer = input.sections.stamp ? valOf('signerRight') : '';
  const stampInput: StampInput = input.stamp ?? (input.sections.stamp ? { mode: 'blank-slot' } : { mode: 'hidden' });
  const diameter = stampReservedDiameter(stampInput);
  if (signer || diameter) {
    top -= 10;
    const halfWidth = (contentWidth - 22) / 2;
    if (signer) {
      const lbl = block('signerRightLabel', labelOf('signerRight', language === 'zh' ? '授权签字人' : language === 'ar' ? 'المفوّض بالتوقيع' : 'Authorized signatory'), 9, halfWidth, true);
      const val = block('signerRight', signer, 11, halfWidth);
      const x = language === 'ar' ? margin : right - halfWidth;
      draw(lbl, top, x, halfWidth, language === 'ar' ? 'right' : 'left', muted);
      draw(val, top - lbl.height, x, halfWidth, language === 'ar' ? 'right' : 'left', ink);
      rule('signerRightRule', top - lbl.height - val.height - 7, x, halfWidth);
    }
    if (diameter) {
      if (top - diameter < margin) throw new CommercialError('layout-overflow', 'stamp');
      const stampX = language === 'ar' ? right - halfWidth / 2 : margin + halfWidth / 2;
      const stampTplId = language === 'zh' ? 'zh-receipt' : language === 'ar' ? 'receipt-voucher' : 'en-receipt';
      const embedded = await embedStamp(doc, page, stampInput, {
        x: stampX,
        y: top - diameter / 2,
        label: stampLabelForTemplate(stampTplId),
        drawLabel: (label, lx, ly) => {
          const w = diameter - 12;
          const item = block('stampLabel', label, 8, w, false, true);
          draw(item, ly + item.height / 2, lx - w / 2, w, 'center', muted);
        },
      });
      if (embedded.mode !== 'hidden') elements.push({ key: 'stamp', kind: 'stamp', bounds: embedded.bounds });
      if (embedded.mode === 'image' && embedded.warning) warnings.push(embedded.warning);
    }
  }

  const [filename] = makeFilenames([{ title: titleText.replace(/\s+/gu, '-') }], '{{title}}.pdf');
  return {
    bytes: await doc.save(),
    filename: filename!,
    mimeType: 'application/pdf',
    warnings,
    layout,
  };
}
