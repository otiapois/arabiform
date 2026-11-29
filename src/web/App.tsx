import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import FilePicker, { chooseLocalFile } from './FilePicker';
import { GuidedProgress, QuickStart, SourceHelp } from './GuidedStart';
import { fillLabel, type translator } from './labels';
import { QueuePanel } from './QueuePanel';
import { saveDownload } from './resources';
import type { PrepressAudit } from '../core/prepress/inspector';
import type { FlatSource, MigratedTemplate } from './fill-template-source';
import type { useWorkbench } from './useWorkbench';
import { DEFAULT_FILENAME, sampleWorkflows } from './workbench-defaults';
import type { DesignSession, UtilityMode } from './UtilityModes';

const ArchivePathStudio = lazy(() => import('./ArchivePathStudio'));
const DeferredFillView = lazy(() => import('./DeferredFillView'));
const LocalCliCommand = lazy(() => import('./LocalCliCommand'));
const LookupJoinDrawer = lazy(() => import('./LookupJoinDrawer'));
const PdfExtractor = lazy(() => import('./PdfExtractor'));
const PrepressCheck = lazy(() => import('./PrepressCheck'));
const ShortcutsDialog = lazy(() => import('./ShortcutsDialog'));
const UtilityModes = lazy(() => import('./UtilityModes'));
const WorkbenchRuntime = lazy(() => import('./WorkbenchRuntime'));
const WorkbenchSettings = lazy(() => import('./WorkbenchSettings'));

type Desk = ReturnType<typeof useWorkbench>;
type Mode = 'fill' | 'extract' | UtilityMode;
const modes: readonly Mode[] = ['fill', 'extract', 'design', 'create', 'verify', 'packet', 'compare', 'compare-batches', 'statement'];
const base = import.meta.env.BASE_URL;
const appPath = (path: string) => base + path + (base !== '/' && path ? '/' : '');

type AppProps = {
  language: ReturnType<typeof translator>;
  heading?: string;
  summary?: string;
  details?: { __html: string };
};

