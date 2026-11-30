import translations from './workbench-labels.json';
import guidedCopy from '../core/ux/guided-copy.json';
import type { UtilityMode } from './UtilityModes';
import type { QUICK_START_GOALS } from '../core/ux/guided-flow';

const labelsByLanguage: Record<'en' | 'ar', typeof translations.en> = translations;
const goals = guidedCopy.quickGoals as typeof QUICK_START_GOALS;
export type SourceLabels = typeof translations.en;
export type QuickStartMode = (typeof goals)[number]['mode'];
export type WorkbenchLocale = 'en' | 'ar' | 'zh-CN';

type PrimaryMode = 'fill' | 'extract';
type ModeLabel = string | string[];

function workbenchModeLabels(labels: SourceLabels, arabic: boolean, translated?: { fill: string; extract: string }):
  Record<PrimaryMode | UtilityMode, ModeLabel> {
  const { shell } = labels;
  return {
    fill: arabic ? ['تعبئة ملفات ', 'PDF'] : (translated?.fill ?? 'Fill PDFs'),
    extract: arabic ? ['استخراج بيانات ', 'PDF', ' إلى ', 'CSV / .xlsx'] : (translated?.extract ?? 'Extract PDFs → CSV / .xlsx'),
    design: shell.design,
    create: shell.create,
    verify: shell.verify,
    packet: labels.packetMode,
    compare: shell.compare,
    'compare-batches': shell.compareBatches,
    statement: shell.statement,
  };
}

export type WorkbenchLanguage = {
  locale: WorkbenchLocale;
  arabic: boolean;
  labels: SourceLabels & { modeLabels: ReturnType<typeof workbenchModeLabels>; guided: SourceLabels['guided'] & {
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
      modeLabels: workbenchModeLabels(labels, arabic),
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
      modeLabels: workbenchModeLabels(zhLabels, false, zhUi),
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


export type WorkbenchLanguageSession = { action: number; path: string };

export async function chooseWorkbenchLanguage(
  session: WorkbenchLanguageSession, action: number, initial: WorkbenchLanguage,
  locale: WorkbenchLocale, path: string | undefined, push: boolean | undefined,
  publish: (copy: WorkbenchLanguage) => void,
) {
  const copy = locale === initial.locale ? initial : await loadWorkbenchLanguage(locale);
  if (action !== session.action) return;
  if (path) session.path = path;
  applyWorkbenchLanguage(copy, path, push);
  publish(copy);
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
