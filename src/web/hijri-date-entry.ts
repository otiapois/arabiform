import { calculatorHandoff, showBilingualNote } from './calculator-handoff';

export function connectHijriConverter(form: HTMLFormElement) {
  const direction = form.querySelector<HTMLSelectElement>('#hijri-direction')!;
  const date = form.querySelector<HTMLInputElement>('#hijri-date')!;
  const result = form.querySelector<HTMLOutputElement>('#hijri-result')!;
  const status = form.querySelector<HTMLElement>('#hijri-status')!;
  const note = form.querySelector<HTMLElement>('#hijri-note')!;
  const copy = form.querySelector<HTMLButtonElement>('[data-hijri-copy]')!;
  const copyLabel = copy.textContent;
  const setHandoff = calculatorHandoff(form, status);
  let revision = 0;

  copy.addEventListener('click', () => {
    navigator.clipboard.writeText(result.querySelector('#hijri-arabic')!.textContent!).then(
      () => { copy.textContent = 'تم النسخ'; },
      () => { status.textContent = 'تعذّر النسخ تلقائيًا. حدّد التاريخ وانسخه يدويًا.'; },
    );
  });

  function resetResult() {
    revision++;
    result.hidden = note.hidden = true;
    copy.textContent = copyLabel;
    status.textContent = '';
    date.removeAttribute('aria-invalid');
    setHandoff();
  }

  form.addEventListener('input', resetResult);
  form.addEventListener('change', resetResult);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    resetResult();
    const current = revision;
    const value = date.value.trim();
    const fromHijri = direction.value === 'hijri';
    try {
      const engine = await import(/* @vite-ignore */ form.dataset.calculatorEngine!) as typeof import('../core/calculators/hijri-converter');
      if (current !== revision) return;
      try {
        const converted = fromHijri ? engine.hijriToGregorian(value) : engine.gregorianToHijri(value);
        result.querySelector('#gregorian-result')!.textContent = converted.gregorianIso;
        result.querySelector('#hijri-numeric')!.textContent = converted.hijriNumeric;
        result.querySelector('#hijri-arabic')!.textContent = converted.hijriArabic;
        result.querySelector('#hijri-weekday-ar')!.textContent = converted.weekdayAr;
        result.querySelector('#hijri-weekday-en')!.textContent = converted.weekdayEn;
        showBilingualNote(note, converted.note);
        setHandoff({ csv: 'GregorianDate\n' + converted.gregorianIso + '\n', filename: 'delivery-note-prefilled.csv' });
        result.hidden = false;
      } catch (error) {
        if (!(error instanceof engine.HijriDateError)) throw error;
        date.setAttribute('aria-invalid', 'true');
        status.textContent = 'أدخل تاريخًا صالحًا بالصيغة YYYY-MM-DD ضمن النطاق الميلادي من 1900 إلى 2100.';
      }
    } catch {
      if (current === revision) status.textContent = 'تعذّر تحميل المحوّل. أعد تحميل الصفحة وحاول مرة أخرى.';
    }
  });
}
