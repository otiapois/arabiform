import { createRoot, hydrateRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { SimpleHomeShell, type SimpleHomeReadyApi } from './p2/SimpleHomeShell';
import type { SimpleLocale } from './p2/simple-i18n';
import { readTemplateQuery } from './p2/template-query';

export type SimpleQueuedAction =
  | { kind: 'click'; selector: string }
  | { kind: 'value'; id: string; value: string; checked?: boolean; eventType: 'input' | 'change' }
  | { kind: 'files'; id: string; files: FileList };

export interface SimpleEntryOptions {
  readonly initialLocale: SimpleLocale;
  readonly initialTab: 'single' | 'batch';
  readonly base: string;
  readonly drainQueued: () => readonly SimpleQueuedAction[];
  readonly onMounted: () => void;
}

function replayAction(action: SimpleQueuedAction) {
  if (action.kind === 'click') {
    const target = document.querySelector<HTMLElement>(action.selector);
    target?.click();
    return;
  }
  const el = document.getElementById(action.id);
  if (!el) return;
  if (action.kind === 'files' && el instanceof HTMLInputElement) {
    try {
      const dt = new DataTransfer();
      for (const file of Array.from(action.files)) dt.items.add(file);
      el.files = dt.files;
    } catch {
      // Fallback if DataTransfer cannot be constructed
    }
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  if (action.kind === 'value') {
    if (el instanceof HTMLInputElement) {
      if (el.type === 'checkbox' || el.type === 'radio') {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked')?.set;
        setter?.call(el, Boolean(action.checked));
      } else {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
        setter?.call(el, action.value);
      }
      el.dispatchEvent(new Event(action.eventType, { bubbles: true }));
    } else if (el instanceof HTMLSelectElement) {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      setter?.call(el, action.value);
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
}

export function mountSimpleHome(root: HTMLDivElement, options: SimpleEntryOptions) {
  const { initialLocale, initialTab, base, drainQueued, onMounted } = options;
  const initialTemplate = readTemplateQuery(location.search);
  let flushed = false;
  const handleReady = (api: SimpleHomeReadyApi) => {
    if (flushed) return;
    flushed = true;
    const actions = drainQueued();
    onMounted();
    if (actions.length > 0) {
      queueMicrotask(() => {
        for (const action of actions) {
          if (action.kind === 'value' && action.id.startsWith('p2-field-')) {
            flushSync(() => api.setFieldValue(action.id.slice('p2-field-'.length), action.value));
          } else {
            flushSync(() => replayAction(action));
          }
        }
      });
    }
  };

  const initialProps = { initialLocale, initialTab, initialTemplate, base };
  const element = <SimpleHomeShell {...initialProps} onReady={handleReady} />;

  // Use hydrateRoot when the server-rendered EN default matches; otherwise mount fresh with createRoot to avoid mismatch warnings.
  if (initialLocale === 'en' && initialTab === 'single' && !initialTemplate && root.querySelector('[data-simple-home="true"]')) {
    hydrateRoot(root, element);
  } else {
    const reactRoot = createRoot(root);
    flushSync(() => {
      reactRoot.render(element);
    });
  }
}
