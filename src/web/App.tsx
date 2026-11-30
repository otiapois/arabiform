import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ComponentProps, type MouseEvent, type ReactNode, type SyntheticEvent } from 'react';
import { flushSync } from 'react-dom';
import { MoreToolsMenuSlot } from './components/MoreToolsMenuSlot';
import FilePicker, { chooseLocalFile } from './FilePicker';
import type { translator, WorkbenchLocale } from './labels';
import type { PrepressAudit } from '../core/prepress/inspector';
import type { CommercialOfferId } from './commercial-config';
import type { MenaStarterLaunch } from './mena-routes';
import type { FlatSource, MigratedTemplate } from './fill-template-source';
import type { useWorkbench } from './useWorkbench';
import { DEFAULT_FILENAME, type SampleWorkflow } from './workbench-defaults';
import type { DesignSession, UtilityMode } from './UtilityModes';

const WorkbenchRuntime = lazy(() => import('./WorkbenchRuntime'));
const DeferredFillView = lazy(() => import('./DeferredFillView'));
const ActiveOverlays = lazy(() => import('./ActiveOverlays'));
const ActiveModesHost = lazy(() => import('./ActiveModesHost'));

type Desk = ReturnType<typeof useWorkbench>;
type Mode = 'fill' | 'extract' | UtilityMode;
const modes: readonly Mode[] = ['fill', 'extract', 'design', 'create', 'verify', 'packet', 'compare', 'compare-batches', 'statement'];
const base = import.meta.env.BASE_URL;
const appPath = (path: string) => base + path + (base !== '/' && path ? '/' : '');
const arabicWorkbench = appPath('ar/pdf-mail-merge');

type AppProps = {
  language: ReturnType<typeof translator>;
  heading?: string;
  summary?: string;
  details?: { __html: string };
  initialPrepressDemo?: boolean;
  initialStarter?: MenaStarterLaunch;
  idlePanels?: {
    queue: string; exports: string; preview: string; glossary: string; progress: string; samples: string; checklist: string;
    quickstart: Partial<Record<Mode, string>>;
  };
};

