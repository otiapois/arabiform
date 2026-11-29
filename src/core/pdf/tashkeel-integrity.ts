import { PDFDocument } from 'pdf-lib';
import type { FontIntegrity } from '../prepress/bidi-preflight';
import { embeddedCustomProgram, embedCustomFont, loadCustomFont, type CustomFont } from './custom-font';
import { prepareHarfBuzzFont } from './seal-harfbuzz';
import { createShaper, type BundledFontKey, type FontBytes, type TashkeelLayout } from './shaping';

type HarfBuzzFont = Awaited<ReturnType<typeof prepareHarfBuzzFont>>;
type ShapedRun = NonNullable<ReturnType<HarfBuzzFont>>;
type Proof = { text: string; direction: 'rtl' | 'ltr'; run: ShapedRun };
const fontEngines = new WeakMap<Uint8Array, Promise<HarfBuzzFont>>();

function fontEngine(bytes: Uint8Array) {
  const cached = fontEngines.get(bytes);
  if (cached) return cached;
  const engine = prepareHarfBuzzFont(bytes);
  fontEngines.set(bytes, engine);
  return engine;
}

export function sameMarkShaping(full: ShapedRun, candidate: ShapedRun | undefined, map?: ReadonlyMap<number, number>): boolean {
  return Boolean(candidate && candidate.glyphs.length === full.glyphs.length && full.positions.every((position, index) => {
    const actual = candidate.positions[index]!;
    const { minX, minY, maxX, maxY } = candidate.glyphs[index]!.bbox;
    const expected = full.glyphs[index]!.bbox;
    return actual.id === (map ? map.get(position.id) : position.id) && actual.cluster === position.cluster
      && actual.xAdvance === position.xAdvance && actual.yAdvance === position.yAdvance && actual.xOffset === position.xOffset && actual.yOffset === position.yOffset
      && minX === expected.minX && minY === expected.minY && maxX === expected.maxX && maxY === expected.maxY;
  }));
}

export function prepareTashkeelSession(shape: HarfBuzzFont, custom?: CustomFont) {
  const proofs = new Map<string, Proof | undefined>();
  const layout: TashkeelLayout = { font: custom ? 'custom' : 'arabic', layout(text, direction) {
    const key = direction + '\0' + text;
    if (proofs.has(key)) return proofs.get(key)?.run;
    const run = shape(text, direction);
    const marks = [...text.matchAll(/[\u064b-\u065f]/gu)];
    // HB can substitute a combined mark glyph. Prove that each original
    // mark affects the glyph sequence or its painted positioning.
    const preserved = run && marks.every(({ 0: mark, index: offset }) => {
      if (custom && !custom.face.hasGlyphForCodePoint(mark.codePointAt(0)!)) return false;
      const without = shape(text.slice(0, offset) + text.slice(offset + mark.length), direction);
      return !without || without.glyphs.length !== run.glyphs.length || run.positions.some((position, index) => {
        const other = without.positions[index]!;
        return other.id !== position.id || other.xAdvance !== position.xAdvance
          || other.xOffset !== position.xOffset || other.yOffset !== position.yOffset;
      });
    });
    const proof = preserved ? { text, direction, run } : undefined;
    proofs.set(key, proof);
    return proof?.run;
  } };
  return { layout, proofs };
}

export async function prepareTashkeelEngine(fonts: FontBytes, custom?: CustomFont) {
  return fontEngine(custom?.bytes ?? fonts.arabic);
}

export async function embedTashkeelFont(
  doc: PDFDocument, custom: CustomFont, name: string, ids: Set<number>, marked: ReturnType<typeof prepareTashkeelSession>,
) {
  const proofs = [...marked.proofs.values()].filter((proof): proof is Proof => proof !== undefined);
  if (!proofs.length) return { font: await embedCustomFont(doc, custom, name, ids), integrity: undefined };
  const candidateDoc = await PDFDocument.create();
  const probeIds = new Set(ids);
  for (const { run } of proofs) for (const { id } of run.glyphs) probeIds.add(id);
  // A failure to encode a verified SFNT subset can still use the original
  // full program. The failed candidate lives only in the scratch document.
  let candidateMatches = false;
  try {
    const candidate = await embedCustomFont(candidateDoc, custom, name, probeIds);
    const program = embeddedCustomProgram(candidateDoc, candidate.ref, custom.cff);
    const shape = await prepareHarfBuzzFont(program.bytes);
    candidateMatches = proofs.every(({ text, direction, run }) => sameMarkShaping(run, shape(text, direction), candidate.cids));
  } catch {
    candidateMatches = false;
  }
  if (candidateMatches) return { font: await embedCustomFont(doc, custom, name, probeIds), integrity: 'verified-subset' as const };

  const font = await embedCustomFont(doc, custom, name, ids, true);
  const full = embeddedCustomProgram(doc, font.ref, custom.cff).bytes;
  if (full.length !== custom.bytes.length || full.some((byte, index) => byte !== custom.bytes[index])) throw new Error('custom-font-full-bytes');
  const shape = await prepareHarfBuzzFont(full);
  if (!proofs.every(({ text, direction, run }) => sameMarkShaping(run, shape(text, direction)))) throw new Error('custom-font-full-mark-shaping');
  return { font, integrity: 'fallback-full' as const };
}

export function createFontIntegrityVerifier(fonts: FontBytes, preferred: BundledFontKey | 'auto', customBytes?: Uint8Array) {
  const cached = new Map<string, Promise<FontIntegrity>>();
  const verify = async (value: string): Promise<FontIntegrity> => {
    try {
      const custom = customBytes && loadCustomFont(customBytes);
      const engine = await prepareTashkeelEngine(fonts, custom);
      const marked = prepareTashkeelSession(engine, custom);
      const shaper = createShaper(fonts, preferred, custom?.face, undefined, marked.layout);
      const lines = value.replaceAll('\t', '    ').split(/\r\n|[\r\n\u2028\u2029]/u).map((paragraph) => shaper.line(paragraph));
      if (lines.some((line) => !line) || !marked.proofs.size || [...marked.proofs.values()].some((proof) => !proof)) return 'unsupported';
      if (!custom) return 'verified-full';
      const ids = new Set(lines.flatMap((line) => line!.glyphs.map(({ id }) => id)));
      const scratch = await PDFDocument.create();
      const { integrity } = await embedTashkeelFont(scratch, custom, 'ArabiFormMarkCheck', ids, marked);
      return integrity ?? 'unsupported';
    } catch {
      return 'unsupported';
    }
  };
  return (value: string) => {
    const previous = cached.get(value);
    if (previous) return previous;
    const pending = verify(value);
    cached.set(value, pending);
    return pending;
  };
}
