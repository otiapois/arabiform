import { createRoot } from 'react-dom/client';
import { App } from './App';
import { bidiPreflightDemoHash, bidiPreflightPaths, workbenchPaths } from './bidi-preflight-route';
import { companionPaths, menaPaths, menaStarterFromHash } from './mena-routes';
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
const devCompanion = import.meta.env.DEV && (Object.values(companionPaths) as string[]).includes(routePath);
const arabic = routePath === workbenchPaths.ar
  || (import.meta.env.DEV && (routePath === bidiPreflightPaths.ar || Boolean(devMena || devCompanion)));
const locale = arabic ? 'ar' : 'en';
document.documentElement.lang = locale;
document.documentElement.dir = arabic ? 'rtl' : 'ltr';

const href = (path: string) => base + path.slice(1) + (base !== '/' && path !== '/' ? '/' : '');

if (import.meta.env.DEV && devCompanion) {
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
} else if (import.meta.env.DEV && devMena === 'tafqeet') {
  void import('./pages/TafqeetLandingShell').then(({ TafqeetLandingShell }) => {
    createRoot(root).render(<TafqeetLandingShell href={href} engineUrl={base + 'src/core/tafqeet/engine.ts'} />);
  });
} else if (import.meta.env.DEV && devMena === 'hr') {
  void import('./pages/HrLandingShell').then(({ HrLandingShell }) => {
    createRoot(root).render(<HrLandingShell href={href} />);
  });
} else if (import.meta.env.DEV && devMena && devMena !== 'hr') {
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
    locale,
    arabic,
    labels: JSON.parse(root.querySelector<HTMLScriptElement>('[data-workbench-labels]')!.text),
  };
  const idle = (name: string) => root.querySelector<HTMLTemplateElement>('[data-idle-' + name + ']')!.innerHTML;
  const idlePanels = import.meta.env.DEV ? undefined : {
    queue: idle('queue'), exports: idle('exports'), preview: idle('preview'), glossary: idle('glossary'),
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
