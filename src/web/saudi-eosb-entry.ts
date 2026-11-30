import type { SaudiEosbInput } from '../core/calculators/saudi-eosb';
import { calculatorHandoff, showBilingualNote } from './calculator-handoff';

export function connectEstimator(form: HTMLFormElement) {
  const wage = form.querySelector<HTMLInputElement>('#eosb-wage')!;
  const start = form.querySelector<HTMLInputElement>('#eosb-start')!;
  const end = form.querySelector<HTMLInputElement>('#eosb-end')!;
  const reason = form.querySelector<HTMLSelectElement>('#eosb-reason')!;
  const status = form.querySelector<HTMLElement>('#eosb-status')!;
  const result = form.querySelector<HTMLOutputElement>('#eosb-result')!;
  const amount = form.querySelector<HTMLElement>('#eosb-amount')!;
  const words = form.querySelector<HTMLElement>('#eosb-tafqeet')!;
  const breakdown = form.querySelector<HTMLElement>('#eosb-breakdown')!;
  const disclaimer = form.querySelector<HTMLElement>('#eosb-disclaimer')!;
  const boundary = form.querySelector<HTMLElement>('#eosb-boundary')!;
  const setHandoff = calculatorHandoff(form, status);
  let revision = 0;

  function resetResult() {
    revision++;
    status.textContent = '';
    result.hidden = disclaimer.hidden = boundary.hidden = true;
    for (const field of [wage, start, end, reason]) field.removeAttribute('aria-invalid');
    setHandoff();
  }

  form.addEventListener('input', resetResult);
  form.addEventListener('change', resetResult);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    resetResult();
    const current = revision;
    const input: SaudiEosbInput = {
      monthlyWage: wage.value, startDate: start.value, endDate: end.value,
      reason: reason.value === 'resignation' ? 'resignation' : 'termination',
    };
    try {
      const engine = await import(/* @vite-ignore */ form.dataset.calculatorEngine!) as typeof import('../core/calculators/saudi-eosb');
      if (current !== revision) return;
      try {
        const estimate = engine.calculateSaudiEosb(input);
        setHandoff({
          csv: engine.createEosbSettlementHandoff(input, estimate).csv,
          filename: engine.EOSB_SETTLEMENT_CSV_FILENAME,
        });
        amount.textContent = estimate.formattedAmount + ' SAR';
        words.textContent = estimate.tafqeet;
        const years = estimate.completedYears;
        const upToFiveYears = years < 5 || (years === 5 && estimate.partialDays === 0);
        const share = estimate.reason === 'termination' || years >= 10 ? 'كاملة'
          : years < 2 ? 'لا تستحق' : upToFiveYears ? 'الثلث' : 'الثلثان';
        breakdown.replaceChildren(...([
          ['الأجر الشهري', estimate.monthlyWageAmount + ' SAR'],
          ['السنوات الخمس الأولى', Math.min(years, 5) + ' × ½'],
          ['ما بعد السنة الخامسة', Math.max(years - 5, 0) + ' × 1'],
          ['جزء السنة', estimate.partialDays + '/' + estimate.daysInServiceYear + ' × ' + (years < 5 ? '½' : '1')],
          ['نسبة الاستحقاق', share],
        ] as const).map(([term, value], index) => {
          const row = document.createElement('div');
          const dt = document.createElement('dt');
          const dd = document.createElement('dd');
          dt.textContent = term;
          dd.textContent = value;
          dd.dir = index === 4 ? 'rtl' : 'ltr';
          row.append(dt, dd);
          return row;
        }));
        showBilingualNote(disclaimer, estimate.disclaimer);
        if (estimate.boundaryNotice) showBilingualNote(boundary, estimate.boundaryNotice);
        result.hidden = false;
      } catch (error) {
        if (!(error instanceof engine.SaudiEosbError)) throw error;
        switch (error.code) {
          case 'eosb-invalid-wage':
            wage.setAttribute('aria-invalid', 'true');
            status.textContent = 'أدخل أجرًا عشريًا غير سالب بمنزلتين عشريتين على الأكثر.';
            break;
          case 'eosb-invalid-service-date':
            start.setAttribute('aria-invalid', 'true');
            end.setAttribute('aria-invalid', 'true');
            status.textContent = 'أدخل تاريخي بداية وانتهاء ميلاديين صالحين.';
            break;
          case 'eosb-reversed-service-dates':
            end.setAttribute('aria-invalid', 'true');
            status.textContent = 'يجب أن يوافق تاريخ الانتهاء تاريخ البدء أو يأتي بعده.';
            break;
          case 'eosb-invalid-reason':
            reason.setAttribute('aria-invalid', 'true');
            status.textContent = 'اختر سببًا لانتهاء العمل.';
            break;
          case 'eosb-amount-out-of-range':
            status.textContent = 'المبلغ التقديري يتجاوز النطاق الذي يدعمه التفقيط.';
            break;
        }
      }
    } catch {
      if (current === revision) status.textContent = 'تعذّر تحميل الحاسبة. أعد تحميل الصفحة وحاول مرة أخرى.';
    }
  });
}
