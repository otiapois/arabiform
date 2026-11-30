import { hydrateRoot } from 'react-dom/client';
import { App, type IdlePanels } from './App';
import type { WorkbenchLanguage } from './labels';
import { menaStarterFromHash } from './mena-routes';
import type { StartupActions, WorkbenchIntent } from './startup-actions';
import type { WorkbenchEntryMode } from './startup';

type Entry = {
  arabic: boolean;
  path: string;
  hash: string;
  mode: WorkbenchEntryMode;
  actions: StartupActions;
  ready: (receive: (intent: WorkbenchIntent) => void) => void;
};

export function hydrateWorkbench(root: HTMLDivElement, { arabic, path, hash, mode, actions, ready }: Entry) {
  const language: WorkbenchLanguage = {
    locale: arabic ? 'ar' : 'en', arabic,
    labels: JSON.parse(document.querySelector<HTMLScriptElement>('[data-workbench-labels]')!.text),
  };
  const read = (selector: string) => root.querySelector(selector)!.innerHTML;
  const idlePanels = Object.fromEntries(Array.from(
    document.querySelectorAll<HTMLTemplateElement>('template[data-idle]'),
    ({ dataset, innerHTML }) => [dataset.idle!, innerHTML],
  )) as IdlePanels;
  // Use the existing nodes as the source of the opaque HTML. A disclosure may
  // already be open, and a file picker must stay attached to the browser dialog.
  Object.assign(idlePanels, {
    fill: read('.workbench'), header: read('.site-header'), hero: read('.hero'),
    footer: read('.site-footer'), checklist: read('.checklist'), quickstart: read('.quick-start'),
  });
  const details = { __html: read('.route-details') };
  switch (mode) {
    case 'default':
    case 'advanced':
      hydrateRoot(root, <App language={language} actions={actions} details={details} idlePanels={idlePanels} initialPath={path}
        initialPrepressDemo={hash === '#bidi-preflight-demo'} initialStarter={menaStarterFromHash(hash)} onReady={ready} />);
  }
}
