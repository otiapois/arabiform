import { useEffect, useState } from 'react';
import type { WorkbenchLocale } from './labels';
import { companionPaths, deliveryDateId, eosbEstimateId, nitaqatEstimateId, type CalculatorStarterId } from './mena-routes';
import { sourceProblem } from './source-problems';
import type { CalculatorPrefillNotice } from './workflow-loader';

const calculatorSources = {
  [deliveryDateId]: companionPaths.hijri,
  [eosbEstimateId]: companionPaths.eosb,
  [nitaqatEstimateId]: companionPaths.nitaqat,
} satisfies Record<CalculatorStarterId, string>;

export default function SourceError({ code, arabic, onDesign, calculatorSource }: {
  code: string; arabic: boolean; onDesign?: () => void; calculatorSource?: CalculatorStarterId;
}) {
  const base = import.meta.env.BASE_URL;
  const recovery = code === 'calculator-handoff-unavailable' && calculatorSource
    ? base.slice(0, -1) + calculatorSources[calculatorSource] + (base === '/' ? '' : '/')
    : undefined;
  return (
    <div className="alert" role="alert">
      <p>{sourceProblem(code, arabic) ?? (arabic ? 'تعذّرت قراءة هذا الملف.' : 'This file could not be read.')}</p>
      {recovery && <a className="button secondary" href={recovery}>{arabic ? 'ارجع إلى الحاسبة' : 'Return to the calculator'}</a>}
      {onDesign && <button type="button" className="button secondary flat-designer-cta" data-testid="open-flat-designer" onClick={onDesign}>
        {arabic ? 'افتح مصمّم حقول النماذج' : 'Open in Visual Field Designer'}
      </button>}
    </div>
  );
}

const editButtonSelector = 'button[aria-controls="edit-cells"]:enabled';
const editLabels = { en: 'Edit the prefilled row', ar: 'حرّر الصف المعبّأ', 'zh-CN': '编辑预填行' } as const;

export function CalculatorPrefillCue({ notice, language }: { notice: CalculatorPrefillNotice; language: WorkbenchLocale }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const queue = document.querySelector('.panel.queue');
    if (!queue) return;
    const update = () => setReady(Boolean(queue.querySelector(editButtonSelector)));
    const observer = new MutationObserver(update);
    observer.observe(queue, { childList: true, subtree: true });
    update();
    return () => observer.disconnect();
  }, []);

  return (
    <div className="source-note a13-prefill-cue">
      <p>{notice[language]}</p>
      <button type="button" className="button secondary" disabled={!ready} onClick={() => {
        const editor = document.querySelector<HTMLButtonElement>(editButtonSelector);
        if (!editor) return;
        if (editor.getAttribute('aria-expanded') === 'false') editor.click();
        editor.focus();
      }}>{editLabels[language]}</button>
    </div>
  );
}
