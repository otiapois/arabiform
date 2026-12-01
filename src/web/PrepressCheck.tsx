import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { PrepressAudit, inspectPrepress } from '../core/prepress/inspector';
import { loadFonts } from './bundled-assets';
import type { translator } from './labels';
import { saveDownload } from './resources';
import type { CellCorrection } from './roster-source';
import type { useWorkbench } from './useWorkbench';
import { prepressCopy } from './prepress-copy';
import './prepress-check.css';

const PdfPreview = lazy(() => import('./PdfPreview'));
const findingLimit = 24;
const tabNames = ['print', 'text'] as const;

function loadInspectionModules() {
  return Promise.all([import('../core/prepress/inspector'), import('../core/prepress/bidi-preflight'), loadFonts()]);
}

type Desk = ReturnType<typeof useWorkbench>;
type Language = ReturnType<typeof translator>;
type Finding = PrepressAudit['findings'][number];
type Inputs = Parameters<typeof inspectPrepress>[0];
type Ready = {
  input: Inputs;
  audit: PrepressAudit;
  csv: () => string;
  clean: (value: string) => string;
};
type Application = {
  before: number;
  changed: number;
  beforeRows: Desk['rows'];
  afterRows?: Desk['rows'];
  sourceRevision: Desk['sourceRevision'];
  revision: Desk['cellRevision'];
};

