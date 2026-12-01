import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type MouseEvent, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { MoreToolsMenuSlot } from './components/MoreToolsMenuSlot';
import type { translator, WorkbenchLanguageSession, WorkbenchLocale } from './labels';
import type { PrepressAudit } from '../core/prepress/inspector';
import type { CommercialOfferId } from './commercial-config';
import type { MenaStarterLaunch } from './mena-routes';
import type { FlatSource, MigratedTemplate } from './fill-template-source';
import type { useWorkbench } from './useWorkbench';
import type { IdleFillCopy } from './FillWorkbenchPane';
import type { DesignSession } from './UtilityModes';
import type { FillDrawer, StartupActions, WorkbenchIntent, WorkbenchMode as Mode } from './startup-actions';
import { sampleWorkflows } from './workbench-defaults';

const WorkbenchRuntime = lazy(() => import('./WorkbenchRuntime'));
const DeferredFillView = lazy(() => import('./DeferredFillView'));
const ActiveOverlays = lazy(() => import('./ActiveOverlays'));
const LocalCliCommand = lazy(() => import('./LocalCliCommand'));
const PdfExtractor = lazy(() => import('./PdfExtractor'));
const UtilityModes = lazy(() => import('./UtilityModes'));
const AdvancedRouteDetails = lazy(() => import('./AdvancedRouteDetails'));

function closest<T extends Element>(event: MouseEvent, selector: string) {
  return (event.target as Element | null)?.closest<T>(selector);
}

type Desk = ReturnType<typeof useWorkbench>;
export type IdlePanels = IdleFillCopy & {
  fill: string; checklist: string; header: string; hero: string; footer: string; quickstart: string;
} & Partial<Record<`quickstart-${Mode}`, string>>;

type AppProps = {
  language: ReturnType<typeof translator>;
  actions: StartupActions;
  base?: string;
  initialPath: string;
  details?: { __html: string };
  advancedRouteDetails?: boolean;
  initialPrepressDemo?: boolean;
  initialStarter?: MenaStarterLaunch;
  idlePanels?: IdlePanels;
  onReady?: (receive: (intent: WorkbenchIntent) => void) => void;
};

