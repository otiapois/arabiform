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


export function SiteHeaderCopy({ language: { arabic, labels, zh }, base }: { language: Language; base: string }) {
  const appPath = (path: string) => base + path + (base !== '/' ? '/' : '');
  const arabicWorkbench = appPath('ar/pdf-mail-merge');
  return (
    <div className="shell header-inner">
      <a href={arabic ? arabicWorkbench : base} className="brand">
        <span className="brand-mark" aria-hidden="true"><span /></span>
        <span>ArabiForm</span>
      </a>
      <nav aria-label={labels.studio} className="site-nav">
        <a href="#workbench">{labels.studio}</a>
        <a href={appPath('arabic-pdf-form-filler')}>{labels.arabicGuide}</a>
        <a href={appPath('preserve-leading-zeros-pdf')}>{labels.zeroGuide}</a>
        <a href={appPath('privacy-and-proof')}>{labels.privacyGuide}</a>
      </nav>
      <span className="locale">
        {arabic || zh ? <a className={arabic ? 'locale' : undefined} href={base} lang="en" data-workbench-locale="en">English</a> : <b lang="en">English</b>}
        {arabic ? <b lang="ar">العربية</b> : <a className="locale" href={arabicWorkbench} lang="ar" data-workbench-locale="ar">العربية</a>}
        {zh ? <b lang="zh-CN">简体中文</b> : <button type="button" lang="zh-CN" data-workbench-locale="zh-CN">简体中文</button>}
      </span>
    </div>
  );
}

export type HeroSeverity = 'RED' | 'YELLOW' | 'GREEN';

export function prepressDescription(language: Language, severity?: HeroSeverity) {
  return severity && language.labels.shell[severity === 'RED' ? 'needsAttention' : severity === 'YELLOW' ? 'review' : 'looksGood'];
}

export function HeroCopy({ language, heading, summary, fillMode = true, sampleBusy, prepressOpen, severity }: {
  language: Language;
  heading?: string;
  summary?: string;
  fillMode?: boolean;
  sampleBusy?: boolean;
  prepressOpen?: boolean;
  severity?: HeroSeverity;
}) {
  const { labels } = language;
  return <>
    <div>
      <h1 id="studio-title">{heading || labels.title}</h1>
      <p className="hero-summary">{summary || labels.summary}</p>
    </div>
    <div className="hero-actions">
      <div className="privacy-badge" title={labels.privacyPolicy}>
        <span className="privacy-dot" aria-hidden="true" />
        {labels.privacyBadge}
      </div>
      <button type="button" className="button primary sample-button" hidden={!fillMode} disabled={sampleBusy}>
        {labels.trySample}
      </button>
      <button type="button" id="check-before-export" className="button secondary prepress-trigger" hidden={!fillMode}
        aria-haspopup="dialog" aria-expanded={prepressOpen === true} data-severity={severity} aria-description={prepressDescription(language, severity)}>
        <span aria-hidden="true" className="prepress-light" />
        {labels.shell.prepress}
      </button>
    </div>
  </>;
}

export function SiteFooterCopy({ language: { labels }, shortcuts }: { language: Language; shortcuts?: string }) {
  return (
    <div className="shell footer-inner">
      <span>{labels.footer}</span>
      <p>{labels.privacyPolicy}</p>
      <button type="button" className="text-button shortcuts-trigger" data-testid="shortcuts-open" aria-haspopup="dialog"
        aria-keyshortcuts={shortcuts}>{labels.shortcuts}</button>
    </div>
  );
}
