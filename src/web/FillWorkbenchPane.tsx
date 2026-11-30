import { Suspense, useCallback, useState, type ComponentProps, type ReactNode, type SyntheticEvent } from 'react';
import DeferredFillView from './DeferredFillView';
import FilePicker, { chooseLocalFile } from './FilePicker';
import { DEFAULT_FILENAME, type SampleWorkflow } from './workbench-defaults';
import type { FlatSource } from './fill-template-source';
import type { translator } from './labels';
import type { useWorkbench } from './useWorkbench';
import type { PrepressAudit } from '../core/prepress/inspector';

type Desk = ReturnType<typeof useWorkbench>;
type Language = ReturnType<typeof translator>;
export type IdleFillCopy = { queue: string; exports: string; preview: string; glossary: string; progress: string; samples: string };
export type FillDrawer = 'starter' | 'archive' | 'rules' | 'lookup' | 'validation' | 'settings' | 'seal';

export type FillPaneSeed = { pattern?: string; cliSummary?: string; details: Partial<Record<FillDrawer, boolean>> };
export type FillPaneProps = {
  language: Language;
  initialPanels?: IdleFillCopy;
  desk?: Desk;
  characterKeys: boolean;
  prepressPages?: PrepressAudit['pages'];
  hidden?: boolean;
  withDesk: (action: (current: Desk) => void) => void;
  start: () => void;
  openDesigner: (source: FlatSource) => void;
};

