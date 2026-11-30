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
  let revision = 0;

  async function render() {
    const current = ++revision;
    const value = amount.value;
    amount.removeAttribute('aria-invalid');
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
          result.value = inputErrors[error.code];
        }
      }
    } catch {
      if (current === revision) result.value = 'تعذّر التحويل. أعد تحميل الصفحة وحاول مرة أخرى.';
    }
  }

  form.addEventListener('input', () => void render());
  form.addEventListener('submit', event => {
    event.preventDefault();
    void render();
  });
}

const form = document.querySelector<HTMLFormElement>('#tafqeet-form');
if (form) connectTafqeet(form);
