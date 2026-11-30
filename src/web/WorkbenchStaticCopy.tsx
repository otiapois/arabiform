import type { translator } from './labels';
import { sampleWorkflows, type SampleWorkflow } from './workbench-defaults';

type Language = ReturnType<typeof translator>;

export function SampleCards({ language: { labels }, active, busy, onSelect }: {
  language: Language;
  active?: string;
  busy?: boolean;
  onSelect?: (workflow: SampleWorkflow) => void;
}) {
  return <div className="sample-cards">
    {sampleWorkflows.map(workflow => (
      <button key={workflow} type="button" className="button secondary sample-card" data-testid={`sample-${workflow}`}
        data-sample-workflow={workflow} aria-label={`${labels[workflow]} · ${labels.synthetic}`}
        aria-current={active === workflow ? 'true' : undefined} disabled={busy} onClick={() => onSelect?.(workflow)}>
        <span>{labels[workflow]}</span>
        <small>{labels.synthetic}{' · '}{labels[`${workflow}Feature`]}</small>
      </button>
    ))}
  </div>;
}

export function ScopeChecklist({ language: { labels }, onDownload }: { language: Language; onDownload?: () => void }) {
  return <section className="checklist" aria-labelledby="checklist-heading">
    <div><h2 id="checklist-heading">{labels.checklistTitle}</h2><p>{labels.checklistSummary}</p></div>
    <button type="button" className="button secondary" data-scope-checklist onClick={onDownload}>{labels.checklist}</button>
  </section>;
}
