import { PDFArray, PDFDict, PDFName, PDFStream, type PDFObject } from 'pdf-lib';
import { key } from '../pdf/template';

export type FontEmbedding = 'embedded-subset' | 'embedded-full' | 'standard-14-unembedded' | 'custom-unembedded';
export interface PrepressFont {
  resourceName: string;
  resourcePath: string;
  baseFont: string;
  embedding: FontEmbedding;
}

const standard14 = new Set(['Courier', 'Courier-Bold', 'Courier-Oblique', 'Courier-BoldOblique', 'Helvetica', 'Helvetica-Bold',
  'Helvetica-Oblique', 'Helvetica-BoldOblique', 'Times-Roman', 'Times-Bold', 'Times-Italic', 'Times-BoldItalic', 'Symbol', 'ZapfDingbats']);
const fontProgramKeys = ['FontFile', 'FontFile2', 'FontFile3'];
const subsetName = /^[A-Z]{6}\+/u;

function fontEmbedding(font: PDFDict) {
  const descendants = font.lookupMaybe(key('DescendantFonts'), PDFArray);
  const programFonts = descendants ? descendants.asArray().map((_, index) => descendants.lookup(index, PDFDict)) : [font];
  const subtype = font.lookupMaybe(key('Subtype'), PDFName)?.decodeText();
  const baseFont = font.lookupMaybe(key('BaseFont'), PDFName)?.decodeText() ?? '';
  const descriptors = programFonts.map((dict) => dict.lookupMaybe(key('FontDescriptor'), PDFDict));
  const embedded = subtype === 'Type3'
    ? Boolean(font.lookupMaybe(key('CharProcs'), PDFDict)?.keys().length)
    : descriptors.length > 0 && descriptors.every((descriptor) => fontProgramKeys.some((name) => {
      const program = descriptor?.lookup(key(name));
      return program instanceof PDFStream && program.getContentsSize() > 0;
    }));
  const tagged = [baseFont, ...programFonts.map((dict) => dict.lookupMaybe(key('BaseFont'), PDFName)?.decodeText() ?? ''),
    ...descriptors.map((dict) => dict?.lookupMaybe(key('FontName'), PDFName)?.decodeText() ?? '')].some((name) => subsetName.test(name));
  const embedding: FontEmbedding = embedded ? tagged ? 'embedded-subset' : 'embedded-full'
    : standard14.has(baseFont) && (!subtype || subtype === 'Type1') ? 'standard-14-unembedded' : 'custom-unembedded';
  return { baseFont, embedding };
}

export function collectResourceFonts(resources: PDFDict | undefined, formResources: PDFDict | undefined, annotations: readonly PDFDict[]): PrepressFont[] {
  const findings: PrepressFont[] = [];
  const pending: { node: PDFObject; path: string; kind: 'resources' | 'appearance' | 'graphic' }[] = [];
  if (resources) pending.push({ node: resources, path: 'Page/Resources', kind: 'resources' });
  if (formResources) pending.push({ node: formResources, path: 'AcroForm/DR', kind: 'resources' });
  for (const [index, annotation] of annotations.entries()) {
    const appearance = annotation.lookupMaybe(key('AP'), PDFDict);
    if (appearance) pending.push({ node: appearance, path: `Widget/${index + 1}/AP`, kind: 'appearance' });
  }
  const visited = new Map<PDFObject, Set<string>>();
  const report = (font: PDFDict, resourceName: string, resourcePath: string) => {
    findings.push({ resourceName, resourcePath, ...fontEmbedding(font) });
    if (font.lookup(key('Subtype')) === key('Type3')) {
      const glyphResources = font.lookupMaybe(key('Resources'), PDFDict);
      if (glyphResources) pending.push({ node: glyphResources, path: `${resourcePath}/${resourceName}/Resources`, kind: 'resources' });
    }
  };
  while (pending.length) {
    const { node, path, kind } = pending.pop()!;
    const kinds = visited.get(node) ?? new Set<string>();
    if (kinds.has(kind)) continue;
    kinds.add(kind);
    visited.set(node, kinds);
    const dict = node instanceof PDFStream ? node.dict : node;
    if (!(dict instanceof PDFDict)) continue;
    if (kind === 'resources') {
      const fonts = dict.lookupMaybe(key('Font'), PDFDict);
      for (const name of fonts?.keys() ?? []) report(fonts!.lookup(name, PDFDict), name.decodeText(), path);
      const states = dict.lookupMaybe(key('ExtGState'), PDFDict);
      for (const name of states?.keys() ?? []) {
        const font = states!.lookup(name, PDFDict).lookupMaybe(key('Font'), PDFArray)?.lookupMaybe(0, PDFDict);
        if (font) report(font, name.decodeText(), `${path}/ExtGState`);
      }
      for (const type of ['XObject', 'Pattern']) {
        const nested = dict.lookupMaybe(key(type), PDFDict);
        for (const name of nested?.keys() ?? []) {
          const node = nested!.lookup(name);
          if (node) pending.push({ node, path: `${path}/${type}/${name.decodeText()}`, kind: 'graphic' });
        }
      }
    } else if (kind === 'appearance' && node instanceof PDFDict) {
      for (const name of node.keys()) {
        const child = node.lookup(name);
        if (child) pending.push({ node: child, path: `${path}/${name.decodeText()}`, kind: 'appearance' });
      }
    } else {
      const nested = dict.lookupMaybe(key('Resources'), PDFDict);
      if (nested) pending.push({ node: nested, path: `${path}/Resources`, kind: 'resources' });
    }
  }
  return findings.sort((a, b) => a.resourcePath < b.resourcePath ? -1 : a.resourcePath > b.resourcePath ? 1
    : a.resourceName < b.resourceName ? -1 : a.resourceName > b.resourceName ? 1 : 0);
}
