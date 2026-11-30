import type { deriveGuidedStepState } from '../core/ux/guided-flow';
import type { translator } from './labels';
type Language = ReturnType<typeof translator>;
type Goal = Language['labels']['guided']['quickGoals'][number];
type GoalMode = Goal['mode'] | NonNullable<Goal['alternateMode']>;

export function QuickStart({ language, mode, open }: { language: Language; mode: string; open: (mode: GoalMode) => void }) {
  const { labels: { guided: copy } } = language;
  const current = copy.quickGoals.find((goal) => goal.mode === mode || goal.alternateMode === mode);
  const alternative = current?.alternateMode;
  return <section className="quick-start" aria-labelledby="quick-start-heading">
    <div className="quick-start-heading">
      <h2 id="quick-start-heading">{copy.goals}</h2>
      <a href="#workspace-modes">{copy.tools}</a>
    </div>
    <div className="quick-goals" role="group" aria-labelledby="quick-start-heading">
      {copy.quickGoals.map((goal) => <div key={goal.mode} className="quick-goal">
        <button type="button" data-testid={'goal-' + goal.mode} data-quick-goal={goal.mode} aria-pressed={goal === current}
          aria-describedby={'goal-help-' + goal.mode} onClick={() => open(goal.mode)}>
          {goal.title}
        </button>
        <span id={'goal-help-' + goal.mode} className="sr-only">{goal.description}</span>
      </div>)}
    </div>
    {current && <div className="goal-description">
      <p>{current.description}</p>
      {alternative && <button type="button" className="text-button" data-testid={mode === current.mode ? 'goal-verify' : 'goal-extract-alternative'}
        data-quick-goal={mode === current.mode ? alternative : current.mode}
        onClick={() => open(mode === current.mode ? alternative : current.mode)}>
        {mode === current.mode ? copy.verify : copy.extract}
      </button>}
    </div>}
  </section>;
}

export function GuidedProgress({ language, step, status, nextAction }: {
  language: Language;
  step: ReturnType<typeof deriveGuidedStepState>['step'];
  status: ReturnType<typeof deriveGuidedStepState>['status'];
  nextAction: string;
}) {
  const { labels: { guided: copy } } = language;
  return <section className="guided-progress" aria-label={copy.progress} data-testid="guided-progress" data-step={step} data-status={status}>
    <ol className="guided-steps">
      {copy.steps.map((label, index) => <li key={label} aria-current={index + 1 === step ? 'step' : undefined}
        data-complete={index + 1 < step || undefined}>
        <span className="guided-number" aria-hidden="true">{index + 1 < step ? '✓' : index + 1}</span>
        <span>{label}</span>
        {index + 1 < step && <span className="sr-only">{copy.complete}</span>}
      </li>)}
    </ol>
    <div className="guided-action">
      <p role="status">{nextAction}</p>
      {step === 3 && <a href="#exports">{copy.downloads}</a>}
    </div>
  </section>;
}
