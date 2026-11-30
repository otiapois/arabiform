import type { BatchProgress } from '../../core/worker/protocol';

type ProgressCopy = Record<'preflight' | 'zip' | 'merged' | 'split' | 'cancelBatch' | 'resumeBatch' | 'pausedBatch', string>;

export function BatchWorkerProgressSlot({ labels, progress, paused, cancel, resume, resumeDisabled }: {
  labels: ProgressCopy;
  progress?: BatchProgress;
  paused?: boolean;
  cancel: () => void;
  resume?: () => void;
  resumeDisabled: boolean;
}) {
  const phaseLabel = progress && progress.phase !== 'dispatch' ? labels[progress.phase] : undefined;
  return (
    <>
      <p className="sr-only" aria-live="polite" aria-atomic="true">{phaseLabel}</p>
      {progress && phaseLabel && (
        <div className="batch-state">
          <div className="batch-meter">
            <div className="batch-meter-caption" data-testid="batch-progress-status">
              <label htmlFor="batch-meter">{phaseLabel}</label>
              <bdi dir="ltr">{progress.completed} / {progress.total}</bdi>
            </div>
            <progress id="batch-meter" data-testid="batch-progress" data-phase={progress.phase} value={progress.completed} max={progress.total} />
          </div>
          <button type="button" className="button secondary" data-testid="cancel-batch" onClick={cancel}>{labels.cancelBatch}</button>
        </div>
      )}
      {paused && (
        <div className="batch-state">
          <p role="status">{labels.pausedBatch}</p>
          <button type="button" className="button secondary" data-testid="resume-batch"
            disabled={resumeDisabled} onClick={resume}>
            {labels.resumeBatch}
          </button>
        </div>
      )}
    </>
  );
}
