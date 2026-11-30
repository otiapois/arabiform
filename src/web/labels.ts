import translations from './workbench-labels.json';
import guidedCopy from '../core/ux/guided-copy.json';
import type { QUICK_START_GOALS } from '../core/ux/guided-flow';

const labelsByLanguage: Record<'en' | 'ar', typeof translations.en> = translations;
const goals = guidedCopy.quickGoals as typeof QUICK_START_GOALS;
export type SourceLabels = typeof translations.en;
export type QuickStartMode = (typeof goals)[number]['mode'];
export type WorkbenchLocale = 'en' | 'ar' | 'zh-CN';

export type WorkbenchLanguage = {
  locale: WorkbenchLocale;
  arabic: boolean;
  labels: SourceLabels & { guided: SourceLabels['guided'] & {
    idleAction: string;
    quickGoals: Array<{ mode: QuickStartMode; alternateMode?: 'verify'; title: string; description: string }>;
  } };
  zh?: typeof import('./i18n/zh-CN')['zhUi'];
};

export function translator(arabic: boolean): WorkbenchLanguage {
  const locale = arabic ? 'ar' : 'en';
  const labels = labelsByLanguage[locale];
  return {
    locale,
    arabic,
    labels: {
      ...labels,
      guided: {
        ...labels.guided,
        idleAction: guidedCopy.idleAction[locale],
        quickGoals: goals.map(({ mode, alternateMode, title, description }) =>
          ({ mode, alternateMode, title: title[locale], description: description[locale] })),
      },
    },
  };
}

export async function loadWorkbenchLanguage(locale: WorkbenchLocale): Promise<WorkbenchLanguage> {
  if (locale !== 'zh-CN') return translator(locale === 'ar');
  const { zhGoals, zhUi, zhIdle, zhLabels } = await import('./i18n/zh-CN');
  return {
    locale, arabic: false, zh: zhUi,
    labels: {
      ...zhLabels,
      guided: {
        ...zhLabels.guided,
        idleAction: zhIdle,
        quickGoals: goals.map(({ mode, alternateMode }) => {
          const [title, description] = zhGoals[mode];
          return { mode, alternateMode, title, description };
        }),
      },
    },
  };
}

export function fillLabel(label: string, values: Record<string, number>) {
  return label.replace(/\{(\w+)\}/g, (token, key: string) => String(values[key] ?? token));
}


export function applyWorkbenchLanguage({ locale, arabic }: WorkbenchLanguage, path?: string, push?: boolean) {
  if (path) {
    if (push && location.pathname !== path) history.pushState(null, '', path);
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = new URL(path, canonical.href).href;
  }
  document.documentElement.lang = locale;
  document.documentElement.dir = arabic ? 'rtl' : 'ltr';
}
