import translations from './workbench-labels.json';
import guidedCopy from '../core/ux/guided-copy.json';
import type { QUICK_START_GOALS } from '../core/ux/guided-flow';

const labelsByLanguage: Record<'en' | 'ar', typeof translations.en> = translations;

export function translator(arabic: boolean) {
  const locale = arabic ? 'ar' : 'en';
  const labels = labelsByLanguage[locale];
  const goals = guidedCopy.quickGoals as typeof QUICK_START_GOALS;
  return {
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

export function fillLabel(label: string, values: Record<string, number>) {
  return label.replace(/\{(\w+)\}/g, (token, key: string) => String(values[key] ?? token));
}
