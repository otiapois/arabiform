import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type MouseEvent, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { MoreToolsMenuSlot } from './components/MoreToolsMenuSlot';
import type { translator, WorkbenchLanguageSession, WorkbenchLocale } from './labels';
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
const LocalCliCommand = lazy(() => import('./LocalCliCommand'));

type Desk = ReturnType<typeof useWorkbench>;
type Mode = 'fill' | 'extract' | UtilityMode;
const modes: readonly Mode[] = ['fill', 'extract', 'design', 'create', 'verify', 'packet', 'compare', 'compare-batches', 'statement'];
const base = import.meta.env.BASE_URL;
const arabicWorkbench = base + 'ar/pdf-mail-merge' + (base !== '/' ? '/' : '');

export type IdlePanels = IdleFillCopy & {
  fill: string; checklist: string; header: string; hero: string; footer: string; quickstart: string;
} & Partial<Record<`quickstart-${Mode}`, string>>;

type AppProps = {
  language: ReturnType<typeof translator>;
  details?: { __html: string };
  initialPrepressDemo?: boolean;
  initialStarter?: MenaStarterLaunch;
  idlePanels?: IdlePanels;
};

export function App({ language: initialLanguage, details, initialPrepressDemo = false, initialStarter, idlePanels }: AppProps) {
  const [language, setLanguage] = useState(initialLanguage);
  const { arabic, labels } = language;
  const initialCopy = language.locale === initialLanguage.locale;
  const initialPanels = initialCopy ? idlePanels : undefined;

  const localeSession = useRef<WorkbenchLanguageSession>({ action: 0, path: location.pathname });
  const chooseLanguage = useCallback(async (locale: WorkbenchLocale, path?: string, push?: boolean) => {
    const session = localeSession.current;
    const action = ++session.action;
    const { chooseWorkbenchLanguage } = await import('./labels');
    await chooseWorkbenchLanguage(session, action, initialLanguage, locale, path, push, (copy) => {
      setLanguage(copy);
      setFillOpened(true);
    });
  }, [initialLanguage]);
  useEffect(() => {
    const followHistory = () => {
      if (location.pathname === localeSession.current.path) return;
      void chooseLanguage(location.pathname === arabicWorkbench ? 'ar' : 'en', location.pathname);
    };
    window.addEventListener('popstate', followHistory);
    return () => window.removeEventListener('popstate', followHistory);
  }, [chooseLanguage]);
  const [desk, setDesk] = useState<Desk>();
  const [started, setStarted] = useState(initialPrepressDemo || Boolean(initialStarter));
  const [fillHost, setFillHost] = useState<HTMLDivElement | null>(null);
  const [fillOpened, setFillOpened] = useState(false);
  const [cliDrawer, setCliDrawer] = useState<HTMLDetailsElement>();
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
  const modeLabels = useMemo(() => Object.fromEntries(Object.entries(labels.modeLabels).map(([mode, label]) => [
    mode, Array.isArray(label) ? label.map((part, index) => index % 2 ? <bdi key={index} dir="ltr">{part}</bdi> : part) : label,
  ])) as Record<Mode, ReactNode>, [labels.modeLabels]);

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
  const quickStart = initialPanels?.[fillMode ? 'quickstart' : `quickstart-${mode}` as const];
  const downloadChecklist = () => void import('./scope-checklist').then(({ downloadScopeChecklist }) => downloadScopeChecklist(arabic));
  const severity = prepressAudit?.severity;
  const sampleBusy = desk?.busy.pdf && desk.busy.roster;
  const shortcuts = characterKeys ? (arabic ? '? ؟' : '?') : undefined;
  const syncHero = (hero: HTMLElement | null) => {
    if (!hero) return;
    const sample = hero.querySelector<HTMLButtonElement>('.sample-button')!;
    const prepress = hero.querySelector<HTMLButtonElement>('#check-before-export')!;
    sample.hidden = prepress.hidden = !fillMode;
    sample.disabled = Boolean(sampleBusy);
    prepress.setAttribute('aria-expanded', String(prepressOpen === true));
  };
  const syncFooter = (footer: HTMLElement | null) => {
    const button = footer?.querySelector('[data-testid="shortcuts-open"]');
    if (shortcuts) button?.setAttribute('aria-keyshortcuts', shortcuts);
    else button?.removeAttribute('aria-keyshortcuts');
  };
  const coldFillAction = useRef<(event: Event) => void>(() => {});
  coldFillAction.current = (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (event.type === 'toggle' && target instanceof HTMLDetailsElement) {
      const drawer = target.dataset.fillDrawer;
      if (drawer === 'cli') {
        setCliDrawer(target.open ? target : undefined);
        return;
      }
      if (fillReady.current || !drawer) return;
      event.stopImmediatePropagation();
      coldDrawers.current.add(target);
      if (!target.open) return;
      if (drawer === 'starter') setFillOpened(true);
      else setStarted(true);
      return;
    }
    if (fillReady.current) return;
    if (event.type === 'click') {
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
      } else if (event.type === 'change' && target.dataset.fillCommand) {
        event.stopImmediatePropagation();
        const file = target.files?.[0];
        target.value = '';
        const action = target.dataset.fillCommand as 'loadPdf' | 'loadRoster' | 'importPreset';
        if (file) withDesk(current => void current[action](file));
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

  const copyShell = (html: string | undefined, children: ReactNode) =>
    html === undefined ? { children } : { dangerouslySetInnerHTML: { __html: html } };

  return (
    <>
      {started && <Suspense><WorkbenchRuntime locale={arabic ? 'ar' : 'en'} publish={publishDesk} /></Suspense>}
      <a className="skip-link" href="#workbench">{labels.skip}</a>
      <header className="site-header" onClick={localeLink}
        {...copyShell(initialPanels?.header, fillView({ view: 'SiteHeaderCopy', language, base }))} />

      <main className="shell">
        <section className="hero" aria-labelledby="studio-title" ref={initialPanels && syncHero} onClick={(event) => {
          const button = (event.target as Element | null)?.closest('button');
          if (button?.id === 'check-before-export') { setStarted(true); setPrepressOpen(true); }
          else if (button?.classList.contains('sample-button')) withDesk(current => void current.loadSample());
        }} {...copyShell(initialPanels?.hero, fillView({ view: 'HeroCopy', language, fillMode, sampleBusy, prepressOpen, severity }))} />
        {prepressOpen !== undefined && <Suspense>
          <ActiveOverlays view="prepress" initialDemo={initialPrepressDemo || undefined} desk={desk} language={language}
            open={prepressOpen} severity={severity} syncStatic={Boolean(initialPanels)}
            publish={setPrepressAudit} onClose={() => setPrepressOpen(false)} />
        </Suspense>}

        <div id="workbench" tabIndex={-1}>
          {quickStart !== undefined ? staticQuickStart(quickStart)
            : fillView({ view: 'QuickStart', language, mode, open: openGoal },
              initialPanels && staticQuickStart(initialPanels.quickstart))}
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
          {cliDrawer && createPortal(<Suspense fallback={loadingStatus}>
            <LocalCliCommand desk={desk} arabic={arabic} />
          </Suspense>, cliDrawer)}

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
      }} {...copyShell(initialPanels?.footer, fillView({ view: 'SiteFooterCopy', language, shortcuts }))} />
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
