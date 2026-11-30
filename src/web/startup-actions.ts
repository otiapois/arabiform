import type { CommercialOfferId } from './commercial-config';
import { sampleWorkflows, type SampleWorkflow } from './workbench-defaults';

export const workbenchModes = ['fill', 'extract', 'design', 'create', 'verify', 'packet', 'compare', 'compare-batches', 'statement'] as const;
export type WorkbenchMode = typeof workbenchModes[number];
const fillDrawers = ['starter', 'archive', 'rules', 'lookup', 'validation', 'settings', 'seal', 'cli'] as const;
export type FillDrawer = Exclude<typeof fillDrawers[number], 'cli'>;

export type FillIntent =
  | { type: 'drawer'; drawer: typeof fillDrawers[number]; element: HTMLDetailsElement; open: boolean }
  | { type: 'sample'; workflow: SampleWorkflow }
  | { type: 'starter-csv' }
  | { type: 'pattern'; value: string }
  | { type: 'file'; command: 'loadPdf' | 'loadRoster' | 'importPreset'; file: File };

export type WorkbenchIntent = FillIntent
  | { type: 'mode'; mode: WorkbenchMode }
  | { type: 'goal'; mode: WorkbenchMode; trigger: HTMLButtonElement }
  | { type: 'more-tools' | 'prepress' | 'default-sample' | 'locale-zh' | 'checklist' }
  | { type: 'shortcuts'; trigger: HTMLElement }
  | { type: 'pricing'; offer: CommercialOfferId; trigger: HTMLButtonElement };

function includes<const Value extends string>(values: readonly Value[], value?: string): value is Value {
  return value !== undefined && (values as readonly string[]).includes(value);
}

export const fillEventTypes = ['toggle', 'click', 'dragover', 'drop', 'input', 'change'] as const;

export function captureFillIntent(event: Event, ready = false): FillIntent | undefined {
  const { target } = event;
  if (!(target instanceof Element)) return;
  if (event.type === 'toggle' && target instanceof HTMLDetailsElement) {
    const drawer = target.dataset.fillDrawer;
    if (!includes(fillDrawers, drawer) || (ready && drawer !== 'cli')) return;
    event.stopImmediatePropagation();
    return { type: 'drawer', drawer, element: target, open: target.open };
  }
  if (ready) return;
  if (event instanceof MouseEvent && event.type === 'click' && !event.button) {
    const button = target.closest<HTMLButtonElement>('button[data-sample-workflow], button[data-testid="quick-starter-csv"]');
    if (!button || button.disabled) return;
    const { sampleWorkflow } = button.dataset;
    if (includes(sampleWorkflows, sampleWorkflow)) {
      event.stopImmediatePropagation();
      return { type: 'sample', workflow: sampleWorkflow };
    }
    if (button.dataset.testid === 'quick-starter-csv') {
      event.stopImmediatePropagation();
      return { type: 'starter-csv' };
    }
  }
  if (event instanceof DragEvent && target.closest('[data-fill-pdf] .file-box')) {
    event.stopImmediatePropagation();
    event.preventDefault();
    const file = event.type === 'drop' ? event.dataTransfer?.files[0] : undefined;
    return file && { type: 'file', command: 'loadPdf', file };
  }
  if (!(target instanceof HTMLInputElement)) return;
  if (event.type === 'input' && target.classList.contains('pattern-input')) {
    event.stopImmediatePropagation();
    return { type: 'pattern', value: target.value };
  }
  const command = target.dataset.fillCommand;
  if (event.type === 'change' && (command === 'loadPdf' || command === 'loadRoster' || command === 'importPreset')) {
    event.stopImmediatePropagation();
    const file = target.files?.[0];
    target.value = '';
    return file && { type: 'file', command, file };
  }
}

export function captureShellClick(event: Event): WorkbenchIntent | undefined {
  if (!(event instanceof MouseEvent) || event.type !== 'click' || event.button || event.defaultPrevented
    || !(event.target instanceof Element)) return;
  const trigger = event.target.closest('button');
  if (!trigger || trigger.disabled) return;
  const { quickGoal, pricingAction, testid } = trigger.dataset;
  const mode = trigger.id.startsWith('mode-') ? trigger.id.slice('mode-'.length) : undefined;
  if (includes(workbenchModes, quickGoal)) return { type: 'goal', mode: quickGoal, trigger };
  if (includes(workbenchModes, mode)) return { type: 'mode', mode };
  if (testid === 'more-tools-toggle') return { type: 'more-tools' };
  if (trigger.id === 'check-before-export') return { type: 'prepress' };
  if (trigger.classList.contains('sample-button')) return { type: 'default-sample' };
  if (trigger.dataset.workbenchLocale === 'zh-CN') return { type: 'locale-zh' };
  if (trigger.hasAttribute('data-scope-checklist')) return { type: 'checklist' };
  if (testid === 'shortcuts-open') return { type: 'shortcuts', trigger };
  if (includes(['one-time-batch-pack', 'free', 'pro', 'custom-template'], pricingAction)) {
    return { type: 'pricing', offer: pricingAction, trigger };
  }
}

export function characterShortcut(event: KeyboardEvent, arabic: boolean) {
  const helpKey = event.key === '?' || (arabic && event.key === '؟');
  if ((!helpKey && event.key !== '/') || event.defaultPrevented || event.isComposing || event.repeat
    || event.altKey || event.ctrlKey || event.metaKey || document.designMode === 'on'
    || document.querySelector(':modal')) return;
  const { target } = event;
  if (target instanceof HTMLElement && target.isContentEditable) return;
  if (target instanceof Element && target.closest('input, textarea, select, [role="textbox"], [role="combobox"]')) return;
  return helpKey ? 'help' : 'search';
}
