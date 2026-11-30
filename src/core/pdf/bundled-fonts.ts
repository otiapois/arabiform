import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, PDFObjectCopier, type PDFRef } from 'pdf-lib';
import type { FontBytes } from './shaping';

type FontEntry = Promise<{ source: PDFDocument; ref: PDFRef }>;
const resources = new WeakMap<FontBytes, Map<string, FontEntry>>();

async function embedFontResource(bytes: Uint8Array, name: string) {
  const source = await PDFDocument.create();
  source.registerFontkit(fontkit);
  const font = await source.embedFont(bytes, { subset: false, customName: name });
  await source.flush();
  return { source, ref: font.ref };
}

export async function copyBundledFont(doc: PDFDocument, fonts: FontBytes, family: keyof FontBytes, name: string): Promise<PDFRef> {
  const bank = resources.get(fonts) ?? new Map<string, FontEntry>();
  resources.set(fonts, bank);
  // Only the fully embedded font resource is cached. The row-local copier
  // installs its own references. An earlier template build must not substitute
  // its own BaseFont name for a later batch that reuses the same font bytes.
  const cacheKey = `${family}:${name}`;
  let entry = bank.get(cacheKey);
  if (!entry) {
    entry = embedFontResource(fonts[family], name);
    bank.set(cacheKey, entry);
  }
  const { source, ref } = await entry;
  return PDFObjectCopier.for(source.context, doc.context).copy(ref);
}
