import fontkit from '@pdf-lib/fontkit';
import { grayscale, PDFDocument, PDFName, setFillingGrayscaleColor, type PDFOperator, type PDFPage } from 'pdf-lib';
import { appendPositionedText } from '../pdf/appearances';
import { prepareSealHarfBuzz } from '../pdf/seal-harfbuzz';
import { createShaper, textInputDiagnostic, type FontBytes, type PlacedLine } from '../pdf/shaping';
import { LEDGER_NOTICE, type LedgerResult } from './consolidator';
import { buildLedgerAudit, buildLedgerRegisters, type LedgerArtifacts } from './ledger-registers';

export { LEDGER_FILENAMES } from './consolidator';
export { buildLedgerRegisters } from './ledger-registers';

const PAGE: [number, number] = [595.28, 841.89];
const LEFT = 40;
const RIGHT = PAGE[0] - LEFT;
const WIDTH = RIGHT - LEFT;
const HEADER_BOTTOM = 202;
const BODY_BOTTOM = 778;
const COLS = [LEFT, 80, 368, 431, RIGHT] as const;
const SIZE = 10;
const MIN_ROW_HEIGHT = 75;
const textColor = setFillingGrayscaleColor(0.12);
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
type Shaper = ReturnType<typeof createShaper>;
type Line = PlacedLine['line'];
type Alignment = 'left' | 'center' | 'right';

function inkWidth(line: Line, size: number) {
  return (line.bounds.maxX - line.bounds.minX) * size;
}

function inkHeight(line: Line, size: number) {
  return (line.bounds.maxY - line.bounds.minY) * size;
}

function shapeName(shaper: Shaper, name: string, width: number): Line[] | undefined {
  if (textInputDiagnostic(name) || /[\p{Cf}\r\n\t\p{Zl}\p{Zp}]/u.test(name)) return undefined;
  const ends = [0, ...Array.from(graphemes.segment(name), ({ index, segment }) => index + segment.length)];
  const lines: Line[] = [];
  let start = 0;
  let used = 0;
  while (start < ends.length - 1) {
    const whole = shaper.filenameLine(name.slice(ends[start]));
    if (!whole) return undefined;
    if (inkWidth(whole, SIZE) <= width) {
      lines.push(whole);
      used += Math.max(SIZE, inkHeight(whole, SIZE)) + 3;
      break;
    }
    let lo = start + 1;
    let hi = ends.length - 2;
    let selected = start;
    let fitting: Line | undefined;
    while (lo <= hi) {
      const middle = Math.floor((lo + hi) / 2);
      const candidate = shaper.filenameLine(name.slice(ends[start], ends[middle]));
      if (candidate && inkWidth(candidate, SIZE) <= width) {
        selected = middle;
        fitting = candidate;
        lo = middle + 1;
      } else hi = middle - 1;
    }
    if (!fitting) return undefined;
    used += Math.max(SIZE, inkHeight(fitting, SIZE)) + 3;
    if (used > BODY_BOTTOM - HEADER_BOTTOM - 56) return undefined;
    lines.push(fitting);
    start = selected;
  }
  return used <= BODY_BOTTOM - HEADER_BOTTOM - 56 && lines.some(({ painted }) => painted) ? lines : undefined;
}

