import type { TafqeetErrorCode } from '../core/tafqeet/engine';

const inputErrors = {
  'tafqeet-invalid-amount': 'أدخل مبلغًا عشريًا غير سالب، بلا فواصل تجميع.',
  'tafqeet-invalid-currency': 'اختر عملة من القائمة.',
  'tafqeet-too-many-decimals': 'عدد المنازل العشرية يتجاوز الحد المسموح لهذه العملة.',
  'tafqeet-out-of-range': 'أكبر عدد صحيح هو 999999999999.',
} satisfies Record<TafqeetErrorCode, string>;

function connectTafqeet(form: HTMLFormElement) {
  const amount = form.querySelector<HTMLInputElement>('#tafqeet-amount')!;
  const currency = form.querySelector<HTMLSelectElement>('#tafqeet-currency')!;
  const framed = form.querySelector<HTMLInputElement>('#tafqeet-framed')!;
  const result = form.querySelector<HTMLOutputElement>('#tafqeet-result')!;
  const outputCard = form.querySelector<HTMLElement>('[data-tafqeet-output-card]');
  const copyButton = form.querySelector<HTMLButtonElement>('[data-tafqeet-copy]');
  const pills = Array.from(form.querySelectorAll<HTMLButtonElement>('[data-currency-pill]'));
  const examples = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tafqeet-example-amount]'));
  let revision = 0;
  let copyTimer: number | undefined;

  function syncCurrencyPills() {
    for (const pill of pills) {
      pill.setAttribute('aria-pressed', String(pill.dataset.currencyPill === currency.value));
    }
  }

  async function render() {
    const current = ++revision;
    const value = amount.value;
    amount.removeAttribute('aria-invalid');
    outputCard?.removeAttribute('data-error');
    syncCurrencyPills();
    if (!value.trim()) {
      result.value = '';
      return;
    }
    try {
      const engine = await import(/* @vite-ignore */ form.dataset.tafqeetEngine!) as typeof import('../core/tafqeet/engine');
      if (current === revision) {
        try {
          result.value = engine.convertTafqeet(value, currency.value, { framed: framed.checked }).text;
        } catch (error) {
          if (!(error instanceof engine.TafqeetError)) throw error;
          amount.setAttribute('aria-invalid', 'true');
          outputCard?.setAttribute('data-error', 'true');
          result.value = inputErrors[error.code];
        }
      }
    } catch {
      if (current === revision) {
        outputCard?.setAttribute('data-error', 'true');
        result.value = 'تعذّر التحويل. أعد تحميل الصفحة وحاول مرة أخرى.';
      }
    }
  }

  for (const pill of pills) {
    pill.addEventListener('click', () => {
      const code = pill.dataset.currencyPill;
      if (!code) return;
      currency.value = code;
      syncCurrencyPills();
      void render();
    });
  }

  for (const example of examples) {
    example.addEventListener('click', () => {
      const exAmount = example.dataset.tafqeetExampleAmount;
      const exCurrency = example.dataset.tafqeetExampleCurrency;
      if (exAmount) amount.value = exAmount;
      if (exCurrency) currency.value = exCurrency;
      syncCurrencyPills();
      void render();
    });
  }

  copyButton?.addEventListener('click', () => {
    const text = result.value.trim();
    if (!text || outputCard?.dataset.error === 'true') return;
    void navigator.clipboard?.writeText(text).then(() => {
      copyButton.textContent = 'تم النسخ ✓';
      window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        copyButton.textContent = 'نسخ النص';
      }, 1800);
    }, () => undefined);
  });

  form.addEventListener('input', () => void render());
  form.addEventListener('change', () => void render());
  form.addEventListener('submit', event => {
    event.preventDefault();
    void render();
  });
}

const form = document.querySelector<HTMLFormElement>('#tafqeet-form');
if (form) connectTafqeet(form);
