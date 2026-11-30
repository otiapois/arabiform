import { workbenchPaths } from '../bidi-preflight-route';
import { companionPaths, menaStarterHash, nitaqatEstimateId } from '../mena-routes';

export const nitaqatLanding = {
  path: companionPaths.nitaqat,
  lang: 'ar',
  title: 'حاسبة نطاقات السعودية لتقدير نسبة التوطين | ArabiForm',
  description: 'احسب نسبة التوطين التقديرية من أعداد الموظفين وأوزانهم، وقارنها بهدف تختاره، ثم افتح ملخص الموارد البشرية بصيغة PDF داخل المتصفح.',
  heading: 'حاسبة نطاقات السعودية لتقدير نسبة التوطين',
  faq: [
    ['كيف تُحسب نسبة التوطين التقديرية؟', 'تُقسم وحدات الموظفين السعوديين المرجّحة على مجموع وحدات الموظفين السعوديين وغير السعوديين، ثم تُعرض النتيجة إلى منزلتين عشريتين. الموظف كامل الوزن يساوي وحدة واحدة.'],
    ['ماذا تعني نتيجة المقارنة؟', 'تُقارن النسبة قبل التقريب بالهدف الذي تختاره. الهدف الافتراضي 30% للتخطيط الداخلي ويمكن تغييره. تحقّق من نطاق المنشأة الرسمي على منصة قوى أو لدى الوزارة.'],
    ['أين أتحقق من نطاق المنشأة الرسمي؟', 'راجع منصة قوى أو وزارة الموارد البشرية والتنمية الاجتماعية. ArabiForm أداة مستقلة للتقدير الداخلي ولا ترتبط بهاتين الجهتين.'],
    ['كيف أحفظ ملخصًا بصيغة PDF؟', 'بعد الحساب، افتح ملخص الموارد البشرية بالنتيجة في مساحة العمل في علامة التبويب نفسها. راجع البيانات ثم نزّل ملف PDF من المتصفح.'],
  ],
} as const;

export function NitaqatLandingShell({ href, engineUrl }: { href: (path: string) => string; engineUrl: string }) {
  const workbench = href(workbenchPaths.ar);
  return (
    <main>
      <h1>{nitaqatLanding.heading}</h1>
      <p>{nitaqatLanding.description}</p>
      <p role="note">تقدير مستقل للتخطيط الداخلي. تحقّق من قواعد الاحتساب والنطاق الرسمي على منصة قوى أو لدى وزارة الموارد البشرية والتنمية الاجتماعية.</p>
      <form id="saudi-nitaqat-form" aria-labelledby="nitaqat-inputs" data-calculator-engine={engineUrl}
        data-estimate-url={workbench + menaStarterHash(nitaqatEstimateId)}
        ref={form => { if (form && import.meta.env.DEV) void import('../calculator-entry').then(({ connectCalculators }) => connectCalculators(form)); }}>
        <h2 id="nitaqat-inputs">أعداد الموظفين وأوزانهم</h2>
        <p>أدخل أعدادًا صحيحة غير سالبة وسجّل كل موظف في فئة واحدة. يُحتسب الموظف كامل الوزن بنسبة 100%. أدخل الأوزان الإضافية وهدف التخطيط من 0% إلى 100% بمنزلتين عشريتين على الأكثر.</p>
        <fieldset>
          <legend>موظفون سعوديون</legend>
          <p><label htmlFor="nitaqat-saudi-count">عدد السعوديين كاملي الوزن</label>{' '}
            <input id="nitaqat-saudi-count" type="text" dir="ltr" inputMode="numeric" defaultValue="0" required /></p>
          <p><label htmlFor="nitaqat-weighted-saudi-count">عدد السعوديين في الفئة المرجّحة</label>{' '}
            <input id="nitaqat-weighted-saudi-count" type="text" dir="ltr" inputMode="numeric" defaultValue="0" required /></p>
          <p><label htmlFor="nitaqat-saudi-weight">وزن الفئة السعودية (%)</label>{' '}
            <input id="nitaqat-saudi-weight" type="text" dir="ltr" inputMode="decimal" defaultValue="100" required /></p>
        </fieldset>
        <fieldset>
          <legend>موظفون غير سعوديين</legend>
          <p><label htmlFor="nitaqat-non-saudi-count">عدد غير السعوديين كاملي الوزن</label>{' '}
            <input id="nitaqat-non-saudi-count" type="text" dir="ltr" inputMode="numeric" defaultValue="0" required /></p>
          <p><label htmlFor="nitaqat-weighted-non-saudi-count">عدد غير السعوديين في الفئة المرجّحة</label>{' '}
            <input id="nitaqat-weighted-non-saudi-count" type="text" dir="ltr" inputMode="numeric" defaultValue="0" required /></p>
          <p><label htmlFor="nitaqat-non-saudi-weight">وزن الفئة غير السعودية (%)</label>{' '}
            <input id="nitaqat-non-saudi-weight" type="text" dir="ltr" inputMode="decimal" defaultValue="100" required /></p>
        </fieldset>
        <p><label htmlFor="nitaqat-target">هدف التخطيط (%)</label>{' '}
          <input id="nitaqat-target" type="text" dir="ltr" inputMode="decimal" defaultValue="30" required /></p>
        <button type="submit">احسب نسبة التوطين</button>
        <p id="nitaqat-status" role="status" />
        <output id="nitaqat-result" hidden>
          نسبة التوطين التقديرية{' '}<bdi id="nitaqat-percentage" dir="ltr" />{' · '}
          <span id="nitaqat-band" />
        </output>
        <div>
          <button id="nitaqat-handoff" type="button" data-starter-handoff hidden>افتح ملخص الموارد البشرية بصيغة PDF</button>
          <button type="button" data-starter-csv hidden>نزّل صف الملخص بصيغة CSV</button>
        </div>
      </form>
      <section aria-labelledby="nitaqat-faq">
        <h2 id="nitaqat-faq">أسئلة شائعة</h2>
        <dl>{nitaqatLanding.faq.map(([question, answer]) => <div key={question}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl>
      </section>
      <nav aria-label="أدوات ArabiForm">
        <ul>
          <li><a href={workbench}>مساحة عمل تعبئة ملفات PDF</a></li>
          <li><a href={href(companionPaths.eosb)}>حاسبة مكافأة نهاية الخدمة</a></li>
          <li><a href={href(companionPaths.procurementPayroll)}>قوالب أمر الشراء وكشف الراتب</a></li>
        </ul>
      </nav>
    </main>
  );
}