export async function buildLedgerIndex(result: LedgerResult, fonts: FontBytes): Promise<Uint8Array> {
  if (result.status !== 'ready') throw new Error('ledger-export-blocked');
  const pdf = await PDFDocument.create({ updateMetadata: false });
  pdf.setTitle('ArabiForm Master Custody Index');
  pdf.setSubject(JSON.stringify({ unsigned: true, notice: LEDGER_NOTICE, batches: result.batches }));
  pdf.registerFontkit(fontkit);
  const [arabic, latin, harfBuzz] = await Promise.all([
    pdf.embedFont(fonts.arabic, { subset: false, customName: 'NotoNaskhArabic-Regular' }),
    pdf.embedFont(fonts.latin, { subset: false, customName: 'NotoSans-Regular' }),
    prepareSealHarfBuzz(fonts),
  ]);
  const resources = {
    arabic: { name: 'LedgerArabic', ref: arabic.ref },
    latin: { name: 'LedgerLatin', ref: latin.ref },
  };
  const shaper = createShaper(fonts, 'auto', undefined, harfBuzz);
  const draw = (page: PDFPage, line: Line, x: number, top: number, w: number, h: number, size: number, align: Alignment) => {
    const space = w - inkWidth(line, size);
    const height = inkHeight(line, size);
    if (space < 0 || height > h) throw new Error('ledger-index-layout-overflow');
    const offset = align === 'right' ? space : align === 'center' ? space / 2 : 0;
    const baseline = PAGE[1] - top - (h - height) / 2 - line.bounds.maxY * size;
    const operators: PDFOperator[] = [textColor];
    appendPositionedText(operators, line.text, [{ line, origin: x + offset - line.bounds.minX * size, baseline }], size,
      (font) => resources[font === 'arabic' ? 'arabic' : 'latin']);
    page.pushOperators(...operators);
  };
  const text = (page: PDFPage, value: string, x: number, top: number, w: number, h: number, size: number, align: Alignment) => {
    const line = shaper.line(value, align === 'right' ? 'rtl' : 'ltr');
    if (!line?.painted) throw new Error('ledger-index-unsupported-text');
    draw(page, line, x, top, w, h, size, align);
  };
  const pair = (page: PDFPage, en: string, ar: string, top: number, height: number, size: number) => {
    text(page, en, LEFT + 4, top, WIDTH / 2 - 8, height, size, 'left');
    text(page, ar, LEFT + WIDTH / 2 + 4, top, WIDTH / 2 - 8, height, size, 'right');
  };
  const rule = (page: PDFPage, top: number) => {
    page.drawLine({ start: { x: LEFT, y: PAGE[1] - top }, end: { x: RIGHT, y: PAGE[1] - top },
      thickness: 0.6, color: grayscale(0.72) });
  };
  const collisions = result.issues.filter(({ code }) => code === 'CROSS_BATCH_RECORD_COLLISION');
  const affected = new Set(collisions.flatMap(({ batches }) => batches.map(({ index }) => index)));
  const drift = result.issues.some(({ code }) => code === 'TEMPLATE_HASH_DRIFT');
  const mixed = result.issues.some(({ code }) => code === 'REDACTED_BATCH_MIXED');
  const newPage = () => {
    const page = pdf.addPage(PAGE);
    for (const { name, ref } of Object.values(resources)) page.node.setFontDictionary(PDFName.of(name), ref);
    pair(page, 'Master Custody Index', 'فهرس الحيازة الموحَّد', 37, 29, 21);
    rule(page, 70);
    pair(page, 'Unsigned archive index.', 'فهرس أرشيف غير موقّع.', 76, 16, 11);
    pair(page, 'Hashes identify supplied bytes.', 'تحدّد البصمات البايتات المقدَّمة.', 92, 15, 10);
    pair(page, 'Issuer authenticity requires separate evidence.', 'إثبات هوية الجهة المصدرة يتطلّب دليلًا منفصلًا.', 107, 15, 10);
    pair(page, `Batches: ${result.batches.length}  /  Records: ${result.recordCount}`,
      `الدفعات: ${result.batches.length}  /  السجلات: ${result.recordCount}`, 130, 15, 10);
    pair(page, `Collision keys: ${collisions.length}  /  Template drift: ${drift ? 'yes' : 'no'}`,
      `مفاتيح التعارض: ${collisions.length}  /  اختلاف القوالب: ${drift ? 'نعم' : 'لا'}`, 145, 14, 9);
    pair(page, `Includes mixed redacted batches: ${mixed ? 'yes' : 'no'}`,
      `دفعات محجوبة وغير محجوبة معًا: ${mixed ? 'نعم' : 'لا'}`, 159, 14, 9);
    rule(page, 175);
    const headings = [['Batch', 'دفعة'], ['Source manifest', 'البيان المصدر'], ['Records', 'السجلات'], ['Status', 'الحالة']];
    headings.forEach(([en, ar], index) => {
      const x = COLS[index]! + 4;
      const w = COLS[index + 1]! - x - 4;
      text(page, en!, x, 178, w, 10, 9, 'center');
      text(page, ar!, x, 189, w, 10, 9, 'center');
    });
    rule(page, HEADER_BOTTOM);
    return page;
  };

  let page = newPage();
  let top = HEADER_BOTTOM;
  for (const batch of result.batches) {
    const nameX = COLS[1] + 6;
    const nameW = COLS[2] - nameX - 6;
    const name = shapeName(shaper, batch.name, nameW);
    const nameHeight = name?.reduce((height, line) => height + Math.max(SIZE, inkHeight(line, SIZE)) + 3, 0) ?? 0;
    const rowHeight = Math.max(MIN_ROW_HEIGHT, nameHeight + 42);
    if (top + rowHeight > BODY_BOTTOM) {
      page = newPage();
      top = HEADER_BOTTOM;
    }
    text(page, String(batch.index), LEFT + 4, top + 7, COLS[1] - LEFT - 8, 16, 11, 'center');
    if (name) {
      let lineTop = top + 7;
      for (const line of name) {
        const lineHeight = Math.max(SIZE, inkHeight(line, SIZE)) + 2;
        draw(page, line, nameX, lineTop, nameW, lineHeight, SIZE, 'left');
        lineTop += lineHeight + 1;
      }
    } else {
      text(page, '[Exact name in audit JSON]', nameX, top + 8, nameW, 14, 10, 'left');
      text(page, 'الاسم الحرفي في ملف التدقيق', nameX, top + 22, nameW, 14, 10, 'right');
    }
    text(page, String(batch.recordCount), COLS[2] + 4, top + 7, COLS[3] - COLS[2] - 8, 16, 11, 'center');
    const status = batch.redactedReview ? ['Redacted review', 'مراجعة محجوبة'] : ['Unredacted', 'دون حجب'];
    text(page, status[0]!, COLS[3] + 5, top + 6, RIGHT - COLS[3] - 10, 12, 9, 'left');
    text(page, status[1]!, COLS[3] + 5, top + 18, RIGHT - COLS[3] - 10, 12, 9, 'right');
    if (affected.has(batch.index)) {
      text(page, 'Collision', COLS[3] + 5, top + 30, RIGHT - COLS[3] - 10, 11, 9, 'left');
      text(page, 'تعارض', COLS[3] + 5, top + 30, RIGHT - COLS[3] - 10, 11, 9, 'right');
    }
    const hashTop = top + rowHeight - 28;
    pair(page, 'Template SHA-256', 'بصمة القالب', hashTop, 11, 8);
    text(page, batch.templateSha256, LEFT + 4, hashTop + 11, WIDTH - 8, 12, 9, 'left');
    top += rowHeight;
    rule(page, top);
  }
  const allPages = pdf.getPages();
  allPages.forEach((page, index) => {
    pair(page, `Page ${index + 1} / ${allPages.length}`, `الصفحة ${index + 1} / ${allPages.length}`, 793, 15, 9);
  });
  return pdf.save({ updateFieldAppearances: false });
}

export async function buildLedgerArtifacts(result: LedgerResult, fonts: FontBytes): Promise<LedgerArtifacts> {
  const pdf = await buildLedgerIndex(result, fonts);
  const files = { pdf, ...buildLedgerRegisters(result) };
  return { ...files, audit: await buildLedgerAudit(result, files) };
}