export function FillWorkbenchPane({
  language, initialPanels, desk, characterKeys, prepressPages, hidden, withDesk, start, openDesigner,
  seed, hydrating,
}: FillPaneProps & { seed?: FillPaneSeed; hydrating?: boolean }) {
  const { arabic, labels, zh } = language;
  const [starterOpen, setStarterOpen] = useState(seed?.details.starter ?? false);
  const [coldPattern, setColdPattern] = useState(seed?.pattern ?? DEFAULT_FILENAME);
  const [cliSummary] = useState(seed?.cliSummary);
  const [archiveOpen, setArchiveOpen] = useState(seed?.details.archive ?? false);
  const [rulesOpen, setRulesOpen] = useState(seed?.details.rules ?? false);
  const [lookupOpen, setLookupOpen] = useState(seed?.details.lookup ?? false);
  const [validationOpen, setValidationOpen] = useState(seed?.details.validation ?? false);
  const [settingsOpen, setSettingsOpen] = useState(seed?.details.settings);
  const showSettings = settingsOpen ?? Boolean(desk && (desk.template || desk.roster || desk.busy.pdf || desk.busy.roster));
  const [sealOpen, setSealOpen] = useState(seed?.details.seal);
  const showSealOptions = sealOpen ?? Boolean(desk?.approvalSeal);

  const hasExportState = desk && (desk.template || desk.roster || desk.exportScope.exportScope === 'selected-subset'
    || desk.archivePathBlocked || desk.exportError);
  const loadingStatus = <p className="quiet" role="status">{labels.loading}</p>;
  const fillView = (props: ComponentProps<typeof DeferredFillView>, fallback?: ReactNode) =>
    <Suspense fallback={fallback}><DeferredFillView {...props} /></Suspense>;
  const idleProgress = initialPanels
    ? <section className="guided-progress" aria-label={labels.guided.progress} data-testid="guided-progress"
        data-step={1} data-status="idle" dangerouslySetInnerHTML={{ __html: initialPanels.progress }} />
    : fillView({ view: 'GuidedProgress', language, step: 1, status: 'idle', nextAction: labels.guided.idleAction });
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
  const [starterBefore, starterAfter] = labels.guided.starter.split('CSV');

  function startOnToggle(setOpen: (open: boolean) => void) {
    return (event: SyntheticEvent<HTMLDetailsElement>) => {
      const open = event.currentTarget.open;
      setOpen(open);
      if (open) start();
    };
  }

  return <>
    {desk && (desk.template || desk.roster)
      ? fillView({ view: 'ActiveGuidedProgress', desk, language }, idleProgress)
      : idleProgress}
    <div className="workbench-grid">
      <section className="panel source-panel" aria-labelledby="files-heading">
        <header className="wide-heading">
          <h2 id="files-heading" tabIndex={-1}>{labels.files}</h2>
          {(!desk?.sample?.prefilled && (desk?.sample || desk?.template?.synthetic)) && <strong className="tag tag-pass">{labels.synthetic}</strong>}
        </header>
        <div className="panel-body file-stack">
          <div className="primary-sources">
            <div data-fill-pdf>
              <FilePicker
                id="pdf-upload"
                fillCommand="loadPdf"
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
              {desk?.errors.pdf && fillView({ view: 'SourceError', code: desk.errors.pdf, arabic, onDesign: desk.flatSource ? () => openDesigner(desk.flatSource!) : undefined })}
            </div>
            <div>
              <FilePicker
                id="roster-upload"
                fillCommand="loadRoster"
                label={labels.yourRoster}
                pickerLabel={labels.chooseRoster}
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                filename={desk?.roster?.name}
                placeholder={<>{labels.noRoster}{' '}<bdi dir="ltr">.xlsx</bdi></>}
                isLoading={desk?.busy.roster}
                loadingLabel={labels.loading}
                onChoose={(file) => withDesk((current) => void current.loadRoster(file))}
              />
              {desk?.errors.roster && fillView({ view: 'SourceError', code: desk.errors.roster, arabic, calculatorSource: desk.errors.calculatorSource })}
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
            ? <details className="source-glossary" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: initialPanels.glossary }} />
            : fillView({ view: 'SourceGlossary', language })}
          <details className="conditional-rules source-lookup" data-fill-drawer="lookup" suppressHydrationWarning onToggle={startOnToggle(setLookupOpen)}>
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
            ? <DeferredFillView view="WorkbenchPreview" template={desk.template} desk={desk} language={language} prepressPages={prepressPages} />
            : <DeferredFillView view="EmptyPreview" language={language} />}
          </Suspense>,
        }
      )} />

      <div className="setup">
        {desk?.sample?.prefilled === true
          ? desk.sample.notice && fillView({ view: 'CalculatorPrefillCue', notice: desk.sample.notice, language: language.locale })
          : desk?.sample && <div className="source-note" aria-live="polite"><p>{zh?.syntheticNotice ?? desk.sample.notice}</p></div>}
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
            <details className="conditional-rules" data-fill-drawer="rules" suppressHydrationWarning onToggle={startOnToggle(setRulesOpen)}>
              <summary data-testid="conditional-rules-toggle">{labels.shell.rules}</summary>
              {rulesOpen && desk && fillView({ view: 'ConditionalRules', desk, arabic }, loadingStatus)}
            </details>
            <details className="conditional-rules" data-fill-drawer="validation" suppressHydrationWarning onToggle={startOnToggle(setValidationOpen)}>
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
            <details className="print-options" data-fill-drawer="settings" open={showSettings} onToggle={(event) => {
              const open = event.currentTarget.open;
              if (open !== showSettings) setSettingsOpen(open);
              if (open) start();
            }}>
              <summary>{labels.shell.printOptions}</summary>
              {showSettings && desk && <div className="settings-fields">
                {fillView({ view: 'WorkbenchSettings', desk, language }, loadingStatus)}
              </div>}
            </details>
            <div>
              <details className="approval-seal" data-fill-drawer="seal" open={showSealOptions}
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
                  <input type="file" data-testid="preset-upload" data-fill-command="importPreset" aria-label={labels.presetImport} accept=".json,application/json" disabled={desk?.exporting}
                    onChange={(event) => chooseLocalFile(event, (file) => withDesk((current) => void current.importPreset(file)))} />
                </label>
                <button type="button" className="button secondary" data-testid="preset-download" disabled={!desk?.template || !desk.sheet || desk.settingsSaveBlocked || desk.virtualTemplateBlocked || desk.conditionalSaveBlocked}
                  onClick={() => void desk?.exportPreset()}>{labels.presetExport}</button>
              </div>
              {desk && (desk.presetError || desk.presetWarnings) && (
                fillView({ view: 'PresetFeedback', invalid: desk.presetError, warnings: desk.presetWarnings, arabic })
              )}
            </div>
            <details className="cli-command" data-fill-drawer="cli" suppressHydrationWarning data-testid="cli-command-helper"
              {...(cliSummary ? {
                // App owns the CLI content even when this drawer is already open during hydration.
                dangerouslySetInnerHTML: { __html: cliSummary },
                ref: (drawer: HTMLDetailsElement | null) => {
                  const summary = drawer?.querySelector('summary');
                  if (summary && summary.textContent !== labels.shell.cli) summary.textContent = labels.shell.cli;
                },
              } : { children: <summary>{labels.shell.cli}</summary> })} />
            <details className="print-options" data-fill-drawer="archive" suppressHydrationWarning data-testid="archive-path-studio" onToggle={startOnToggle(setArchiveOpen)}>
              <summary>{labels.shell.archive}</summary>
              {!hydrating && archiveOpen && (desk ? fillView({ view: 'ArchivePathStudio', desk, arabic }, loadingStatus) : loadingStatus)}
            </details>
          </div>
        </section>
      </div>

    </div>

    <section className="sample-gallery" hidden={hidden} aria-labelledby="sample-workflows-heading" data-testid="sample-gallery">
      <h2 id="sample-workflows-heading">{labels.sampleWorkflows}</h2>
      {initialPanels
        ? <div className="sample-cards" ref={reflectSampleState} onClick={(event) => {
          const card = (event.target as Element | null)?.closest<HTMLButtonElement>('button[data-sample-workflow]');
          if (card && !card.disabled) selectSample(card.dataset.sampleWorkflow as SampleWorkflow);
        }} dangerouslySetInnerHTML={{ __html: initialPanels.samples }} />
        : fillView({ view: 'SampleCards', language, active: activeSample, busy: sampleBusy, onSelect: selectSample })}
      <details data-fill-drawer="starter" suppressHydrationWarning onToggle={event => setStarterOpen(event.currentTarget.open)}>
        <summary>{zh?.starter.title ?? (arabic ? 'نماذج جاهزة للشرق الأوسط وشمال أفريقيا' : 'MENA starter templates')}</summary>
        {!hydrating && starterOpen && fillView({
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
  </>;
}
