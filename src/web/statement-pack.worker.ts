import {
  createStatementPack,
  STATEMENT_MANIFEST_FILENAME,
  STATEMENT_MERGED_FILENAME,
  STATEMENT_ZIP_FILENAME,
} from '../core/statement/engine';

export type StatementRequest = Parameters<typeof createStatementPack>[0];
type Pack = Awaited<ReturnType<typeof createStatementPack>>;
export type StatementReply =
  | Extract<Pack, { status: 'blocked' }>
  | (Extract<Pack, { status: 'ready' }> & { filenames: { zip: string; pdf: string; manifest: string } })
  | { status: 'error' };

self.addEventListener('message', async ({ data }: MessageEvent<StatementRequest>) => {
  try {
    const pack = await createStatementPack(data);
    if (pack.status === 'blocked') {
      self.postMessage(pack);
      return;
    }
    const reply: StatementReply = {
      ...pack,
      filenames: { zip: STATEMENT_ZIP_FILENAME, pdf: STATEMENT_MERGED_FILENAME, manifest: STATEMENT_MANIFEST_FILENAME },
    };
    const transfer = [pack.zipBytes, pack.mergedPdfBytes, ...pack.documents.map(({ bytes }) => bytes)]
      .map(({ buffer }) => buffer as ArrayBuffer);
    self.postMessage(reply, { transfer });
  } catch {
    self.postMessage({ status: 'error' } satisfies StatementReply);
  }
});
