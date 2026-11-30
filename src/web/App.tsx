import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type MouseEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { MoreToolsMenuSlot } from './components/MoreToolsMenuSlot';
import type { translator, WorkbenchLocale } from './labels';
import type { PrepressAudit } from '../core/prepress/inspector';
import type { CommercialOfferId } from './commercial-config';
import type { MenaStarterLaunch } from './mena-routes';
import type { FlatSource, MigratedTemplate } from './fill-template-source';
import type { useWorkbench } from './useWorkbench';
import type { SampleWorkflow } from './workbench-defaults';
import type { IdleFillCopy } from './FillWorkbenchPane';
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
  idlePanels?: IdleFillCopy & {
    fill: string; checklist: string; header: string; hero: string; footer: string;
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
    setFillOpened(true);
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
  const [fillHost, setFillHost] = useState<HTMLDivElement | null>(null);
  const [fillOpened, setFillOpened] = useState(false);
  const coldDrawers = useRef(new Set<HTMLDetailsElement>());
  const fillReady = useRef(false);
  const markFillReady = useCallback(() => { fillReady.current = true; }, []);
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
  const [prepressOpen, setPrepressOpen] = useState<boolean | undefined>(initialPrepressDemo || undefined);
  const [prepressAudit, setPrepressAudit] = useState<PrepressAudit>();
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

  function localeLink(event: MouseEvent<HTMLElement>) {
    const link = (event.target as Element | null)?.closest<HTMLElement>('[data-workbench-locale]');
    const locale = link?.dataset.workbenchLocale as WorkbenchLocale | undefined;
    if (!locale) return;
    if (locale === 'zh-CN') {
      void chooseLanguage(locale);
    } else if (link instanceof HTMLAnchorElement && (started || opened || extractOpened || !initialCopy)
        && !event.defaultPrevented && !event.button && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      void chooseLanguage(locale, link.pathname, true);
    }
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

  const loadingStatus = <p className="quiet" role="status">{labels.loading}</p>;
  const fillView = (props: ComponentProps<typeof DeferredFillView>, fallback?: ReactNode) =>
    <Suspense fallback={fallback}><DeferredFillView {...props} /></Suspense>;
  const staticQuickStart = (html: string) => <section className="quick-start" aria-labelledby="quick-start-heading" onClick={(event) => {
    const goal = (event.target as Element | null)?.closest<HTMLButtonElement>('button[data-quick-goal]');
    const next = goal?.dataset.quickGoal as Mode | undefined;
    if (next) openGoal(next, goal ?? undefined);
  }} dangerouslySetInnerHTML={{ __html: html }} />;
  const quickStart = initialPanels?.quickstart[mode];
  const downloadChecklist = () => void import('./scope-checklist').then(({ downloadScopeChecklist }) => downloadScopeChecklist(arabic));
  const severity = prepressAudit?.severity;
  const description = severity && labels.shell[severity === 'RED' ? 'needsAttention' : severity === 'YELLOW' ? 'review' : 'looksGood'];
  const sampleBusy = desk?.busy.pdf && desk.busy.roster;
  const shortcuts = characterKeys ? (arabic ? '? ؟' : '?') : undefined;
  const syncHero = (hero: HTMLElement | null) => {
    if (!hero) return;
    const sample = hero.querySelector<HTMLButtonElement>('.sample-button')!;
    const prepress = hero.querySelector<HTMLButtonElement>('#check-before-export')!;
    sample.hidden = prepress.hidden = !fillMode;
    sample.disabled = Boolean(sampleBusy);
    prepress.setAttribute('aria-expanded', String(prepressOpen === true));
    if (severity && description) {
      prepress.dataset.severity = severity;
      prepress.setAttribute('aria-description', description);
    } else {
      delete prepress.dataset.severity;
      prepress.removeAttribute('aria-description');
    }
  };
  const syncFooter = (footer: HTMLElement | null) => {
    const button = footer?.querySelector('[data-testid="shortcuts-open"]');
    if (shortcuts) button?.setAttribute('aria-keyshortcuts', shortcuts);
    else button?.removeAttribute('aria-keyshortcuts');
  };
  const coldFillAction = useRef<(event: Event) => void>(() => {});
  coldFillAction.current = (event) => {
    if (fillReady.current || !(event.target instanceof Element)) return;
    const target = event.target;
    if (event.type === 'toggle' && target instanceof HTMLDetailsElement && target.dataset.fillDrawer) {
      event.stopImmediatePropagation();
      coldDrawers.current.add(target);
      if (!target.open) return;
      if (target.dataset.fillDrawer === 'cli' || target.dataset.fillDrawer === 'starter') setFillOpened(true);
      else setStarted(true);
    } else if (event.type === 'click') {
      const button = target.closest<HTMLButtonElement>('button[data-sample-workflow], [data-testid="quick-starter-csv"]');
      if (!button || button.disabled) return;
      // Hydration can attach listeners before the first commit. A cold action has one owner.
      event.stopImmediatePropagation();
      const workflow = button.dataset.sampleWorkflow as SampleWorkflow | undefined;
      if (workflow) withDesk(current => void current.loadSample(workflow));
      else void import('./download-quick-starter').then(({ downloadQuickStarter }) => downloadQuickStarter());
    } else if (event instanceof DragEvent && target.closest('[data-fill-pdf] .file-box')) {
      event.stopImmediatePropagation();
      event.preventDefault();
      const file = event.type === 'drop' ? event.dataTransfer?.files[0] : undefined;
      if (file) withDesk(current => void current.loadPdf(file));
    } else if (target instanceof HTMLInputElement) {
      if (event.type === 'input' && target.classList.contains('pattern-input')) {
        event.stopImmediatePropagation();
        const value = target.value;
        withDesk(current => current.changePattern(value));
      } else if (event.type === 'change' && target.type === 'file') {
        event.stopImmediatePropagation();
        const file = target.files?.[0];
        if (!file) return;
        target.value = '';
        if (target.id === 'pdf-upload') withDesk(current => void current.loadPdf(file));
        else if (target.id === 'roster-upload') withDesk(current => void current.loadRoster(file));
        else if (target.dataset.testid === 'preset-upload') withDesk(current => void current.importPreset(file));
      }
    }
  };
  useLayoutEffect(() => {
    if (!fillHost) return;
    const events = ['toggle', 'click', 'dragover', 'drop', 'input', 'change'];
    const activate = (event: Event) => coldFillAction.current(event);
    for (const event of events) fillHost.addEventListener(event, activate, true);
    return () => { for (const event of events) fillHost.removeEventListener(event, activate, true); };
  }, [fillHost]);

  return (
    <>
      {started && <Suspense><WorkbenchRuntime locale={arabic ? 'ar' : 'en'} publish={publishDesk} /></Suspense>}
      <a className="skip-link" href="#workbench">{labels.skip}</a>
      <header className="site-header" onClick={localeLink} {...(initialPanels
        ? { dangerouslySetInnerHTML: { __html: initialPanels.header } }
        : { children: fillView({ view: 'SiteHeaderCopy', language, base }) })} />

      <main className="shell">
        <section className="hero" aria-labelledby="studio-title" ref={initialPanels && syncHero} onClick={(event) => {
          const button = (event.target as Element | null)?.closest('button');
          if (button?.id === 'check-before-export') { setStarted(true); setPrepressOpen(true); }
          else if (button?.classList.contains('sample-button')) withDesk(current => void current.loadSample());
        }} {...(initialPanels ? { dangerouslySetInnerHTML: { __html: initialPanels.hero } }
          : { children: fillView({ view: 'HeroCopy', language, heading: initialCopy ? heading : undefined,
            summary: initialCopy ? summary : undefined, fillMode, sampleBusy, prepressOpen, severity, description }) })} />
        {prepressOpen !== undefined && <Suspense>
          <ActiveOverlays view="prepress" initialDemo={initialPrepressDemo || undefined} desk={desk} language={language}
            open={prepressOpen} publish={setPrepressAudit} onClose={() => setPrepressOpen(false)} />
        </Suspense>}

        <div id="workbench" tabIndex={-1}>
          {quickStart !== undefined ? staticQuickStart(quickStart)
            : fillView({ view: 'QuickStart', language, mode, open: openGoal },
              initialPanels?.quickstart.fill && staticQuickStart(initialPanels.quickstart.fill))}
          <div className="workbench" ref={setFillHost} hidden={!fillMode}
            dangerouslySetInnerHTML={idlePanels ? { __html: idlePanels.fill } : undefined} />
          {fillHost && (started || fillOpened || !initialCopy || !idlePanels) && fillView({
            view: 'ActiveFillPane', host: fillHost, coldDrawers: coldDrawers.current, onReady: markFillReady,
            initialLanguage, idlePanels, language, initialPanels, desk, characterKeys,
            hidden: !fillMode, prepressPages: prepressAudit?.pages, withDesk, start: () => setStarted(true),
            openDesigner: source => {
              openMode('design', source);
              document.getElementById('mode-design')?.focus();
            },
          })}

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
      <footer className="site-footer" ref={initialPanels && syncFooter} onClick={(event) => {
        const button = (event.target as Element | null)?.closest<HTMLButtonElement>('[data-testid="shortcuts-open"]');
        if (button) setShortcutTrigger(button);
      }} {...(initialPanels ? { dangerouslySetInnerHTML: { __html: initialPanels.footer } }
        : { children: fillView({ view: 'SiteFooterCopy', language, shortcuts }) })} />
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
