import type { P2PdfRequest, P2ZipDownload, PdfDownload } from '../core/commercial/index';
import { saveDownload } from './resources';

export { removeWhiteBackgroundRgba } from './stamp/remove-white-bg';

const localFonts = {
  loadFonts: () => import('./bundled-assets').then(({ loadFonts }) => loadFonts()),
  loadCjkFont: () => import('./cjk-font').then(({ loadCjkFont }) => loadCjkFont()),
};

export async function createP2PdfDownload(request: P2PdfRequest): Promise<PdfDownload> {
  const engine = await import('../core/commercial/index');
  return engine.createP2PdfDownload(request, localFonts);
}

export async function createP2ZipDownload(requests: readonly P2PdfRequest[], filename?: string): Promise<P2ZipDownload> {
  const engine = await import('../core/commercial/index');
  return engine.createP2ZipDownload(requests, localFonts, filename);
}

export async function createP2MergedDownload(requests: readonly P2PdfRequest[], filename?: string): Promise<PdfDownload> {
  const engine = await import('../core/commercial/index');
  return engine.createP2MergedPdf(requests, localFonts, filename);
}

export function saveP2Download(artifact: PdfDownload | P2ZipDownload) {
  saveDownload(artifact.bytes, artifact.filename, artifact.mimeType);
}
