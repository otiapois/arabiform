import * as actions from './startup-actions';
import type { WorkbenchIntent } from './startup-actions';
import type { SimpleQueuedAction } from './SimpleHomeApp';
import './styles.css';
import './pages/bidi-landing.css';
import './components/a2-ui.css';
import './pages/a5-mena.css';
import './p2-simple.css';

export type WorkbenchEntryMode = 'default' | 'advanced';
export type StartupLocale = 'en' | 'ar' | 'zh-CN';

function normalizeLocale(raw: string | null | undefined): StartupLocale | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (v === 'ar' || v.startsWith('ar-')) return 'ar';
  if (v === 'zh' || v === 'zh-cn' || v.startsWith('zh-')) return 'zh-CN';
  if (v === 'en' || v.startsWith('en-')) return 'en';
  return null;
}

function resolveSimpleLocale(params: URLSearchParams): StartupLocale {
  const fromQuery = normalizeLocale(params.get('lang'));
  if (fromQuery) return fromQuery;
  try {
    const saved = normalizeLocale(localStorage.getItem('arabiform.locale'))
      ?? normalizeLocale(localStorage.getItem('smart-tools-language'));
    if (saved) return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'en';
}

function entryMode(params: URLSearchParams): WorkbenchEntryMode {
  return params.get('mode') === 'advanced' ? 'advanced' : 'default';
}

if (import.meta.env.DEV) {
  void import('./main');
} else {
  const root = document.querySelector<HTMLDivElement>('#root')!;
  const path = location.pathname;
  const base = import.meta.env.BASE_URL;
  const params = new URLSearchParams(location.search);
  const mode = entryMode(params);
  const labelsEl = document.querySelector<HTMLScriptElement>('[data-workbench-labels]')!;
  const isSimpleHome = Boolean(root.querySelector('[data-simple-home="true"]'));

  if (isSimpleHome) {
    const hash = location.hash;
    const forceAdvanced = mode === 'advanced' || hash === '#bidi-preflight-demo' || hash.startsWith('#mena-starter=');
    const initialLocale = resolveSimpleLocale(params);

    if (forceAdvanced) {
      const runtime = labelsEl.dataset.workbenchRuntime!;
      const load = import(/* @vite-ignore */ runtime) as Promise<typeof import('./WorkbenchApp')>;
      void load.then(({ hydrateWorkbench }) => hydrateWorkbench(root, {
        arabic: initialLocale === 'ar',
        locale: initialLocale,
        path,
        hash,
        actions,
        mode: 'advanced',
        ready() {},
      }));
    } else {
      const initialTab = params.get('tab') === 'batch' || hash === '#tab=batch' ? 'batch' : 'single';
      const queued: SimpleQueuedAction[] = [];
      let loading = false;

      function activateSimple() {
        if (loading) return;
        loading = true;
        const simpleRuntime = labelsEl.dataset.simpleRuntime!;
        const load = import(/* @vite-ignore */ simpleRuntime) as Promise<typeof import('./SimpleHomeApp')>;
        void load.then(({ mountSimpleHome }) => mountSimpleHome(root, {
          initialLocale,
          initialTab,
          base,
          drainQueued: () => queued.splice(0),
          onMounted() {
            root.removeEventListener('click', captureSimpleClick, true);
            root.removeEventListener('input', captureSimpleValue, true);
            root.removeEventListener('change', captureSimpleValue, true);
          },
        }));
      }

      function captureSimpleClick(event: Event) {
        const target = event.target;
        if (!(target instanceof Element)) return;
        if (target.closest('a[href], .site-faq, label[for="pdf-upload"], label[for="roster-upload"], input[type="file"]')) return;
        const btn = target.closest<HTMLElement>('button');
        if (!btn) return;
        const testId = btn.getAttribute('data-testid');
        const selector = testId ? `[data-testid="${testId}"]` : btn.id ? `#${btn.id}` : '';
        if (!selector) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        queued.push({ kind: 'click', selector });
        activateSimple();
      }

      function captureSimpleValue(event: Event) {
        const target = event.target;
        if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
        if (!target.id) return;
        if (target instanceof HTMLInputElement && target.type === 'file') {
          if (target.files && target.files.length > 0) {
            queued.push({ kind: 'files', id: target.id, files: target.files });
            activateSimple();
          }
          return;
        }
        queued.push({
          kind: 'value',
          id: target.id,
          value: target.value,
          checked: target instanceof HTMLInputElement ? target.checked : undefined,
          eventType: event.type === 'change' ? 'change' : 'input',
        });
        activateSimple();
      }

      root.addEventListener('click', captureSimpleClick, true);
      root.addEventListener('input', captureSimpleValue, true);
      root.addEventListener('change', captureSimpleValue, true);

      if (initialLocale !== 'en' || initialTab !== 'single') activateSimple();
    }
  } else {
    const arabic = document.documentElement.lang === 'ar';
    const isWorkbench = path === base || path.replace(/\/$/, '') === base + 'ar/pdf-mail-merge';
    const hash = isWorkbench ? location.hash : '';
    const queued: WorkbenchIntent[] = [];
    let loading = false;

    function activate() {
      if (loading) return;
      loading = true;
      const runtime = labelsEl.dataset.workbenchRuntime!;
      // The prerendered manifest URL lets the native import leave Vite's preload helper out of startup.
      const load = import(/* @vite-ignore */ runtime) as Promise<typeof import('./WorkbenchApp')>;
      void load.then(({ hydrateWorkbench }) => hydrateWorkbench(root, {
        arabic,
        locale: arabic ? 'ar' : 'en',
        path,
        hash,
        actions,
        mode,
        ready(receive) {
          for (const event of actions.fillEventTypes) root.removeEventListener(event, capture, true);
          document.removeEventListener('keydown', captureShortcut, true);
          for (const intent of queued.splice(0)) receive(intent);
        },
      }));
    }

    function capture(event: Event) {
      const target = event.target;
      const intent = target instanceof Element && target.closest('.workbench')
        ? actions.captureFillIntent(event) : actions.captureShellClick(event);
      if (!intent) return;
      event.stopImmediatePropagation();
      queued.push(intent);
      activate();
    }

    function captureShortcut(event: KeyboardEvent) {
      const trigger = document.activeElement;
      if (actions.characterShortcut(event, arabic) !== 'help' || !(trigger instanceof HTMLElement)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      queued.push({ type: 'shortcuts', trigger });
      activate();
    }

    for (const event of actions.fillEventTypes) root.addEventListener(event, capture, true);
    document.addEventListener('keydown', captureShortcut, true);
    if (hash === '#bidi-preflight-demo' || hash.startsWith('#mena-starter=')) activate();
  }
}