export function App({ language: initialLanguage, heading, summary, details, initialPrepressDemo = false, initialStarter, idlePanels }: AppProps) {
  const [language, setLanguage] = useState(initialLanguage);
  const { arabic, labels, zh } = language;
  const initialCopy = language.locale === initialLanguage.locale;
  const initialPanels = initialCopy ? idlePanels : undefined;

  const localeAction = useRef(0);
  const localePath = useRef(location.pathname);
  const chooseLanguage = useCallback(async (locale: WorkbenchLocale, path?: string, push?: boolean) => {
    const action = ++localeAction.current;
    const { loadWorkbenchLanguage, applyWorkbenchLanguage } = await import('./labels');
    const copy = locale === initialLanguage.locale ? initialLanguage : await loadWorkbenchLanguage(locale);
    if (action !== localeAction.current) return;
    if (path) localePath.current = path;
    applyWorkbenchLanguage(copy, path, push);
    setLanguage(copy);
  }, [initialLanguage]);
  useEffect(() => {
    const followHistory = () => {
      if (location.pathname === localePath.current) return;
      void chooseLanguage(location.pathname === arabicWorkbench ? 'ar' : 'en', location.pathname);
    };
    window.addEventListener('popstate', followHistory);
    return () => window.removeEventListener('popstate', followHistory);
  }, [chooseLanguage]);
  const [desk, setDesk] = useState<Desk>();
  const [started, setStarted] = useState(initialPrepressDemo || Boolean(initialStarter));
  const [starterOpen, setStarterOpen] = useState(false);
  const [coldPattern, setColdPattern] = useState(DEFAULT_FILENAME);
  const pending = useRef<((current: Desk) => void)[]>(initialStarter ? [(current) => void current.loadSample(initialStarter)] : []);
  const publishDesk = useCallback((current: Desk) => {
    setDesk(current);
    for (const action of pending.current.splice(0)) action(current);
  }, []);

  function withDesk(action: (current: Desk) => void) {
    if (desk) action(desk);
    else {
      pending.current.push(action);
      setStarted(true);
    }
  }

  const [mode, setMode] = useState<Mode>('fill');
  const fillMode = mode === 'fill';
  const utilityMode = mode === 'fill' || mode === 'extract' ? undefined : mode;
  const activeMode = useRef(mode);
  const [extractOpened, setExtractOpened] = useState(false);
  const [opened, setOpened] = useState<Partial<Record<UtilityMode, true>>>();
  const [design, setDesign] = useState<DesignSession>();
  const [shortcutTrigger, setShortcutTrigger] = useState<HTMLElement>();
  const [pricingModal, setPricingModal] = useState<{ offer: CommercialOfferId; trigger: HTMLElement }>();
  const [characterKeys, setCharacterKeys] = useState(true);
  const [cliOpen, setCliOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [prepressOpen, setPrepressOpen] = useState<boolean | undefined>(initialPrepressDemo || undefined);
  const [prepressAudit, setPrepressAudit] = useState<PrepressAudit>();
  const [rulesOpen, setRulesOpen] = useState(false);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [validationOpen, setValidationOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>();
  const showSettings = settingsOpen ?? Boolean(desk && (desk.template || desk.roster || desk.busy.pdf || desk.busy.roster));
  const [sealOpen, setSealOpen] = useState<boolean>();
  const showSealOptions = sealOpen ?? Boolean(desk?.approvalSeal);
  const modeLabels = {
    fill: arabic ? <>تعبئة ملفات <bdi dir="ltr">PDF</bdi></> : (zh?.fill ?? 'Fill PDFs'),
    extract: arabic ? <>استخراج بيانات <bdi dir="ltr">PDF</bdi> إلى <bdi dir="ltr">CSV / .xlsx</bdi></> : (zh?.extract ?? 'Extract PDFs → CSV / .xlsx'),
    design: labels.shell.design,
    create: labels.shell.create,
    verify: labels.shell.verify,
    packet: labels.packetMode,
    compare: labels.shell.compare,
    'compare-batches': labels.shell.compareBatches,
    statement: labels.shell.statement,
  };

  function localeLink(event: MouseEvent<HTMLAnchorElement>, locale: 'en' | 'ar') {
    if ((!started && !opened && !extractOpened && initialCopy) || event.defaultPrevented || event.button
        || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    void chooseLanguage(locale, event.currentTarget.pathname, true);
  }

  function openMode(next: Mode, source?: FlatSource) {
    activeMode.current = next;
    if (next === 'extract') setExtractOpened(true);
    else if (next !== 'fill') setOpened((previous) => previous?.[next] ? previous : { ...previous, [next]: true });
    if (next === 'design') setDesign((current) => !current || source
      ? { revision: (current?.revision ?? 0) + 1, source }
      : current);
    setMode(next);
  }

  function openGoal(next: Mode, trigger?: HTMLButtonElement) {
    const focused = trigger === document.activeElement ? trigger : undefined;
    flushSync(() => openMode(next));
    if (next !== 'extract' && next !== 'verify') {
      document.getElementById(next === 'fill' ? 'files-heading' : 'active-mode')?.focus();
    } else if (focused && !focused.isConnected) {
      const id = focused.dataset.testid;
      const nextId = id === 'goal-verify' ? 'goal-extract-alternative' : id === 'goal-extract-alternative' ? 'goal-verify' : id;
      document.querySelector<HTMLButtonElement>('.quick-start button[data-testid="' + nextId + '"]')?.focus();
    }
  }

  function useTemplateInFill(file: File, migration?: MigratedTemplate) {
    if (activeMode.current !== 'design' && activeMode.current !== 'create' && activeMode.current !== 'compare') return;
    flushSync(() => openMode('fill'));
    document.getElementById('files-heading')?.focus();
    withDesk((current) => void current.loadPdf(file, migration));
  }

  useEffect(() => {
    if (!characterKeys) return;
    function handleCharacterShortcut(event: KeyboardEvent) {
      const helpKey = event.key === '?' || (arabic && event.key === '؟');
      if ((!helpKey && event.key !== '/') || event.defaultPrevented || event.isComposing || event.repeat
        || event.altKey || event.ctrlKey || event.metaKey || document.designMode === 'on'
        || document.querySelector(':modal')) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.isContentEditable) return;
      if (target instanceof Element && target.closest('input, textarea, select, [role="textbox"], [role="combobox"]')) return;
      if (helpKey) {
        const trigger = document.activeElement;
        if (!(trigger instanceof HTMLElement)) return;
        event.preventDefault();
        setShortcutTrigger((current) => current ?? trigger);
      } else {
        if (!fillMode) return;
        const search = document.getElementById('queue-search');
        if (!search) return;
        event.preventDefault();
        search.focus();
      }
    }
    document.addEventListener('keydown', handleCharacterShortcut);
    return () => document.removeEventListener('keydown', handleCharacterShortcut);
  }, [arabic, characterKeys, fillMode]);

  const hasExportState = desk && (desk.template || desk.roster || desk.exportScope.exportScope === 'selected-subset'
    || desk.archivePathBlocked || desk.exportError);
  const loadingStatus = <p className="quiet" role="status">{labels.loading}</p>;
  const fillView = (props: ComponentProps<typeof DeferredFillView>, fallback?: ReactNode) =>
    <Suspense fallback={fallback}><DeferredFillView {...props} /></Suspense>;
  const idleProgress = initialPanels
    ? <section className="guided-progress" aria-label={labels.guided.progress} data-testid="guided-progress"
        data-step={1} data-status="idle" dangerouslySetInnerHTML={{ __html: initialPanels.progress }} />
    : fillView({ view: 'GuidedProgress', language, step: 1, status: 'idle', nextAction: labels.guided.idleAction });
  const staticQuickStart = (html: string) => <section className="quick-start" aria-labelledby="quick-start-heading" onClick={(event) => {
    const goal = (event.target as Element | null)?.closest<HTMLButtonElement>('button[data-quick-goal]');
    const next = goal?.dataset.quickGoal as Mode | undefined;
    if (next) openGoal(next, goal ?? undefined);
  }} dangerouslySetInnerHTML={{ __html: html }} />;
  const quickStart = initialPanels?.quickstart[mode];
  const activeSample = desk?.sample?.workflow;
  const sampleBusy = Boolean(desk?.busy.pdf || desk?.busy.roster);
  // Keep server-rendered buttons mounted while reflecting the live selection and availability.
  const reflectSampleState = useCallback((cards: HTMLDivElement | null) => {
    if (!cards) return;
    for (const card of cards.querySelectorAll<HTMLButtonElement>('button[data-sample-workflow]')) {
      card.disabled = sampleBusy;
      if (card.dataset.sampleWorkflow === activeSample) card.setAttribute('aria-current', 'true');
      else card.removeAttribute('aria-current');
    }
  }, [activeSample, sampleBusy]);
  const selectSample = (workflow: SampleWorkflow) => withDesk((current) => void current.loadSample(workflow));
  const downloadChecklist = () => void import('./scope-checklist').then(({ downloadScopeChecklist }) => downloadScopeChecklist(arabic));
  const [starterBefore, starterAfter] = labels.guided.starter.split('CSV');

  function startOnToggle(setOpen: (open: boolean) => void) {
    return (event: SyntheticEvent<HTMLDetailsElement>) => {
      const open = event.currentTarget.open;
      setOpen(open);
      if (open) setStarted(true);
    };
  }

  return (
    <>
      {started && <Suspense><WorkbenchRuntime locale={arabic ? 'ar' : 'en'} publish={publishDesk} /></Suspense>}
      <a className="skip-link" href="#workbench">{labels.skip}</a>
      <header className="site-header">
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
            {arabic || zh ? <a className={arabic ? 'locale' : undefined} href={base} lang="en" onClick={event => localeLink(event, 'en')}>English</a> : <b lang="en">English</b>}
            {arabic ? <b lang="ar">العربية</b> : <a className="locale" href={arabicWorkbench} lang="ar" onClick={event => localeLink(event, 'ar')}>العربية</a>}
            {zh ? <b lang="zh-CN">简体中文</b> : <button type="button" lang="zh-CN" onClick={() => void chooseLanguage('zh-CN')}>简体中文</button>}
          </span>
        </div>
      </header>

      <main className="shell">
        <section className="hero" aria-labelledby="studio-title">
          <div>
            <h1 id="studio-title">{(initialCopy && heading) || labels.title}</h1>
            <p className="hero-summary">{(initialCopy && summary) || labels.summary}</p>
          </div>
          <div className="hero-actions">
            <div className="privacy-badge" title={labels.privacyPolicy}>
              <span className="privacy-dot" aria-hidden="true" />
              {labels.privacyBadge}
            </div>
            <button type="button" className="button primary sample-button" hidden={!fillMode} disabled={desk?.busy.pdf && desk.busy.roster} onClick={() => withDesk((current) => void current.loadSample())}>
              {labels.trySample}
            </button>
            <button type="button" id="check-before-export" className="button secondary prepress-trigger" hidden={!fillMode}
              aria-haspopup="dialog" aria-expanded={prepressOpen === true} data-severity={prepressAudit?.severity}
              aria-description={prepressAudit && labels.shell[prepressAudit.severity === 'RED' ? 'needsAttention'
                : prepressAudit.severity === 'YELLOW' ? 'review' : 'looksGood']}
              onClick={() => { setStarted(true); setPrepressOpen(true); }}>
              <span aria-hidden="true" className="prepress-light" />
              {labels.shell.prepress}
            </button>
          </div>
        </section>
        {prepressOpen !== undefined && <Suspense>
          <ActiveOverlays view="prepress" initialDemo={initialPrepressDemo || undefined} desk={desk} language={language}
            open={prepressOpen} publish={setPrepressAudit} onClose={() => setPrepressOpen(false)} />
        </Suspense>}

        <div id="workbench" tabIndex={-1}>
          {quickStart !== undefined ? staticQuickStart(quickStart)
            : fillView({ view: 'QuickStart', language, mode, open: openGoal },
              initialPanels?.quickstart.fill && staticQuickStart(initialPanels.quickstart.fill))}
          <div className="workbench" hidden={!fillMode}>
            {desk && (desk.template || desk.roster)
              ? fillView({ view: 'ActiveGuidedProgress', desk, language }, idleProgress)
              : idleProgress}
            <div className="workbench-grid">
              <section className="panel source-panel" aria-labelledby="files-heading">
                <header className="wide-heading">
                  <h2 id="files-heading" tabIndex={-1}>{labels.files}</h2>
                  {(desk?.sample || desk?.template?.synthetic) && <strong className="tag tag-pass">{labels.synthetic}</strong>}
                </header>
                <div className="panel-body file-stack">
                  <div className="primary-sources">
                    <div>
                      <FilePicker
                        id="pdf-upload"
                        label={labels.yourTemplate}
                        pickerLabel={labels.choosePdf}
                        accept=".pdf,application/pdf"
                        filename={desk?.template?.name}
                        placeholder={labels.noPdf}
                        isLoading={desk?.busy.pdf}
                        loadingLabel={labels.loading}
                        onChoose={(file) => withDesk((current) => void current.loadPdf(file))}
                        allowDrop
                      />
                      {desk?.errors.pdf && fillView({ view: 'SourceError', code: desk.errors.pdf, arabic, onDesign: desk.flatSource ? () => {
                        openMode('design', desk.flatSource);
                        document.getElementById('mode-design')?.focus();
                      } : undefined })}
                    </div>
                    <div>
                      <FilePicker
                        id="roster-upload"
                        label={labels.yourRoster}
                        pickerLabel={labels.chooseRoster}
                        accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                        filename={desk?.roster?.name}
                        placeholder={<>{labels.noRoster}{' '}<bdi dir="ltr">.xlsx</bdi></>}
                        isLoading={desk?.busy.roster}
                        loadingLabel={labels.loading}
                        onChoose={(file) => withDesk((current) => void current.loadRoster(file))}
                      />
                      {desk?.errors.roster && fillView({ view: 'SourceError', code: desk.errors.roster, arabic })}
                      {desk?.roster?.workbook && fillView({ view: 'WorksheetPicker', desk, language })}
                    </div>
                  </div>
                  <div className="source-tools">
                    <button type="button" className="text-button" data-testid="quick-starter-csv"
                      onClick={() => void import('./download-quick-starter').then(({ downloadQuickStarter }) => downloadQuickStarter())}>
                      {starterBefore}<bdi dir="ltr">CSV</bdi>{starterAfter}
                    </button>
                    <a href="#preview">{labels.guided.review}</a>
                  </div>
                  {initialPanels
                    ? <details className="source-glossary" dangerouslySetInnerHTML={{ __html: initialPanels.glossary }} />
                    : fillView({ view: 'SourceGlossary', language })}
                  <details className="conditional-rules source-lookup" onToggle={startOnToggle(setLookupOpen)}>
                    <summary data-testid="lookup-join-toggle">
                      {arabic ? <>إرفاق جدول البحث <bdi dir="ltr">(CSV/XLSX)</bdi></> : (zh?.lookup ?? 'Attach lookup table (CSV/XLSX)')}
                    </summary>
                    {lookupOpen && desk && fillView({ view: 'LookupJoinDrawer', desk, arabic, loading: labels.loading }, loadingStatus)}
                  </details>
                </div>
              </section>
              <section id="preview" tabIndex={-1} className="panel preview" aria-labelledby="preview-heading" {...(
                !desk?.template && initialPanels ? { dangerouslySetInnerHTML: { __html: initialPanels.preview } } : {
                  children: <Suspense fallback={<>
                    <h2 className="preview-heading" id="preview-heading">{labels.preview}</h2>
                    <div className="preview-bed"><p className="preview-message" role="status">{labels.previewBusy}</p></div>
                  </>}>{desk?.template
                    ? <DeferredFillView view="WorkbenchPreview" template={desk.template} desk={desk} language={language} prepressPages={prepressAudit?.pages} />
                    : <DeferredFillView view="EmptyPreview" language={language} />}
                  </Suspense>,
                }
              )} />

              <div className="setup">
                {desk?.sample && <div className="source-note" aria-live="polite"><p>{zh?.syntheticNotice ?? desk.sample.notice}</p></div>}
                {desk?.template && (
                  fillView({ view: 'CapacityDisclosure', template: desk.template.info, minFontSize: desk.minFontSize, arabic, labels })
                )}
                <section className="panel mapping-panel" aria-labelledby="mapping-heading">
                  <header className="wide-heading">
                    <h2 id="mapping-heading">{labels.settings}</h2>
                    {desk && desk.fields.length > 0 && desk.sheet && (
                      <button type="button" className="text-button" onClick={desk.resetMapping}>{labels.autoMap}</button>
                    )}
                  </header>
                  <div className="panel-body">
                    {desk && desk.templateFields.length > 0
                      ? fillView({ view: 'MappingRows', desk, language }, loadingStatus)
                      : <p className="quiet">{labels.mappingWait}</p>}
                    <details className="conditional-rules" onToggle={startOnToggle(setRulesOpen)}>
                      <summary data-testid="conditional-rules-toggle">{labels.shell.rules}</summary>
                      {rulesOpen && desk && fillView({ view: 'ConditionalRules', desk, arabic }, loadingStatus)}
                    </details>
                    <details className="conditional-rules" onToggle={startOnToggle(setValidationOpen)}>
                      <summary data-testid="data-validation-toggle">{labels.shell.validation}</summary>
                      {validationOpen && desk && fillView({ view: 'DataValidation', desk, arabic }, loadingStatus)}
                    </details>
                  </div>
                </section>
                <section className="panel settings-panel" aria-labelledby="settings-heading">
                  <header><h2 id="settings-heading">{labels.pdfSettings}</h2></header>
                  <div className="panel-body settings-fields">
                    <label className="full-control">
                      {labels.pattern}
                      <input type="text" dir="auto" aria-label={labels.pattern} className="pattern-input" value={desk?.pattern ?? coldPattern}
                        disabled={desk?.exporting} onChange={(event) => {
                          const value = event.currentTarget.value;
                          if (!desk) setColdPattern(value);
                          withDesk((current) => current.changePattern(value));
                        }} />
                      <small>{labels.patternHelp}</small>
                    </label>
                    <details className="print-options" open={showSettings} onToggle={(event) => {
                      const open = event.currentTarget.open;
                      if (open !== showSettings) setSettingsOpen(open);
                      if (open) setStarted(true);
                    }}>
                      <summary>{labels.shell.printOptions}</summary>
                      {showSettings && desk && <div className="settings-fields">
                        {fillView({ view: 'WorkbenchSettings', desk, language }, loadingStatus)}
                      </div>}
                    </details>
                    <div>
                      <details className="approval-seal" open={showSealOptions}
                        onToggle={startOnToggle(setSealOpen)}>
                        <summary id="approval-seal-heading" data-testid="approval-seal-toggle">
                          {labels.shell.seal}
                        </summary>
                        {showSealOptions && desk && fillView({ view: 'ApprovalSealControl', desk, arabic }, loadingStatus)}
                      </details>
                      {desk && (showSealOptions || desk.approvalSeal) && fillView({ view: 'ApprovalSealStatus', desk, arabic })}
                    </div>
                    <div className="preset-controls">
                      <h3>{labels.preset}</h3>
                      <p className="quiet">{labels.presetHelp}</p>
                      <div className="actions compact">
                        <label className="button secondary preset-picker">
                          {labels.presetImport}
                          <input type="file" data-testid="preset-upload" aria-label={labels.presetImport} accept=".json,application/json" disabled={desk?.exporting}
                            onChange={(event) => chooseLocalFile(event, (file) => withDesk((current) => void current.importPreset(file)))} />
                        </label>
                        <button type="button" className="button secondary" data-testid="preset-download" disabled={!desk?.template || !desk.sheet || desk.settingsSaveBlocked || desk.virtualTemplateBlocked || desk.conditionalSaveBlocked}
                          onClick={() => void desk?.exportPreset()}>{labels.presetExport}</button>
                      </div>
                      {desk && (desk.presetError || desk.presetWarnings) && (
                        fillView({ view: 'PresetFeedback', invalid: desk.presetError, warnings: desk.presetWarnings, arabic })
                      )}
                    </div>
                    <details className="cli-command" data-testid="cli-command-helper" onToggle={(event) => setCliOpen(event.currentTarget.open)}>
                      <summary>{labels.shell.cli}</summary>
                      {cliOpen && fillView({ view: 'LocalCliCommand', desk, arabic }, loadingStatus)}
                    </details>
                    <details className="print-options" data-testid="archive-path-studio" onToggle={startOnToggle(setArchiveOpen)}>
                      <summary>{labels.shell.archive}</summary>
                      {archiveOpen && (desk ? fillView({ view: 'ArchivePathStudio', desk, arabic }, loadingStatus) : loadingStatus)}
                    </details>
                  </div>
                </section>
              </div>

            </div>

            <section className="sample-gallery" hidden={!fillMode} aria-labelledby="sample-workflows-heading" data-testid="sample-gallery">
              <h2 id="sample-workflows-heading">{labels.sampleWorkflows}</h2>
              {initialPanels
                ? <div className="sample-cards" ref={reflectSampleState} onClick={(event) => {
                  const card = (event.target as Element | null)?.closest<HTMLButtonElement>('button[data-sample-workflow]');
                  if (card && !card.disabled) selectSample(card.dataset.sampleWorkflow as SampleWorkflow);
                }} dangerouslySetInnerHTML={{ __html: initialPanels.samples }} />
                : fillView({ view: 'SampleCards', language, active: activeSample, busy: sampleBusy, onSelect: selectSample })}
              <details onToggle={event => setStarterOpen(event.currentTarget.open)}>
                <summary>{zh?.starter.title ?? (arabic ? 'نماذج جاهزة للشرق الأوسط وشمال أفريقيا' : 'MENA starter templates')}</summary>
                {starterOpen && fillView({
                  view: 'StarterGallerySlot', language, active: activeSample, busy: sampleBusy,
                  onSelect: id => withDesk(current => void current.loadSample(id)),
                }, loadingStatus)}
              </details>
            </section>

            {desk && desk.rows.length > 0 && (
              <Suspense>
                <DeferredFillView view="Hygiene" key={desk.sourceRevision} desk={desk} arabic={arabic} />
              </Suspense>
            )}
            <section className="panel queue" aria-labelledby="queue-heading" {...(
              initialPanels && !desk?.template && !desk?.roster
                ? { dangerouslySetInnerHTML: { __html: initialPanels.queue } }
                : { children: fillView({ view: 'QueuePanelContent', desk, language, characterKeys }) }
            )} />

            <section id="exports" tabIndex={-1} className="panel exports" aria-labelledby="export-heading" {...(
              initialPanels && !hasExportState
                ? { dangerouslySetInnerHTML: { __html: initialPanels.exports } }
                : { children: desk && hasExportState
                  ? fillView({ view: 'ActiveExports', desk, language })
                  : fillView({ view: 'ExportPanelContent', language }) }
            )} />
          </div>

          <div id="workspace-modes" tabIndex={-1} className="workbench-modes" role="group" aria-label={labels.shell.modeGroup}>
            <MoreToolsMenuSlot tools={modes} primaryCount={3} activeTool={mode} labels={modeLabels} onSelect={openMode} copy={labels.shell} />
          </div>

          <div id="active-mode" tabIndex={-1}>
            {(extractOpened || opened) && <Suspense fallback={!fillMode && loadingStatus}>
              <ActiveModesHost extractOpened={extractOpened} showExtractor={mode === 'extract'} mode={utilityMode}
                opened={opened} design={design} language={language} onUseInFill={useTemplateInFill} />
            </Suspense>}
          </div>
        </div>

        {details && <div className="route-details" lang={initialLanguage.locale} dir={initialLanguage.arabic ? 'rtl' : 'ltr'} onClick={(event) => {
          const button = (event.target as Element | null)?.closest<HTMLButtonElement>('button[data-pricing-action]');
          const offer = button?.dataset.pricingAction as CommercialOfferId | undefined;
          if (button && offer) setPricingModal({ offer, trigger: button });
        }} dangerouslySetInnerHTML={details} />}
        {initialPanels
          ? <section className="checklist" aria-labelledby="checklist-heading" onClick={(event) => {
            if ((event.target as Element | null)?.closest('button[data-scope-checklist]')) downloadChecklist();
          }} dangerouslySetInnerHTML={{ __html: initialPanels.checklist }} />
          : fillView({ view: 'ScopeChecklist', language, onDownload: downloadChecklist })}
      </main>
      <footer className="site-footer">
        <div className="shell footer-inner">
          <span>{labels.footer}</span>
          <p>{labels.privacyPolicy}</p>
          <button type="button" className="text-button shortcuts-trigger" data-testid="shortcuts-open" aria-haspopup="dialog"
            aria-keyshortcuts={characterKeys ? (arabic ? '? ؟' : '?') : undefined}
            onClick={(event) => setShortcutTrigger(event.currentTarget)}>{labels.shortcuts}</button>
        </div>
      </footer>
      {pricingModal && (
        <Suspense>
          <ActiveOverlays view="pricing" offerId={pricingModal.offer} trigger={pricingModal.trigger} arabic={arabic}
            onClose={() => setPricingModal(undefined)} />
        </Suspense>
      )}
      {shortcutTrigger && (
        <Suspense>
          <ActiveOverlays view="shortcuts" arabic={arabic} trigger={shortcutTrigger} characterKeys={characterKeys}
            onChangeCharacterKeys={setCharacterKeys} onClose={() => setShortcutTrigger(undefined)} />
        </Suspense>
      )}
    </>
  );
}
