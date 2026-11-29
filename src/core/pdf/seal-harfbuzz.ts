import { harfBuzzWasm } from './vendor/harfbuzz-bytes';
import type { ArabicRunLayout, FontBytes } from './shaping';

interface HarfBuzzExports {
  memory: WebAssembly.Memory;
  __wasm_call_ctors(): void;
  malloc(size: number): number;
  free(pointer: number): void;
  hb_blob_create(data: number, length: number, mode: number, userData: number, destroy: number): number;
  hb_blob_destroy(blob: number): void;
  hb_face_create(blob: number, index: number): number;
  hb_face_get_upem(face: number): number;
  hb_face_destroy(face: number): void;
  hb_font_create(face: number): number;
  hb_font_destroy(font: number): void;
  hb_font_set_scale(font: number, x: number, y: number): void;
  hb_buffer_create(): number;
  hb_buffer_destroy(buffer: number): void;
  hb_buffer_add_utf8(buffer: number, text: number, length: number, start: number, count: number): void;
  hb_buffer_set_direction(buffer: number, direction: number): void;
  hb_buffer_guess_segment_properties(buffer: number): void;
  hb_buffer_get_length(buffer: number): number;
  hb_buffer_get_glyph_infos(buffer: number, length: number): number;
  hb_buffer_get_glyph_positions(buffer: number, length: number): number;
  hb_font_get_glyph_extents(font: number, glyph: number, target: number): number;
  hb_shape(font: number, buffer: number, features: number, count: number): void;
}

const encode = new TextEncoder();
const glyphRecordBytes = 20;
let runtime: Promise<HarfBuzzExports> | undefined;

async function initialize(): Promise<HarfBuzzExports> {
  const bytes = Uint8Array.from(atob(harfBuzzWasm), (character) => character.charCodeAt(0));
  let engine: HarfBuzzExports | undefined;
  const unexpectedExit = () => { throw new Error('HarfBuzz stopped unexpectedly.'); };
  const { instance } = await WebAssembly.instantiate(bytes, {
    wasi_snapshot_preview1: { proc_exit: unexpectedExit },
    env: {
      _abort_js: unexpectedExit,
      _emscripten_runtime_keepalive_clear: () => undefined,
      _setitimer_js: () => 0,
      emscripten_resize_heap: (size: number) => {
        const heap = engine?.memory;
        if (!heap) return 0;
        try {
          if (size > heap.buffer.byteLength) heap.grow(Math.ceil((size - heap.buffer.byteLength) / 65_536));
          return 1;
        } catch {
          return 0;
        }
      },
    },
  });
  engine = instance.exports as unknown as HarfBuzzExports;
  engine.__wasm_call_ctors();
  return engine;
}

export async function prepareSealHarfBuzz(fonts: FontBytes): Promise<ArabicRunLayout> {
  return prepareHarfBuzzFont(fonts.arabic);
}

export async function prepareHarfBuzzFont(bytes: Uint8Array) {
  const engine = await (runtime ??= initialize());
  return (text: string, direction: 'rtl' | 'ltr') => {
    const utf8 = encode.encode(text);
    // One allocation for the borrowed font bytes, UTF-8 input and the 4-int extents result.
    const textOffset = bytes.length + 16;
    const memory = engine.malloc(textOffset + utf8.length);
    if (!memory) return undefined;
    const fontData = memory + 16;
    let blob = 0, face = 0, font = 0, buffer = 0;
    try {
      const heap = new Uint8Array(engine.memory.buffer);
      heap.set(bytes, fontData);
      heap.set(utf8, memory + textOffset);
      // HB_MEMORY_MODE_READONLY borrows fontData until the blob is released.
      blob = engine.hb_blob_create(fontData, bytes.length, 1, 0, 0);
      face = engine.hb_face_create(blob, 0);
      font = engine.hb_font_create(face);
      buffer = engine.hb_buffer_create();
      const upem = engine.hb_face_get_upem(face);
      engine.hb_font_set_scale(font, upem, upem);
      engine.hb_buffer_add_utf8(buffer, memory + textOffset, utf8.length, 0, utf8.length);
      engine.hb_buffer_set_direction(buffer, direction === 'rtl' ? 5 : 4);
      engine.hb_buffer_guess_segment_properties(buffer);
      engine.hb_shape(font, buffer, 0, 0);

      const count = engine.hb_buffer_get_length(buffer);
      const ids = engine.hb_buffer_get_glyph_infos(buffer, 0);
      const positions = engine.hb_buffer_get_glyph_positions(buffer, 0);
      if (!count || !ids || !positions) return undefined;
      const view = new DataView(engine.memory.buffer);
      const metrics = Array.from({ length: count }, (_, index) => {
        const offset = index * glyphRecordBytes;
        return {
          id: view.getUint32(ids + offset, true),
          cluster: view.getUint32(ids + offset + 8, true),
          xAdvance: view.getInt32(positions + offset, true),
          yAdvance: view.getInt32(positions + offset + 4, true),
          xOffset: view.getInt32(positions + offset + 8, true),
          yOffset: view.getInt32(positions + offset + 12, true),
        };
      });
      const glyphs = [];
      for (const { id } of metrics) {
        if (!id || !engine.hb_font_get_glyph_extents(font, id, memory)) return undefined;
        const extents = new DataView(engine.memory.buffer);
        const x = extents.getInt32(memory, true), y = extents.getInt32(memory + 4, true);
        const right = x + extents.getInt32(memory + 8, true), bottom = y + extents.getInt32(memory + 12, true);
        glyphs.push({ id, bbox: { minX: Math.min(x, right), maxX: Math.max(x, right), minY: Math.min(y, bottom), maxY: Math.max(y, bottom) } });
      }
      return { glyphs, positions: metrics };
    } finally {
      if (buffer) engine.hb_buffer_destroy(buffer);
      if (font) engine.hb_font_destroy(font);
      if (face) engine.hb_face_destroy(face);
      if (blob) engine.hb_blob_destroy(blob);
      engine.free(memory);
    }
  };
}