export function App({
  language: initialLanguage, actions, base = import.meta.env.BASE_URL, initialPath, details,
  advancedRouteDetails = false, initialPrepressDemo = false, initialStarter, idlePanels, onReady,
}: AppProps) {
  const [language, setLanguage] = useState(initialLanguage);
  const { arabic, labels } = language;
  const initialCopy = language.locale === initialLanguage.locale;
  const initialPanels = initialCopy ? idlePanels : undefined;

  const arabicWorkbench = base + 'ar/pdf-mail-merge' + (base !== '/' ? '/' : '');
  const localeSession = useRef<WorkbenchLanguageSession>({ action: 0, path: initialPath });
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
  }, [arabicWorkbench, chooseLanguage]);
  const [desk, setDesk] = useState<Desk>();
  // URL launches must start after hydration of the idle server markup.
  const prepressAtMount = !onReady && initialPrepressDemo;
  const [started, setStarted] = useState(prepressAtMount || (!onReady && Boolean(initialStarter)));
  const [fillHost, setFillHost] = useState<HTMLDivElement | null>(null);
  const [fillOpened, setFillOpened] = useState(false);
  const [cliDrawer, setCliDrawer] = useState<HTMLDetailsElement>();
  const coldDrawers = useRef(new Map<FillDrawer, HTMLDetailsElement>());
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
  const [moreToolsOpen, setMoreToolsOpen] = useState(true);
  const fillMode = mode === 'fill';
  const activeMode = useRef(mode);
  const [extractOpened, setExtractOpened] = useState(false);
  const [opened, setOpened] = useState<Partial<Record<Mode, true>>>();
  const [design, setDesign] = useState<DesignSession>();
  const [shortcutTrigger, setShortcutTrigger] = useState<HTMLElement>();
  const [pricingModal, setPricingModal] = useState<{ offer: CommercialOfferId; trigger: HTMLElement }>();
  const [characterKeys, setCharacterKeys] = useState(true);
  const [prepressOpen, setPrepressOpen] = useState<boolean | undefined>(prepressAtMount || undefined);
  const [prepressAudit, setPrepressAudit] = useState<PrepressAudit>();
  const modeLabels = Object.fromEntries(Object.entries(labels.modeLabels).map(([mode, label]) => [
    mode, Array.isArray(label) ? label.map((part, index) => index % 2 ? <bdi key={index} dir="ltr">{part}</bdi> : part) : label,
  ])) as Record<Mode, ReactNode>;

  function localeLink(event: MouseEvent<HTMLElement>) {
    const link = closest<HTMLElement>(event, '[data-workbench-locale]');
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
      const control = focused.closest('.goal-description') ? '.goal-description button' : '[data-testid="goal-extract"]';
      document.querySelector<HTMLButtonElement>('.quick-start ' + control)?.focus();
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
      const shortcut = actions.characterShortcut(event, arabic);
      if (shortcut === 'help') {
        const trigger = document.activeElement;
        if (!(trigger instanceof HTMLElement)) return;
        event.preventDefault();
        setShortcutTrigger((current) => current ?? trigger);
      } else if (shortcut === 'search') {
        if (!fillMode) return;
        const search = document.getElementById('queue-search');
        if (!search) return;
        event.preventDefault();
        search.focus();
      }
    }
    document.addEventListener('keydown', handleCharacterShortcut);
    return () => document.removeEventListener('keydown', handleCharacterShortcut);
  }, [actions, arabic, characterKeys, fillMode]);

  const loadingStatus = <p className="quiet" role="status">{labels.loading}</p>;
  const fillView = (props: ComponentProps<typeof DeferredFillView>, fallback?: ReactNode) =>
    <Suspense fallback={fallback}><DeferredFillView {...props} /></Suspense>;
  const quickStart = initialPanels?.[fillMode ? 'quickstart' : `quickstart-${mode}` as const];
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
  const receive = useRef<(intent: WorkbenchIntent) => void>(() => {});
  receive.current = (intent) => {
    switch (intent.type) {
      case 'drawer':
        if (intent.drawer === 'cli') setCliDrawer(intent.open ? intent.element : undefined);
        else {
          coldDrawers.current.set(intent.drawer, intent.element);
          if (intent.open) {
            if (intent.drawer === 'starter') setFillOpened(true);
            else setStarted(true);
          }
        }
        break;
      case 'sample': {
        const workflow = sampleWorkflows.find(id => id === intent.workflow);
        if (workflow) withDesk(current => void current.loadSample(workflow));
        break;
      }
      case 'starter-csv': void import('./download-quick-starter').then(({ downloadQuickStarter }) => downloadQuickStarter()); break;
      case 'file': withDesk(current => void current[intent.command](intent.file)); break;
      case 'pattern': withDesk(current => current.changePattern(intent.value)); break;
      case 'mode': openMode(intent.mode); break;
      case 'goal': openGoal(intent.mode, intent.trigger); break;
      case 'more-tools': setMoreToolsOpen(value => !value); break;
      case 'prepress': setStarted(true); setPrepressOpen(true); break;
      case 'default-sample': withDesk(current => void current.loadSample()); break;
      case 'locale-zh': void chooseLanguage('zh-CN'); break;
      case 'checklist': void import('./scope-checklist').then(({ downloadScopeChecklist }) => downloadScopeChecklist(arabic)); break;
      case 'pricing': setPricingModal(intent); break;
      case 'shortcuts': setShortcutTrigger(current => current ?? intent.trigger); break;
    }
  };
  useLayoutEffect(() => {
    if (!fillHost) return;
    const activate = (event: Event) => {
      const intent = actions.captureFillIntent(event, fillReady.current);
      if (intent) receive.current(intent);
    };
    for (const event of actions.fillEventTypes) fillHost.addEventListener(event, activate, true);
    if (onReady) queueMicrotask(() => {
      if (initialPrepressDemo || initialStarter) setStarted(true);
      if (initialPrepressDemo) setPrepressOpen(true);
      onReady(intent => receive.current(intent));
    });
    return () => { for (const event of actions.fillEventTypes) fillHost.removeEventListener(event, activate, true); };
  }, [actions, fillHost, initialPrepressDemo, initialStarter, onReady]);

  function handleShellClick(event: MouseEvent<HTMLElement>) {
    const intent = actions.captureShellClick(event.nativeEvent);
    if (intent) receive.current(intent);
  }

  const staticQuickStart = (html: string) => <section className="quick-start" aria-labelledby="quick-start-heading"
    onClick={handleShellClick} dangerouslySetInnerHTML={{ __html: html }} />;

  const copyShell = (html: string | undefined, children: ReactNode) =>
    html === undefined ? { children } : { dangerouslySetInnerHTML: { __html: html } };

  return (
    <>
      {started && <Suspense><WorkbenchRuntime locale={arabic ? 'ar' : 'en'} publish={publishDesk} /></Suspense>}
      <a className="skip-link" href="#workbench">{labels.skip}</a>
      <header className="site-header" onClick={localeLink}
        {...copyShell(initialPanels?.header, fillView({ view: 'SiteHeaderCopy', language, base }))} />

      <main className="shell">
        <section className="hero" aria-labelledby="studio-title" ref={initialPanels && syncHero} onClick={handleShellClick}
          {...copyShell(initialPanels?.hero, fillView({ view: 'HeroCopy', language, fillMode, sampleBusy, prepressOpen, severity }))} />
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
          {fillHost && (started || fillOpened || !idlePanels) && fillView({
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
            <MoreToolsMenuSlot tools={actions.workbenchModes} primaryCount={3} activeTool={mode} labels={modeLabels} onSelect={openMode}
              copy={labels.shell} open={moreToolsOpen} onToggle={() => receive.current({ type: 'more-tools' })} />
          </div>

          <div id="active-mode" tabIndex={-1}>
            {extractOpened && <div hidden={mode !== 'extract'}>
              <Suspense fallback={loadingStatus}><PdfExtractor arabic={arabic} /></Suspense>
            </div>}
            {opened && <Suspense fallback={opened[mode] && loadingStatus}>
              <UtilityModes mode={mode} opened={opened} design={design} language={language} onUseInFill={useTemplateInFill} />
            </Suspense>}
          </div>
        </div>

        {details && initialCopy && <div className="route-details" lang={initialLanguage.locale} dir={initialLanguage.arabic ? 'rtl' : 'ltr'}
          onClick={handleShellClick} dangerouslySetInnerHTML={details} />}
        {!details && advancedRouteDetails && language.locale !== 'zh-CN' && (
          <div className="route-details" lang={language.locale} dir={language.arabic ? 'rtl' : 'ltr'} onClick={handleShellClick}>
            <Suspense fallback={null}>
              <AdvancedRouteDetails locale={language.locale} base={base} />
            </Suspense>
          </div>
        )}
        <section className="checklist" aria-labelledby="checklist-heading" onClick={handleShellClick}
          {...copyShell(initialPanels?.checklist, fillView({ view: 'ScopeChecklist', language }))} />
      </main>
      <footer className="site-footer" ref={initialPanels && syncFooter} onClick={handleShellClick}
        {...copyShell(initialPanels?.footer, fillView({ view: 'SiteFooterCopy', language, shortcuts }))} />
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