export default function PrepressCheck({ desk, language, open, initialDemo, publish, onClose }: {
  desk?: Desk;
  language: Language;
  open: boolean;
  initialDemo?: boolean;
  publish: (audit: PrepressAudit | undefined) => void;
  onClose: () => void;
}) {
  const { arabic, labels } = language;
  const locale = arabic ? 'ar' : 'en';
  const copy = prepressCopy[language.locale === 'zh-CN' ? 'zh-CN' : locale];
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const initialDemoSettled = useRef(false);
  const [tab, setTab] = useState<(typeof tabNames)[number]>('print');
  const [margin, setMargin] = useState(5);
  const [completed, setCompleted] = useState<Ready | { input: Inputs; error: true }>();
  const [application, setApplication] = useState<Application>();
  const [conflict, setConflict] = useState(false);
  const [limit, setLimit] = useState(findingLimit);
  const [sampleRequested, setSampleRequested] = useState(false);
  const [retry, setRetry] = useState(0);
  const template = desk?.template;
  const dataBytes = desk?.roster?.bytes;
  const rows = desk?.rows;
  const preferredFont = desk?.font;
  const customFont = desk?.customFont?.status === 'ready' ? desk.customFont.bytes : undefined;
  const approvalSeal = desk?.output.approvalSeal ?? undefined;
  const qrStamp = desk?.output.qrStamp;
  const inputs = useMemo<Inputs | undefined>(() => template && ({
    templateBytes: template.bytes, dataBytes, rows: dataBytes ? rows : undefined, safeMarginMm: margin,
    preferredFont, customFont, approvalSeal, qrStamp,
  }), [template, dataBytes, rows, margin, preferredFont, customFont, approvalSeal, qrStamp]);
  const result = completed?.input === inputs ? completed : undefined;
  const ready = result && 'audit' in result ? result : undefined;
  const audit = ready?.audit;
  const canLoadSample = Boolean(desk && !template && !desk.roster && !desk.flatSource && !desk.busy.pdf && !desk.busy.roster);
  const loadingSample = Boolean(sampleRequested && (desk?.busy.pdf || desk?.busy.roster));
  const isSample = desk?.sample?.workflow === 'prepress';
  const printFindings = useMemo(() => audit?.findings.filter(finding => finding.section === 'print' && finding.severity !== 'GREEN') ?? [], [audit]);
  const textFindings = useMemo(() => audit?.findings.filter(finding => finding.section === 'bidi') ?? [], [audit]);
  const textIssues = textFindings.filter(finding => finding.severity !== 'GREEN').length;
  const showTextFindings = audit && (dataBytes || textFindings.length > 0);
  const editable = useMemo(() => {
    const names = new Set(desk?.primarySheet?.headers);
    if (desk?.lookup?.status === 'loaded') names.delete(desk.lookup.primaryKeyColumn);
    return names;
  }, [desk?.primarySheet?.headers, desk?.lookup]);
  const corrections = useMemo(() => {
    const changes: CellCorrection[] = [];
    if (!ready || !rows) return changes;
    const seen = new Set<string>();
    for (const { autoFixable, rowIndex, fieldName } of textFindings) {
      if (!autoFixable || rowIndex === undefined || !fieldName || !editable.has(fieldName)) continue;
      const key = JSON.stringify([rowIndex, fieldName]);
      if (seen.has(key)) continue;
      seen.add(key);
      const value = rows[rowIndex]?.values[fieldName];
      if (value === undefined) continue;
      const after = ready.clean(value);
      if (after !== value) changes.push({ rowIndex, column: fieldName, after });
    }
    return changes;
  }, [ready, rows, textFindings, editable]);

  const currentApplication = application?.sourceRevision === desk?.sourceRevision
    && application?.revision === desk?.cellRevision && (!application?.afterRows || application.afterRows === rows)
    ? application : undefined;
  const afterApplication = currentApplication && ready && currentApplication.beforeRows !== rows ? currentApplication : undefined;
  const types = new Set(audit?.pages.flatMap(page => page.fonts.map(font => font.embedding)));
  const markChecks = textFindings.flatMap(finding => finding.fontIntegrity ?? []);
  const markBadge = markChecks.some(check => check === 'unsupported') ? copy.marksReview
    : markChecks.some(check => check === 'unavailable') ? copy.marksUnavailable : markChecks.length ? copy.marksVerified : '—';
  const fontBadge = types.has('custom-unembedded') ? copy.fontUnembedded : types.has('standard-14-unembedded') ? copy.fontStandard
    : types.size ? copy.fontEmbedded : copy.fontNone;
  const severity = audit?.severity;
  const status = severity === 'RED' ? copy.red : severity === 'YELLOW' ? copy.yellow : severity === 'GREEN' ? copy.green : undefined;

  const loadSample = useCallback(() => {
    if (!canLoadSample || !desk) return;
    initialDemoSettled.current = true;
    setSampleRequested(true);
    setApplication(undefined);
    // Start the audit imports while the Fill workbench opens the local fixture.
    void loadInspectionModules().catch(() => undefined);
    void desk.loadSample('prepress');
  }, [canLoadSample, desk]);

  useEffect(() => {
    if (initialDemo && open && !initialDemoSettled.current) loadSample();
  }, [initialDemo, open, loadSample]);

  useEffect(() => {
    if (!inputs) return;
    let active = true;
    void loadInspectionModules().then(async ([engine, bidi, fonts]) => {
      if (!active) return;
      const audit = await engine.inspectPrepress({ ...inputs, fonts });
      if (active) setCompleted({ input: inputs, audit, csv: () => engine.prepressAuditCsv(audit), clean: bidi.cleanSafeBidiIssues });
    }).catch(() => {
      if (active) setCompleted({ input: inputs, error: true });
    });
    return () => { active = false; };
  }, [inputs, retry]);

  useLayoutEffect(() => { publish(audit); }, [audit, publish]);
  useLayoutEffect(() => {
    if (afterApplication && !afterApplication.afterRows && rows) setApplication({ ...afterApplication, afterRows: rows });
  }, [afterApplication, rows]);
  useLayoutEffect(() => {
    if (open && dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      close.current?.focus();
    }
  }, [open]);

  function dismiss() {
    initialDemoSettled.current = true;
    dialog.current?.close();
    desk?.showPrepressSamplePreview();
    onClose();
  }

  function fix() {
    if (!desk || !ready || desk.exporting || !corrections.length) return;
    const applied = desk.applyPrepressChanges(corrections);
    setConflict(!applied);
    if (!applied) return;
    setApplication({ before: textIssues, changed: corrections.length, beforeRows: desk.rows,
      sourceRevision: desk.sourceRevision, revision: desk.cellRevision + 1 });
  }

  function save(extension: 'json' | 'csv') {
    if (!ready) return;
    saveDownload(extension === 'json' ? JSON.stringify(ready.audit, null, 2) + '\n' : ready.csv(),
      'preflight-audit.' + extension, extension === 'json' ? 'application/json' : 'text/csv;charset=utf-8');
  }

  function findings(items: readonly Finding[]) {
    return <ul className="prepress-findings" role="list">
      {items.slice(0, limit).map((finding, index) => {
        const bidi = finding.section === 'bidi' ? finding : undefined;
        const print = finding.section === 'print' ? finding : undefined;
        const pageNumber = print?.pageNumber;
        const rowIndex = bidi?.rowIndex;
        const field = finding.fieldName;
        const deficit = print?.deficitMm;
        const item = print?.footprintKind === 'approval-seal' ? copy.seal : print?.footprintKind === 'qr-stamp' ? copy.qr : undefined;
        return <li key={index} data-finding={bidi?.category ?? finding.code} data-severity={finding.severity}>
          <div className="prepress-location">
            {rowIndex !== undefined && <strong>{copy.row} <bdi dir="ltr">{rowIndex + 1}</bdi></strong>}
            {bidi?.sourceRowNumber !== undefined && <span>{copy.sourceRow} <bdi dir="ltr">{bidi.sourceRowNumber}</bdi></span>}
            {pageNumber !== undefined && <button type="button" className="text-button"
              onClick={() => desk?.setPreviewPage(pageNumber)}>{copy.page} <bdi dir="ltr">{pageNumber}</bdi></button>}
            {field && <strong>{copy.field} <bdi dir="auto">{field}</bdi></strong>}
            {!field && item && <strong>{item}</strong>}
          </div>
          <p>{finding.summary[locale]}</p>
          {deficit && <div className="prepress-deficit">
            {(['top', 'right', 'bottom', 'left'] as const).map(edge => deficit[edge] > 0 &&
              <span key={edge}>{copy[edge]} <bdi dir="ltr">{deficit[edge].toFixed(2)} mm</bdi></span>)}
          </div>}
          {bidi && bidi.severity !== 'GREEN' && <small>
            {bidi.autoFixable && editable.has(bidi.fieldName) ? copy.fixable : copy.review}
            {bidi.autoFixable && !editable.has(bidi.fieldName) ? ' · ' + copy.otherSource : ''}
          </small>}
        </li>;
      })}
    </ul>;
  }

  const bytes = desk?.results?.[desk.selected]?.status === 'pass' ? desk.previewBytes ?? template?.bytes : template?.bytes;

  return <dialog ref={dialog} id="pre-export-check" className="prepress-dialog" data-testid="prepress-dialog"
    aria-labelledby="prepress-title" onCancel={event => { event.preventDefault(); dismiss(); }}
    onKeyDown={event => {
      if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
      const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:enabled, input:enabled'))
        .filter(control => control.tabIndex >= 0 && control.getClientRects().length);
      const first = controls[0];
      const last = controls.at(-1);
      if (event.target !== (event.shiftKey ? first : last)) return;
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }}>
    <div className="prepress-head">
      <header>
        <h2 id="prepress-title">{copy.title}</h2>
        <button ref={close} type="button" className="button secondary" onClick={dismiss}>{copy.close}</button>
      </header>
      {status && <p className="prepress-status" role="status" data-testid="prepress-status" data-severity={severity}>
        <span className="prepress-light" aria-hidden="true" />{status}
      </p>}
    </div>
    <div className="prepress-tabs" role="tablist" aria-label={copy.tabs} onKeyDown={event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 'print' : event.key === 'End' ? 'text' : tab === 'print' ? 'text' : 'print';
      setTab(next);
      dialog.current?.querySelector<HTMLElement>('#prepress-tab-' + next)?.focus();
    }}>
      {tabNames.map(name => <button key={name} id={'prepress-tab-' + name} type="button" role="tab" tabIndex={tab === name ? 0 : -1}
        aria-selected={tab === name} aria-controls={'prepress-panel-' + name} onClick={() => setTab(name)}>{copy[name]}</button>)}
    </div>
    <div className="prepress-body">
      <div className="prepress-sample">
        {!isSample && <button type="button" className="button secondary" disabled={!canLoadSample}
          aria-describedby={!canLoadSample ? 'prepress-sample-note' : undefined}
          onClick={loadSample}>{copy.sample}</button>}
        {isSample ? <span className="tag tag-pass">{copy.sampleLabel}</span>
          : loadingSample ? <p className="quiet" id="prepress-sample-note" role="status">{copy.loading}</p>
            : !canLoadSample && desk && <p className="quiet" id="prepress-sample-note">{copy.sampleUnavailable}</p>}
      </div>
      {inputs && !result && <p className="quiet" role="status">{copy.checking}</p>}
      {result && 'error' in result && <div className="alert" role="alert">
        <p>{copy.error}</p>
        <button className="text-button" type="button" onClick={() => { setCompleted(undefined); setRetry(retry + 1); }}>{copy.retry}</button>
      </div>}
      {sampleRequested && desk?.errors.pdf && <p className="alert" role="alert">{copy.sampleError}</p>}
      <section role="tabpanel" id="prepress-panel-print" aria-labelledby="prepress-tab-print" hidden={tab !== 'print'}>
        {!template && !loadingSample && <p className="quiet">{copy.missingPdf}</p>}
        {open && tab === 'print' && template && desk && <div className="prepress-print-grid">
          <div className="prepress-paper">
            <Suspense fallback={<p className="quiet" role="status">{labels.previewBusy}</p>}>
              <PdfPreview bytes={bytes} fields={template.info.fields} overlays={template.overlays} language={language}
                minSize={desk.minFontSize} unavailable={false} requestedPage={desk.previewPage} onPageChange={desk.setPreviewPage}
                compact fitToBed prepressPages={audit?.pages} />
            </Suspense>
            <ul className="prepress-legend" role="list">
              <li data-guide="trim">{copy.trim}</li>
              <li data-guide="bleed">{copy.bleed}</li>
              <li data-guide="safe"><bdi dir="ltr">{margin} mm</bdi> {copy.safe}</li>
            </ul>
          </div>
          <div className="prepress-print-details">
            <label>
              {copy.margin}
              <span className="prepress-margin-value" dir="ltr"><input type="number" min="3" max="15" step="0.1" defaultValue={margin} dir="ltr" data-testid="prepress-margin"
                onChange={event => {
                  const value = event.currentTarget.valueAsNumber;
                  if (value >= 3 && value <= 15) setMargin(value);
                }} onBlur={event => { event.currentTarget.value = String(margin); }} /> <bdi dir="ltr">mm</bdi></span>
            </label>
            <p className="quiet">{copy.legend}</p>
            {audit && <dl className="prepress-fonts">
              <div><dt>{copy.fonts}</dt><dd data-testid="prepress-fonts">{fontBadge}</dd></div>
              <div><dt>{copy.marks}</dt><dd data-testid="prepress-diacritics">{markBadge}</dd></div>
            </dl>}
            {printFindings.length ? findings(printFindings) : audit && <p>{copy.printPass}</p>}
            {printFindings.length > limit && <button className="text-button" type="button" onClick={() => setLimit(limit + findingLimit)}>{copy.more}</button>}
          </div>
        </div>}
      </section>
      <section role="tabpanel" id="prepress-panel-text" aria-labelledby="prepress-tab-text" hidden={tab !== 'text'}>
        {tab === 'text' && <>
          {!showTextFindings && (!template || (!dataBytes && result)) && !loadingSample && <p className="quiet">{copy.missingRows}</p>}
          {showTextFindings && <>
            <div className="prepress-fix">
              {dataBytes && <button type="button" className="button primary" disabled={!corrections.length || desk?.exporting}
                onClick={fix}>{copy.fix}</button>}
              <p data-testid="prepress-text-count" data-count={textIssues}>{copy.issues} <bdi dir="ltr">{textIssues}</bdi></p>
            </div>
            {afterApplication && <p className="prepress-change" role="status" data-testid="prepress-change"
              data-before={afterApplication.before} data-after={textIssues} data-changed={afterApplication.changed}>
              {copy.issues} <bdi dir="ltr">{afterApplication.before} → {textIssues}</bdi>
              {' · '}{copy.updated} <bdi dir="ltr">{afterApplication.changed}</bdi>
            </p>}
            {textFindings.length ? findings(textFindings) : <p>{copy.textPass}</p>}
            {textFindings.length > limit && <button className="text-button" type="button" onClick={() => setLimit(limit + findingLimit)}>{copy.more}</button>}
          </>}
          {currentApplication && !ready && <p className="quiet" role="status">{copy.applying}</p>}
          {conflict && <p className="alert" role="alert">{copy.changed}</p>}
        </>}
      </section>
    </div>
    <footer className="prepress-footer">
      {(['json', 'csv'] as const).map(extension => <button type="button" key={extension}
        className="button secondary" disabled={!audit} onClick={() => save(extension)}>
        <span>{copy.download}</span><bdi dir="ltr">{'(.' + extension + ')'}</bdi>
      </button>)}
    </footer>
  </dialog>;
}
