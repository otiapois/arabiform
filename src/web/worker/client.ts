import type { FourUpOptions, Imposition } from '../../core/pdf';
import type { ArchivePathPlan } from '../../core/archive/path-contract';
import type { GroupingPlan } from '../../core/export/grouping';
import type { PrintEstimateRequest, PrintJobEstimate } from '../../core/export/print-estimator';
import { ApprovalSealError, type ApprovalSealSettings } from '../../core/pdf/approval-seal-settings';
import type { ColorMode } from '../../core/pdf/monochrome';
import type { BatchQrPrintRequest } from '../../core/pdf/qr-settings';
import type { WatermarkSettings } from '../../core/pdf/watermark-settings';
import type { PrintCertificateNames } from '../../core/pdf/print-certificate';
import type { BatchCommand, BatchDispatchResult, BatchInput, BatchMergedResult, BatchPreflightResult, BatchProgress, BatchRequest, BatchResponse,
  BatchResult, BatchSplitResult, BatchZipResult, DispatchRequest, MergeCoverSheet, PreviewPrintOptions } from '../../core/worker/protocol';
import type { RowSelection } from '../../core/worker/row-selection';

export type { BatchDispatchResult, BatchInput, BatchMergedResult, BatchPreflightResult, BatchProgress, BatchRowResult, BatchSplitResult, BatchZipResult, DispatchRequest } from '../../core/worker/protocol';
type ProgressListener = (progress: BatchProgress) => void;

export function createBatchWorker() {
  let worker: Worker | undefined;
  if (typeof Worker === 'function') {
    try {
      worker = new Worker(new URL('../workers/batch-render-worker.ts', import.meta.url), { type: 'module' });
    } catch (error) {
      if (!(error instanceof DOMException) || !['SecurityError', 'NotSupportedError'].includes(error.name)) throw error;
    }
  }
  const fallback = worker ? undefined : new AbortController();
  const processor = fallback && import('../../core/worker/batch').then(({ createBatchProcessor }) => createBatchProcessor());
  const waiting = new Map<number, { resolve: (value: BatchResult) => void; reject: (reason: Error) => void; onProgress?: ProgressListener }>();
  let nextId = 0;
  let stopped: Error | undefined;

  function stop(reason: Error) {
    if (stopped) return;
    stopped = reason;
    worker?.terminate();
    fallback?.abort(reason);
    for (const request of waiting.values()) request.reject(reason);
    waiting.clear();
  }

  worker?.addEventListener('message', ({ data }: MessageEvent<BatchResponse>) => {
    const request = waiting.get(data.id);
    if (!request) return;
    if (data.kind === 'progress') {
      request.onProgress?.(data.progress);
      return;
    }
    waiting.delete(data.id);
    if (data.kind === 'error') request.reject(data.approvalSealProblem ? new ApprovalSealError(data.approvalSealProblem) : new Error(data.message));
    else request.resolve(data.result);
  });
  worker?.addEventListener('error', (event) => {
    event.preventDefault();
    stop(new Error(event.message || 'batch-worker-failed'));
  });
  worker?.addEventListener('messageerror', () => stop(new Error('batch-worker-message-failed')));

  function send(command: BatchCommand, onProgress?: ProgressListener): Promise<BatchResult> {
    if (stopped) return Promise.reject(stopped);
    if (processor && fallback) {
      return processor.then(process => {
        fallback.signal.throwIfAborted();
        return process(command, progress => {
          if (!stopped) onProgress?.(progress);
        }, fallback.signal);
      }).then(result => {
        fallback.signal.throwIfAborted();
        return result;
      });
    }
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      waiting.set(id, { resolve, reject, onProgress });
      try {
        worker!.postMessage({ ...command, id } satisfies BatchRequest);
      } catch (error) {
        waiting.delete(id);
        reject(error);
      }
    });
  }

  return {
    preflight: (input: BatchInput, onProgress?: ProgressListener) => send({ phase: 'preflight', input }, onProgress) as Promise<BatchPreflightResult>,
    preview: (rowIndex: number, options?: PreviewPrintOptions) => send({ phase: 'preview', rowIndex, ...options }) as Promise<Uint8Array | undefined>,
    estimate: (request: PrintEstimateRequest) => send({ phase: 'estimate', ...request }) as Promise<PrintJobEstimate>,
    zip: (filenames: readonly string[], onProgress?: ProgressListener, flattenZip = false, watermark?: WatermarkSettings, rowSelection?: RowSelection, qrStamp?: BatchQrPrintRequest, grouping?: GroupingPlan, approvalSeal?: ApprovalSealSettings, colorMode?: ColorMode, archivePaths?: ArchivePathPlan) =>
      send({ phase: 'zip', filenames, flattenZip, watermark, rowSelection, qrStamp, grouping, approvalSeal,
        ...(colorMode && { colorMode }), ...(archivePaths && { archivePaths }) }, onProgress) as Promise<BatchZipResult>,
    dispatch: (request: DispatchRequest, onProgress?: ProgressListener) =>
      send({ ...request, phase: 'dispatch' }, onProgress) as Promise<BatchDispatchResult>,
    merged: (onProgress?: ProgressListener, coverSheet?: MergeCoverSheet, watermark?: WatermarkSettings, rowSelection?: RowSelection, qrStamp?: BatchQrPrintRequest, imposition?: Imposition, approvalSeal?: ApprovalSealSettings, fourUp?: FourUpOptions, colorMode?: ColorMode) =>
      send({ phase: 'merged', coverSheet, watermark, rowSelection, qrStamp, imposition, approvalSeal, ...(fourUp && { fourUp }), ...(colorMode && { colorMode }) }, onProgress) as Promise<BatchMergedResult>,
    split: (grouping: GroupingPlan, onProgress?: ProgressListener, coverSheet?: MergeCoverSheet, watermark?: WatermarkSettings, rowSelection?: RowSelection, qrStamp?: BatchQrPrintRequest, imposition?: Imposition, approvalSeal?: ApprovalSealSettings, fourUp?: FourUpOptions, colorMode?: ColorMode) =>
      send({ phase: 'split', grouping, coverSheet, watermark, rowSelection, qrStamp, imposition, approvalSeal, ...(fourUp && { fourUp }), ...(colorMode && { colorMode }) }, onProgress) as Promise<BatchSplitResult>,
    certificate: ({ bytes, mergedPdfSha256 }: Pick<BatchMergedResult, 'bytes' | 'mergedPdfSha256'>, names: PrintCertificateNames) =>
      send({ phase: 'certificate', merged: { bytes, mergedPdfSha256 }, names }) as Promise<Uint8Array>,
    dispose: () => stop(new DOMException('Batch canceled', 'AbortError')),
  };
}
