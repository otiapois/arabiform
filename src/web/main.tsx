import { createRoot } from 'react-dom/client';
import { App } from './App';
import * as actions from './startup-actions';
import type { translator } from './labels';
import type { MenaStarterLaunch } from './mena-routes';

const root = document.querySelector<HTMLDivElement>('#root')!;
const base = import.meta.env.BASE_URL;
const routePath = '/' + (location.pathname.startsWith(base) ? location.pathname.slice(base.length).replace(/\/$/, '') : '');

function mountWorkbench(language: ReturnType<typeof translator>, initialPrepressDemo: boolean, initialStarter?: MenaStarterLaunch) {
  createRoot(root).render(
    <App
      language={language}
      actions={actions}
      initialPath={location.pathname}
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
    const devCertificate = routePath === '/ar/arabic-appreciation-certificate-pdf';
    const arabic = routePath === workbenchPaths.ar
      || routePath === bidiPreflightPaths.ar || Boolean(devMena || devCompanion || devCertificate);
    const locale = arabic ? 'ar' : 'en';
    document.documentElement.lang = locale;
    document.documentElement.dir = arabic ? 'rtl' : 'ltr';

    const href = (path: string) => base + path.slice(1) + (base !== '/' && path !== '/' ? '/' : '');

    if (devCertificate) {
      void import('./pages/AppreciationCertificateLandingShell').then(({ AppreciationCertificateLandingShell }) => {
        createRoot(root).render(<AppreciationCertificateLandingShell href={href} />);
      });
    } else if (devCompanion) {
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
    } else if (routePath === '/' && new URLSearchParams(location.search).get('mode') !== 'advanced'
      && location.hash !== bidiPreflightDemoHash && !menaStarterFromHash(location.hash)) {
      const params = new URLSearchParams(location.search);
      const rawLang = (params.get('lang') ?? localStorage.getItem('arabiform.locale') ?? '').toLowerCase();
      const simpleLocale = rawLang === 'ar' || rawLang.startsWith('ar-') ? 'ar'
        : rawLang === 'zh' || rawLang.startsWith('zh-') ? 'zh-CN' : 'en';
      const initialTab = params.get('tab') === 'batch' || location.hash === '#tab=batch' ? 'batch' : 'single';
      document.documentElement.lang = simpleLocale;
      document.documentElement.dir = simpleLocale === 'ar' ? 'rtl' : 'ltr';
      void import('./SimpleHomeApp').then(({ mountSimpleHome }) => {
        mountSimpleHome(root, { initialLocale: simpleLocale, initialTab, base, drainQueued: () => [], onMounted() {} });
      });
    } else {
      const workbench = routePath === workbenchPaths[locale];
      const params = new URLSearchParams(location.search);
      const rawLang = (params.get('lang') ?? '').toLowerCase();
      const targetLocale = rawLang === 'zh' || rawLang.startsWith('zh-') ? 'zh-CN'
        : rawLang === 'ar' || rawLang.startsWith('ar-') ? 'ar' : locale;
      if (targetLocale !== locale) {
        void import('./labels').then(async ({ applyWorkbenchLanguage, loadWorkbenchLanguage }) => {
          const langCopy = await loadWorkbenchLanguage(targetLocale);
          applyWorkbenchLanguage(langCopy);
          mountWorkbench(langCopy, workbench && location.hash === bidiPreflightDemoHash,
            workbench ? menaStarterFromHash(location.hash) : undefined);
        });
      } else {
        mountWorkbench(translator(arabic), workbench && location.hash === bidiPreflightDemoHash,
          workbench ? menaStarterFromHash(location.hash) : undefined);
      }
    }
  })();
}
