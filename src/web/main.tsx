import { createRoot } from 'react-dom/client';
import { App } from './App';
import { bidiPreflightDemoHash, bidiPreflightPaths, workbenchPaths } from './bidi-preflight-route';
import { menaPaths, menaStarterFromHash } from './mena-routes';
import { translator } from './labels';
import './styles.css';
import './pages/bidi-landing.css';
import './components/a2-ui.css';
import './pages/a5-mena.css';

const root = document.querySelector('#root')!;
const base = import.meta.env.BASE_URL;
const routePath = '/' + (location.pathname.startsWith(base) ? location.pathname.slice(base.length).replace(/\/$/, '') : '');
const devMena = import.meta.env.DEV
  && (Object.keys(menaPaths) as Array<keyof typeof menaPaths>).find(key => menaPaths[key] === routePath);
const arabic = routePath === workbenchPaths.ar || routePath === bidiPreflightPaths.ar || Boolean(devMena);
const locale = arabic ? 'ar' : 'en';
document.documentElement.lang = locale;
document.documentElement.dir = arabic ? 'rtl' : 'ltr';

const href = (path: string) => base + path.slice(1) + (base !== '/' && path !== '/' ? '/' : '');

if (import.meta.env.DEV && devMena === 'tafqeet') {
  void import('./pages/TafqeetLandingShell').then(({ TafqeetLandingShell }) => {
    createRoot(root).render(<TafqeetLandingShell href={href} engineUrl={base + 'src/core/tafqeet/engine.ts'} />);
  });
} else if (import.meta.env.DEV && devMena) {
  void import('./pages/MenaDocLandingShell').then(({ MenaDocLandingShell }) => {
    createRoot(root).render(<MenaDocLandingShell kind={devMena} href={href} />);
  });
} else if (import.meta.env.DEV && routePath === bidiPreflightPaths[locale]) {
  void import('./pages/BidiPreflightLandingShell').then(({ BidiPreflightLandingShell }) => {
    createRoot(root).render(<BidiPreflightLandingShell locale={locale} href={href} />);
  });
} else {
  const route = root.querySelector('[data-route-content]');
  const details = route?.querySelector('[data-route-details]');
  const language: ReturnType<typeof translator> = import.meta.env.DEV ? translator(arabic) : {
    arabic,
    labels: JSON.parse(root.querySelector<HTMLScriptElement>('[data-workbench-labels]')!.text),
  };
  const idlePanels = import.meta.env.DEV ? undefined : {
    queue: root.querySelector<HTMLTemplateElement>('[data-idle-queue]')!.innerHTML,
    exports: root.querySelector<HTMLTemplateElement>('[data-idle-exports]')!.innerHTML,
  };
  createRoot(root).render(
    <App
      language={language}
      heading={route?.querySelector('h1')?.textContent?.trim()}
      summary={route?.querySelector('[data-route-summary]')?.textContent?.trim()}
      details={details ? { __html: details.innerHTML } : undefined}
      idlePanels={idlePanels}
      initialPrepressDemo={routePath === workbenchPaths[locale] && location.hash === bidiPreflightDemoHash}
      initialStarter={routePath === workbenchPaths[locale] ? menaStarterFromHash(location.hash) : undefined}
    />,
  );
}
