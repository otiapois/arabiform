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
  const percent = progress && progress.total > 0
    ? Math.min(100, Math.max(0, Math.round((progress.completed / progress.total) * 100)))
    : 0;
  return (
    <>
      <p className="sr-only" aria-live="polite" aria-atomic="true">{phaseLabel}</p>
      {progress && phaseLabel && (
        <div className="batch-state a7-worker-card">
          <div className="batch-meter a7-worker-meter">
            <div className="batch-meter-caption a7-worker-caption" data-testid="batch-progress-status">
              <span className="a7-worker-label-wrap">
                <span className="a7-worker-dot" aria-hidden="true" />
                <label htmlFor="batch-meter">{phaseLabel}</label>
              </span>
              <span className="a7-worker-stats">
                <bdi dir="ltr" className="a7-worker-count">{progress.completed} / {progress.total}</bdi>
                <bdi dir="ltr" className="a7-worker-pct">{percent}%</bdi>
              </span>
            </div>
            <progress
              id="batch-meter"
              className="a7-worker-progress"
              data-testid="batch-progress"
              data-phase={progress.phase}
              value={progress.completed}
              max={progress.total}
            />
          </div>
          <button type="button" className="button secondary a7-worker-cancel" data-testid="cancel-batch" onClick={cancel}>
            {labels.cancelBatch}
          </button>
        </div>
      )}
      {paused && (
        <div className="batch-state a7-worker-card a7-worker-paused">
          <p role="status" className="a7-worker-paused-copy">{labels.pausedBatch}</p>
          <button
            type="button"
            className="button primary a7-worker-resume"
            data-testid="resume-batch"
            disabled={resumeDisabled}
            onClick={resume}
          >
            {labels.resumeBatch}
          </button>
        </div>
      )}
    </>
  );
}
