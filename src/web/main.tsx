import { createRoot } from 'react-dom/client';
import { App, type IdlePanels } from './App';
import type { translator } from './labels';
import type { MenaStarterLaunch } from './mena-routes';
import './styles.css';
import './pages/bidi-landing.css';
import './components/a2-ui.css';
import './pages/a5-mena.css';

const root = document.querySelector('#root')!;
const base = import.meta.env.BASE_URL;
const routePath = '/' + (location.pathname.startsWith(base) ? location.pathname.slice(base.length).replace(/\/$/, '') : '');

function mountWorkbench(language: ReturnType<typeof translator>, initialPrepressDemo: boolean, initialStarter?: MenaStarterLaunch) {
  const details = root.querySelector('[data-route-details]');
  const idlePanels = import.meta.env.DEV ? undefined : Object.fromEntries(Array.from(
    root.querySelectorAll<HTMLTemplateElement>('template[data-idle]'),
    ({ dataset, innerHTML }) => [dataset.idle!, innerHTML],
  )) as IdlePanels;
  createRoot(root).render(
    <App
      language={language}
      details={details ? { __html: details.innerHTML } : undefined}
      idlePanels={idlePanels}
      initialPrepressDemo={initialPrepressDemo}
      initialStarter={initialStarter}
    />,
  );
}

if (import.meta.env.DEV) {
  void (async () => {
    const [{ translator }, { companionPaths, menaPaths, menaStarterFromHash }, { bidiPreflightDemoHash, bidiPreflightPaths, workbenchPaths }] =
      await Promise.all([import('./labels'), import('./mena-routes'), import('./bidi-preflight-route')]);
    const devMena = (Object.keys(menaPaths) as Array<keyof typeof menaPaths>).find(key => menaPaths[key] === routePath);
    const devCompanion = (Object.values(companionPaths) as string[]).includes(routePath);
    const arabic = routePath === workbenchPaths.ar
      || routePath === bidiPreflightPaths.ar || Boolean(devMena || devCompanion);
    const locale = arabic ? 'ar' : 'en';
    document.documentElement.lang = locale;
    document.documentElement.dir = arabic ? 'rtl' : 'ltr';

    const href = (path: string) => base + path.slice(1) + (base !== '/' && path !== '/' ? '/' : '');

    if (devCompanion) {
      if (routePath === companionPaths.eosb) {
        void import('./pages/SaudiEosbLandingShell').then(({ SaudiEosbLandingShell }) => {
          createRoot(root).render(<SaudiEosbLandingShell href={href} engineUrl={base + 'src/core/calculators/saudi-eosb.ts'} />);
        });
      } else if (routePath === companionPaths.hijri) {
        void import('./pages/HijriDateLandingShell').then(({ HijriDateLandingShell }) => {
          createRoot(root).render(<HijriDateLandingShell href={href} engineUrl={base + 'src/core/calculators/hijri-converter.ts'} />);
        });
      } else if (routePath === companionPaths.nitaqat) {
        void import('./pages/NitaqatLandingShell').then(({ NitaqatLandingShell }) => {
          createRoot(root).render(<NitaqatLandingShell href={href} engineUrl={base + 'src/core/calculators/saudi-nitaqat.ts'} />);
        });
      } else {
        void import('./pages/ProcurementPayslipLandingShell').then(({ ProcurementPayslipLandingShell }) => {
          createRoot(root).render(<ProcurementPayslipLandingShell href={href} />);
        });
      }
    } else if (devMena === 'tafqeet') {
      void import('./pages/TafqeetLandingShell').then(({ TafqeetLandingShell }) => {
        createRoot(root).render(<TafqeetLandingShell href={href} engineUrl={base + 'src/core/tafqeet/engine.ts'} />);
      });
    } else if (devMena === 'hr') {
      void import('./pages/HrLandingShell').then(({ HrLandingShell }) => {
        createRoot(root).render(<HrLandingShell href={href} />);
      });
    } else if (devMena) {
      void import('./pages/MenaDocLandingShell').then(({ MenaDocLandingShell }) => {
        createRoot(root).render(<MenaDocLandingShell kind={devMena} href={href} />);
      });
    } else if (routePath === bidiPreflightPaths[locale]) {
      void import('./pages/BidiPreflightLandingShell').then(({ BidiPreflightLandingShell }) => {
        createRoot(root).render(<BidiPreflightLandingShell locale={locale} href={href} />);
      });
    } else {
      const workbench = routePath === workbenchPaths[locale];
      mountWorkbench(translator(arabic), workbench && location.hash === bidiPreflightDemoHash,
        workbench ? menaStarterFromHash(location.hash) : undefined);
    }
  })();
} else {
  const arabic = routePath === '/ar/pdf-mail-merge';
  const language: ReturnType<typeof translator> = {
    locale: arabic ? 'ar' : 'en', arabic,
    labels: JSON.parse(root.querySelector<HTMLScriptElement>('[data-workbench-labels]')!.text),
  };
  const hash = location.hash;
  const workbench = arabic || routePath === '/';
  if (workbench && hash.startsWith('#mena-starter=')) {
    void import('./mena-routes').then(({ menaStarterFromHash }) => mountWorkbench(language, false, menaStarterFromHash(hash)));
  } else {
    mountWorkbench(language, workbench && hash === '#bidi-preflight-demo');
  }
}
