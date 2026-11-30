import { captureFillIntent, captureShellClick, characterShortcut, fillEventTypes, type WorkbenchIntent } from './startup-actions';
import './styles.css';
import './pages/bidi-landing.css';
import './components/a2-ui.css';
import './pages/a5-mena.css';

export type WorkbenchEntryMode = 'default' | 'advanced';

function entryMode(query: string): WorkbenchEntryMode {
  return new URLSearchParams(query).get('mode') === 'advanced' ? 'advanced' : 'default';
}

if (import.meta.env.DEV) {
  void import('./main');
} else {
  const root = document.querySelector<HTMLDivElement>('#root')!;
  const arabic = document.documentElement.lang === 'ar';
  const path = location.pathname;
  const base = import.meta.env.BASE_URL;
  const isWorkbench = path === base || path.replace(/\/$/, '') === base + 'ar/pdf-mail-merge';
  const hash = isWorkbench ? location.hash : '';
  const queued: WorkbenchIntent[] = [];
  let loading = false;

  function activate() {
    if (loading) return;
    loading = true;
    void import('./WorkbenchApp').then(({ hydrateWorkbench }) => hydrateWorkbench(root, {
      arabic, path, hash, mode: entryMode(location.search),
      ready(receive) {
        for (const event of fillEventTypes) root.removeEventListener(event, capture, true);
        document.removeEventListener('keydown', captureShortcut, true);
        for (const intent of queued.splice(0)) receive(intent);
      },
    }));
  }

  function capture(event: Event) {
    const target = event.target;
    const intent = target instanceof Element && target.closest('.workbench')
      ? captureFillIntent(event) : captureShellClick(event);
    if (!intent) return;
    event.stopImmediatePropagation();
    queued.push(intent);
    activate();
  }

  function captureShortcut(event: KeyboardEvent) {
    const trigger = document.activeElement;
    if (characterShortcut(event, arabic) !== 'help' || !(trigger instanceof HTMLElement)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    queued.push({ type: 'shortcuts', trigger });
    activate();
  }

  for (const event of fillEventTypes) root.addEventListener(event, capture, true);
  document.addEventListener('keydown', captureShortcut, true);
  if (hash === '#bidi-preflight-demo' || hash.startsWith('#mena-starter=')) activate();
}
