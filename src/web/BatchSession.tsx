import { memo, useLayoutEffect } from 'react';
import { useBatchRenderWorker } from './useBatchRenderWorker';

export type BatchPublication = {
  batch: Parameters<typeof useBatchRenderWorker>[0];
  job: ReturnType<typeof useBatchRenderWorker>;
};

export default memo(function BatchSession({ batch, selected, output, sealPreviewBlocked, publish }: {
  batch: Parameters<typeof useBatchRenderWorker>[0];
  selected: number;
  output: Parameters<typeof useBatchRenderWorker>[2];
  sealPreviewBlocked: boolean;
  publish: (publication: BatchPublication) => void;
}) {
  const job = useBatchRenderWorker(batch, selected, output, sealPreviewBlocked);
  // Publish before paint. The memo boundary keeps a parent update from starting another publication.
  useLayoutEffect(() => publish({ batch, job }), [batch, job, publish]);
  return null;
});
