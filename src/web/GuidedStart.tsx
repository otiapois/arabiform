import { QUICK_START_GOALS, deriveGuidedStepState, generateQuickStarterCsv } from '../core/ux/guided-flow';
import type { translator } from './labels';
import { saveDownload } from './resources';

const terms = ['AcroForm', 'DeviceGray', '4-Up Cut-and-Stack', 'Lookup Table', 'Custody SHA-256'];

type Language = ReturnType<typeof translator>;
type Goal = typeof QUICK_START_GOALS[number];
type GoalMode = Goal['mode'] | NonNullable<Goal['alternateMode']>;

export function QuickStart({ language, mode, open }: { language: Language; mode: string; open: (mode: GoalMode) => void }) {
  const { arabic, labels: { guided: copy } } = language;
  const locale = arabic ? 'ar' : 'en';
  const current = QUICK_START_GOALS.find((goal) => goal.mode === mode || goal.alternateMode === mode);
  const alternative = current?.alternateMode;
  return <section className="quick-start" aria-labelledby="quick-start-heading">
    <div className="quick-start-heading">
      <h2 id="quick-start-heading">{copy.goals}</h2>
      <a href="#workspace-modes">{copy.tools}</a>
    </div>
    <div className="quick-goals" role="group" aria-labelledby="quick-start-heading">
      {QUICK_START_GOALS.map((goal) => <div key={goal.mode} className="quick-goal">
        <button type="button" data-testid={'goal-' + goal.mode} aria-pressed={goal === current}
          aria-describedby={'goal-help-' + goal.mode} onClick={() => open(goal.mode)}>
          {goal.title[locale]}
        </button>
        <span id={'goal-help-' + goal.mode} className="sr-only">{goal.description[locale]}</span>
      </div>)}
    </div>
    {current && <div className="goal-description">
      <p>{current.description[locale]}</p>
      {alternative && <button type="button" className="text-button" data-testid={mode === current.mode ? 'goal-verify' : 'goal-extract-alternative'}
        onClick={() => open(mode === current.mode ? alternative : current.mode)}>
        {mode === current.mode ? copy.verify : copy.extract}
      </button>}
    </div>}
  </section>;
}

export function GuidedProgress({ language, input }: { language: Language; input: Parameters<typeof deriveGuidedStepState>[0] }) {
  const { arabic, labels: { guided: copy } } = language;
  const { step, status, nextAction } = deriveGuidedStepState(input);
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
      <p role="status">{nextAction[arabic ? 'ar' : 'en']}</p>
      {step === 3 && <a href="#exports">{copy.downloads}</a>}
    </div>
  </section>;
}

export function SourceHelp({ language }: { language: Language }) {
  const { labels: { guided: copy } } = language;
  const [before, after] = copy.starter.split('CSV');
  return <>
    <div className="source-tools">
      <button type="button" className="text-button" data-testid="quick-starter-csv"
        onClick={() => saveDownload(generateQuickStarterCsv(), 'arabiform-synthetic-starter.csv', 'text/csv;charset=utf-8')}>
        {before}<bdi dir="ltr">CSV</bdi>{after}
      </button>
      <a href="#preview">{copy.review}</a>
    </div>
    <details className="source-glossary">
      <summary>{copy.help}</summary>
      <dl>{terms.map((term, index) => <div key={term}>
        <dt><bdi lang="en" dir="ltr">{term}</bdi></dt><dd>{copy.terms[index]}</dd>
      </div>)}</dl>
    </details>
  </>;
}