export function App({ language, heading, summary, details }: AppProps) {
  const { arabic, labels } = language;
  const [desk, setDesk] = useState<Desk>();
  const [started, setStarted] = useState(false);
  const [coldPattern, setColdPattern] = useState(DEFAULT_FILENAME);
  const pending = useRef<((current: Desk) => void)[]>([]);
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
  const [characterKeys, setCharacterKeys] = useState(true);
  const [cliOpen, setCliOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [prepressOpen, setPrepressOpen] = useState<boolean>();
  const [prepressAudit, setPrepressAudit] = useState<PrepressAudit>();
  const [rulesOpen, setRulesOpen] = useState(false);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [validationOpen, setValidationOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>();
  const showSettings = settingsOpen ?? Boolean(desk && (desk.template || desk.roster || desk.busy.pdf || desk.busy.roster));
  const [sealOpen, setSealOpen] = useState<boolean>();
  const showSealOptions = sealOpen ?? Boolean(desk?.approvalSeal);
  const modeLabels = {
    fill: arabic ? <>تعبئة ملفات <bdi dir="ltr">PDF</bdi></> : 'Fill PDFs',
    extract: arabic ? <>استخراج بيانات <bdi dir="ltr">PDF</bdi> إلى <bdi dir="ltr">CSV / .xlsx</bdi></> : 'Extract PDFs → CSV / .xlsx',
    design: arabic ? 'تصميم الحقول' : 'Design fields',
    create: arabic ? 'إنشاء قالب' : 'Create template',
    verify: arabic ? 'التحقق من بيان الحيازة' : 'Verify receipt',
    packet: labels.packetMode,
    compare: arabic ? 'مقارنة القوالب' : 'Compare templates',
    'compare-batches': arabic ? 'مقارنة الدفعات' : 'Compare batches',
    statement: arabic ? 'حزمة كشوف مفصّلة' : 'Itemized Statement Pack',
  };

  function openMode(next: Mode, source?: FlatSource) {
    activeMode.current = next;
    if (next === 'extract') setExtractOpened(true);
    else if (next !== 'fill') setOpened((previous) => previous?.[next] ? previous : { ...previous, [next]: true });
    if (next === 'design') setDesign((current) => !current || source
      ? { revision: (current?.revision ?? 0) + 1, source }
      : current);
    setMode(next);
  }

  function openGoal(next: Mode) {
    flushSync(() => openMode(next));
    if (next !== 'extract' && next !== 'verify') {
      document.getElementById(next === 'fill' ? 'files-heading' : 'active-mode')?.focus();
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

  const subset = desk?.exportScope.exportScope === 'selected-subset';
  const exportCount = desk?.exportCount ?? 0;
  const emptySubset = subset && exportCount === 0;
  const zipEligible = Boolean(desk && exportCount && !desk.groupingBlocked && !desk.archivePathBlocked && !(desk.flattenZip && desk.printSettingsBlocked));
  const pdfEligible = Boolean(desk && exportCount && !desk.printSettingsBlocked);
  const custodyLabel = arabic
    ? <>نزّل بيان سلسلة الحيازة <bdi dir="ltr">(.json)</bdi></>
    : 'Download Custody Manifest (.json)';
  const custodyPending = <button type="button" className="button secondary" data-testid="custody-download" disabled>{custodyLabel}</button>;

  return (
    <>
      {started && <Suspense><WorkbenchRuntime locale={arabic ? 'ar' : 'en'} publish={publishDesk} /></Suspense>}
      <a className="skip-link" href="#workbench">{labels.skip}</a>
      <header className="site-header">
        <div className="shell header-inner">
          <a href={appPath(arabic ? 'ar/pdf-mail-merge' : '')} className="brand">
            <span className="brand-mark" aria-hidden="true"><span /></span>
            <span>ArabiForm</span>
          </a>
          <nav aria-label={labels.studio} className="site-nav">
            <a href="#workbench">{labels.studio}</a>
            <a href={appPath('arabic-pdf-form-filler')}>{labels.arabicGuide}</a>
            <a href={appPath('preserve-leading-zeros-pdf')}>{labels.zeroGuide}</a>
            <a href={appPath('privacy-and-proof')}>{labels.privacyGuide}</a>
          </nav>
          <a className="locale" href={appPath(arabic ? '' : 'ar/pdf-mail-merge')} lang={arabic ? 'en' : 'ar'}>{labels.locale}</a>
        </div>
      </header>

      <main className="shell">
        <section className="hero" aria-labelledby="studio-title">
          <div>
            <h1 id="studio-title">{heading || labels.title}</h1>
            <p className="hero-summary">{summary || labels.summary}</p>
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
              aria-description={prepressAudit && (prepressAudit.severity === 'RED' ? (arabic ? 'تحتاج إلى إصلاح' : 'Needs attention')
                : prepressAudit.severity === 'YELLOW' ? (arabic ? 'تحتاج إلى مراجعة' : 'Review') : arabic ? 'سليمة' : 'Looks good')}
              onClick={() => { setStarted(true); setPrepressOpen(true); }}>
              <span aria-hidden="true" className="prepress-light" />
              {arabic ? 'افحص قبل التصدير' : 'Check Before Export'}
            </button>
          </div>
        </section>
        {prepressOpen !== undefined && <Suspense>
          <PrepressCheck desk={desk} language={language} open={prepressOpen} publish={setPrepressAudit}
            onClose={() => { setPrepressOpen(false); document.getElementById('check-before-export')?.focus(); }} />
        </Suspense>}

        <div id="workbench" tabIndex={-1}>
          <QuickStart language={language} mode={mode} open={openGoal} />
          <div className="workbench" hidden={!fillMode}>
            <GuidedProgress language={language} input={{
              hasTemplate: Boolean(desk?.template),
              hasRoster: Boolean(desk?.roster),
              checking: desk?.checking,
              processingBlocked: Boolean(desk && (desk.preflightError || desk.paused || desk.fontBlocked || desk.virtualTemplateBlocked || !desk.rows.length || !desk.hasMapping)),
              lookupHeld: Boolean(desk?.lookup && desk.lookupResult?.status !== 'ready'),
              flaggedRows: desk?.flagged,
              emptySubset,
              canDownloadZip: zipEligible,
              canDownloadPdf: pdfEligible,
              redacted: Boolean(desk?.maskPolicies),
            }} />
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
                      {desk?.errors.pdf && <Suspense><DeferredFillView view="SourceError" code={desk.errors.pdf} arabic={arabic}
                        onDesign={desk.flatSource ? () => {
                          openMode('design', desk.flatSource);
                          document.getElementById('mode-design')?.focus();
                        } : undefined} /></Suspense>}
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
                      {desk?.errors.roster && <Suspense><DeferredFillView view="SourceError" code={desk.errors.roster} arabic={arabic} /></Suspense>}
                      {desk?.roster?.workbook && <Suspense><DeferredFillView view="WorksheetPicker" desk={desk} language={language} /></Suspense>}
                    </div>
                  </div>
                  <SourceHelp language={language} />
                  <details className="conditional-rules source-lookup" onToggle={(event) => {
                      const open = event.currentTarget.open;
                      setLookupOpen(open);
                      if (open) setStarted(true);
                    }}>
                    <summary data-testid="lookup-join-toggle">
                      {arabic ? <>إرفاق جدول البحث <bdi dir="ltr">(CSV/XLSX)</bdi></> : 'Attach lookup table (CSV/XLSX)'}
                    </summary>
                    {lookupOpen && desk && <Suspense fallback={<p className="quiet" role="status">{labels.loading}</p>}>
                      <LookupJoinDrawer desk={desk} arabic={arabic} loading={labels.loading} />
                    </Suspense>}
                  </details>
                </div>
              </section>
              <section id="preview" tabIndex={-1} className="panel preview" aria-labelledby="preview-heading">
                {desk?.template
                  ? (
                    <Suspense fallback={<>
                      <h2 className="preview-heading" id="preview-heading">{labels.preview}</h2>
                      <div className="preview-bed"><p className="preview-message" role="status">{labels.previewBusy}</p></div>
                    </>}>
                      <DeferredFillView view="WorkbenchPreview" template={desk.template} desk={desk} language={language} prepressPages={prepressAudit?.pages} />
                    </Suspense>
                  )
                  : (
                    <>
                    <header className="preview-heading wide-heading">
                      <div><h2 id="preview-heading">{labels.preview}</h2><p>{labels.previewHelp}</p></div>
                    </header>
                    <div className="preview-bed empty-preview" data-testid="empty-preview">
                      <div className="document-placeholder" aria-hidden="true">
                        <span className="document-title" />
                        <span className="document-lines" />
                        <span className="document-field" />
                        <span className="document-fields"><span /><span /></span>
                        <span className="document-field document-notes" />
                        <span className="document-signature" />
                      </div>
                      <p className="preview-message">{labels.previewEmpty}</p>
                    </div>
                    </>
                  )}
              </section>

              <div className="setup">
                {desk?.sample && <div className="source-note" aria-live="polite"><p>{desk.sample.notice}</p></div>}
                {desk?.template && (
                  <Suspense><DeferredFillView view="CapacityDisclosure" template={desk.template.info} minFontSize={desk.minFontSize} arabic={arabic} labels={labels} /></Suspense>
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
                      ? <Suspense fallback={<p className="quiet" role="status">{labels.loading}</p>}><DeferredFillView view="MappingRows" desk={desk} language={language} /></Suspense>
                      : <p className="quiet">{labels.mappingWait}</p>}
                    <details className="conditional-rules" onToggle={(event) => {
                        const open = event.currentTarget.open;
                        setRulesOpen(open);
                        if (open) setStarted(true);
                      }}>
                      <summary data-testid="conditional-rules-toggle">{arabic ? 'قواعد التعبئة الشرطية' : 'Conditional rules'}</summary>
                      {rulesOpen && desk && <Suspense fallback={<p className="quiet" role="status">{labels.loading}</p>}>
                        <DeferredFillView view="ConditionalRules" desk={desk} arabic={arabic} />
                      </Suspense>}
                    </details>
                    <details className="conditional-rules" onToggle={(event) => {
                        const open = event.currentTarget.open;
                        setValidationOpen(open);
                        if (open) setStarted(true);
                      }}>
                      <summary data-testid="data-validation-toggle">{arabic ? 'التحقق من بيانات الجدول' : 'Data validation'}</summary>
                      {validationOpen && desk && <Suspense fallback={<p className="quiet" role="status">{labels.loading}</p>}>
                        <DeferredFillView view="DataValidation" desk={desk} arabic={arabic} />
                      </Suspense>}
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
                      <summary>{arabic ? 'الخطوط وخيارات الطباعة' : 'Fonts and print options'}</summary>
                      {showSettings && desk && <div className="settings-fields">
                        <Suspense fallback={<p className="quiet" role="status">{labels.loading}</p>}>
                          <WorkbenchSettings desk={desk} language={language} />
                        </Suspense>
                      </div>}
                    </details>
                    <div>
                      <details className="approval-seal" open={showSealOptions}
                        onToggle={(event) => {
                          const open = event.currentTarget.open;
                          setSealOpen(open);
                          if (open) setStarted(true);
                        }}>
                        <summary id="approval-seal-heading" data-testid="approval-seal-toggle">
                          {arabic ? 'ختم الاعتماد الرسمي (اختياري)' : 'Official approval seal (optional)'}
                        </summary>
                        {showSealOptions && desk && <Suspense fallback={<p className="quiet" role="status">{labels.loading}</p>}>
                          <DeferredFillView view="ApprovalSealControl" desk={desk} arabic={arabic} />
                        </Suspense>}
                      </details>
                      {desk && (showSealOptions || desk.approvalSeal) && <Suspense>
                        <DeferredFillView view="ApprovalSealStatus" desk={desk} arabic={arabic} />
                      </Suspense>}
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
                        <Suspense><DeferredFillView view="PresetFeedback" invalid={desk.presetError} warnings={desk.presetWarnings} arabic={arabic} /></Suspense>
                      )}
                    </div>
                    <details className="cli-command" data-testid="cli-command-helper" onToggle={(event) => setCliOpen(event.currentTarget.open)}>
                      <summary>{arabic ? 'أمر التشغيل المحلي' : 'Local CLI command'}</summary>
                      {cliOpen && <Suspense fallback={<p className="quiet" role="status">{labels.loading}</p>}>
                        <LocalCliCommand desk={desk} arabic={arabic} />
                      </Suspense>}
                    </details>
                    <details className="print-options" data-testid="archive-path-studio" onToggle={(event) => {
                      const open = event.currentTarget.open;
                      setArchiveOpen(open);
                      if (open) setStarted(true);
                    }}>
                      <summary>{arabic ? 'معاينة مسارات الأرشيف وأسماء الملفات' : 'Archive Path & Filename Preview'}</summary>
                      {archiveOpen && <Suspense fallback={<p className="quiet" role="status">{labels.loading}</p>}>
                        {desk ? <ArchivePathStudio desk={desk} arabic={arabic} /> : <p className="quiet" role="status">{labels.loading}</p>}
                      </Suspense>}
                    </details>
                  </div>
                </section>
              </div>

            </div>

            <section className="sample-gallery" hidden={!fillMode} aria-labelledby="sample-workflows-heading" data-testid="sample-gallery">
              <h2 id="sample-workflows-heading">{labels.sampleWorkflows}</h2>
              <div className="sample-cards">
                {sampleWorkflows.map(workflow => (
                  <button key={workflow} type="button" className="button secondary sample-card" data-testid={`sample-${workflow}`}
                    aria-label={`${labels[workflow]} · ${labels.synthetic}`}
                    aria-current={desk?.sample?.workflow === workflow ? 'true' : undefined}
                    disabled={desk?.busy.pdf || desk?.busy.roster} onClick={() => withDesk((current) => void current.loadSample(workflow))}>
                    <span>{labels[workflow]}</span>
                    <small>{labels.synthetic}{' · '}{labels[`${workflow}Feature`]}</small>
                  </button>
                ))}
              </div>
            </section>

            {desk && desk.rows.length > 0 && (
              <Suspense>
                <DeferredFillView view="Hygiene" key={desk.sourceRevision} desk={desk} arabic={arabic} />
              </Suspense>
            )}
            <QueuePanel desk={desk} language={language} characterKeys={characterKeys} />

            <section id="exports" tabIndex={-1} className="panel exports" aria-labelledby="export-heading">
              <header>
                <h2 id="export-heading">{labels.export}</h2>
                {desk?.results
                  ? <Suspense><DeferredFillView view="CheckedExportCounts" desk={desk} arabic={arabic} /></Suspense>
                  : <p data-testid="export-counts">{labels.exportWait}</p>}
              </header>
              <div className="panel-body export-actions">
                {desk?.archivePathBlocked && desk.archivePathProblem !== 'loading' && <p className="alert" role="status">
                  {arabic ? 'يُستأنف التنزيل بعد تصحيح إعدادات مسار الأرشيف.' : 'Check the archive path settings to enable downloads.'}
                </p>}
                {!subset && <p role="status" className="tag tag-pass" data-testid="export-scope">{fillLabel(labels.exportAll, { count: exportCount })}</p>}
                {desk && (subset || desk.checkedWorker || (desk.grouping && desk.results)) &&
                  <Suspense><DeferredFillView view="ExportDetails" desk={desk} language={language} /></Suspense>}
                <div className="actions">
                  <button type="button" className="button primary" data-testid="download-zip" disabled={!zipEligible || desk?.exporting}
                    onClick={() => desk?.download('zip')}>{arabic ? <span>{labels.zip} <bdi dir="ltr">(ZIP)</bdi></span> : labels.zip}</button>
                  <button type="button" className="button secondary" disabled={!pdfEligible || desk?.exporting}
                    onClick={() => desk?.download('merged')}>{labels.merged}</button>
                  {desk?.template && <Suspense><DeferredFillView view="PrintCertificateDownload" desk={desk} arabic={arabic} /></Suspense>}
                  {desk?.grouping && <Suspense><DeferredFillView view="SplitDownload" desk={desk} arabic={arabic} /></Suspense>}
                </div>
                <div className="actions audit-actions" role="group" aria-label={labels.audit}>
                  <button type="button" className="button secondary" disabled={!desk?.results || emptySubset || desk.exporting || desk.groupingBlocked || desk.archivePathBlocked}
                    onClick={() => desk?.download('csv')}>{arabic ? <span>{labels.auditCsv} <bdi dir="ltr">(CSV)</bdi></span> : labels.auditCsv}</button>
                  <button type="button" className="button secondary" disabled={!desk?.results || emptySubset || desk.exporting || desk.groupingBlocked || desk.archivePathBlocked}
                    onClick={() => desk?.download('json')}>{arabic ? <span>{labels.auditJson} <bdi dir="ltr">(JSON)</bdi></span> : labels.auditJson}</button>
                </div>
                <div className="custody-controls">
                  {desk?.custody ? (
                    <Suspense fallback={custodyPending}>
                      <DeferredFillView view="CompletedCustody" desk={desk} arabic={arabic} label={custodyLabel} />
                    </Suspense>
                  ) : custodyPending}
                </div>
                {desk && (desk.exporting || desk.exportError) && <Suspense><DeferredFillView view="ExportFeedback" desk={desk} language={language} /></Suspense>}
              </div>
            </section>
          </div>

          <div id="workspace-modes" tabIndex={-1} className="workbench-modes" role="group" aria-label={arabic ? 'وضع العمل' : 'Workspace mode'}>
            {modes.map((name) => (
              <button type="button" id={'mode-' + name} className="button" data-testid={'mode-' + name} key={name}
                aria-pressed={mode === name} onClick={() => openMode(name)}>
                <span>{modeLabels[name]}</span>
              </button>
            ))}
          </div>

          <div id="active-mode" tabIndex={-1}>
            {extractOpened && <div hidden={mode !== 'extract'}>
              <Suspense fallback={<p role="status" className="quiet">{labels.loading}</p>}><PdfExtractor arabic={arabic} /></Suspense>
            </div>}
            {opened && <Suspense fallback={utilityMode && <p role="status" className="quiet">{labels.loading}</p>}>
              <UtilityModes mode={utilityMode} opened={opened} design={design} language={language} onUseInFill={useTemplateInFill} />
            </Suspense>}
          </div>
        </div>

        {details && <div className="route-details" dangerouslySetInnerHTML={details} />}
        <section className="checklist" aria-labelledby="checklist-heading">
          <div><h2 id="checklist-heading">{labels.checklistTitle}</h2><p>{labels.checklistSummary}</p></div>
          <button type="button" className="button secondary" onClick={async () => {
            const { scopeChecklist } = await import('./scope-checklist');
            saveDownload(scopeChecklist[arabic ? 'ar' : 'en'], 'arabiform-scope-checklist.txt', 'text/plain;charset=utf-8');
          }}>
            {labels.checklist}
          </button>
        </section>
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
      {shortcutTrigger && (
        <Suspense>
          <ShortcutsDialog arabic={arabic} characterKeys={characterKeys} onChangeCharacterKeys={setCharacterKeys}
            onClose={() => {
              // Clear the dismissed dialog before a new shortcut reuses the same trigger.
              flushSync(() => setShortcutTrigger(undefined));
              shortcutTrigger.focus({ preventScroll: true });
            }} />
        </Suspense>
      )}
    </>
  );
}
