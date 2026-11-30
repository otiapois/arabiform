import type { SaudiNitaqatInput } from '../core/calculators/saudi-nitaqat';
import { calculatorHandoff } from './calculator-handoff';

function normalizedNumber(value: string) {
  return value.trim().replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15)).replace('٫', '.');
}

export function connectNitaqatEstimator(form: HTMLFormElement) {
  const fields = {
    saudiCount: form.querySelector<HTMLInputElement>('#nitaqat-saudi-count')!,
    nonSaudiCount: form.querySelector<HTMLInputElement>('#nitaqat-non-saudi-count')!,
    weightedSaudiCount: form.querySelector<HTMLInputElement>('#nitaqat-weighted-saudi-count')!,
    weightedNonSaudiCount: form.querySelector<HTMLInputElement>('#nitaqat-weighted-non-saudi-count')!,
    saudiWeightBps: form.querySelector<HTMLInputElement>('#nitaqat-saudi-weight')!,
    nonSaudiWeightBps: form.querySelector<HTMLInputElement>('#nitaqat-non-saudi-weight')!,
    targetBps: form.querySelector<HTMLInputElement>('#nitaqat-target')!,
  };
  const status = form.querySelector<HTMLElement>('#nitaqat-status')!;
  const result = form.querySelector<HTMLOutputElement>('#nitaqat-result')!;
  const percentage = form.querySelector<HTMLElement>('#nitaqat-percentage')!;
  const band = form.querySelector<HTMLElement>('#nitaqat-band')!;
  const setHandoff = calculatorHandoff(form, status, 'تعذّر فتح الملخص. يمكنك تنزيل صف النتيجة بصيغة CSV.');
  let revision = 0;

  function reset() {
    revision++;
    status.textContent = '';
    result.hidden = true;
    delete result.dataset.band;
    result.style.removeProperty('--ratio');
    result.style.removeProperty('--target');
    for (const field of Object.values(fields)) field.removeAttribute('aria-invalid');
    setHandoff();
  }

  form.addEventListener('input', reset);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    reset();
    const current = revision;
    const input = {} as Record<keyof typeof fields, number>;
    for (const key of Object.keys(fields) as Array<keyof typeof fields>) {
      const field = fields[key];
      const value = normalizedNumber(field.value);
      const percent = key.endsWith('Bps');
      const [whole, fraction = ''] = value.split('.');
      const number = percent ? Number(whole) * 100 + Number(fraction.padEnd(2, '0')) : Number(value);
      const pattern = percent ? /^\d{1,3}(?:\.\d{1,2})?$/ : /^\d+$/;
      if (!pattern.test(value) || !Number.isSafeInteger(number) || (percent && number > 10_000)) {
        field.setAttribute('aria-invalid', 'true');
        status.textContent = percent
          ? 'أدخل نسبة بين 0% و100% بمنزلتين عشريتين على الأكثر.'
          : 'أدخل عددًا صحيحًا غير سالب لكل فئة.';
        return;
      }
      input[key] = number;
    }
    try {
      const engine = await import(/* @vite-ignore */ form.dataset.calculatorEngine!) as typeof import('../core/calculators/saudi-nitaqat');
      if (current !== revision) return;
      try {
        const estimate = engine.calculateSaudiNitaqat(input satisfies SaudiNitaqatInput);
        const { csv, csvFilename } = engine.createNitaqatSummaryHandoff(input, estimate);
        setHandoff({ csv, filename: csvFilename });
        percentage.textContent = estimate.percentage + '%';
        band.textContent = estimate.planningBand === 'meets-target' ? 'يحقق هدف التخطيط' : 'أقل من هدف التخطيط';
        result.dataset.band = estimate.planningBand;
        result.style.setProperty('--ratio', estimate.percentage);
        result.style.setProperty('--target', String(input.targetBps / 100));
        result.hidden = false;
      } catch (error) {
        if (!(error instanceof engine.SaudiNitaqatError)) throw error;
        status.textContent = error.code === 'zero-weighted-workforce'
          ? 'أدخل عددًا بوزن أكبر من صفر. لا يمكن حساب النسبة عندما يكون مجموع الأوزان صفرًا.'
          : 'الأعداد أو الأوزان خارج النطاق المدعوم.';
      }
    } catch {
      if (current === revision) status.textContent = 'تعذّر تحميل الحاسبة. أعد تحميل الصفحة وحاول مرة أخرى.';
    }
  });
}
