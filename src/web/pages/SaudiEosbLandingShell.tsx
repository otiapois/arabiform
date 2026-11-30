import { workbenchPaths } from '../bidi-preflight-route';
import { companionPaths, eosbEstimateId, menaStarterHash } from '../mena-routes';

export const eosbLanding = {
  path: companionPaths.eosb,
  lang: 'ar',
  title: 'حاسبة مكافأة نهاية الخدمة في السعودية ومخالصة PDF | ArabiForm',
  description: 'قدّر مكافأة نهاية الخدمة بالريال السعودي من الأجر الأخير ومدة الخدمة، ثم افتح مخالصة PDF قابلة للتعبئة محليًا.',
  heading: 'حاسبة مكافأة نهاية الخدمة في السعودية',
  faq: [
    ['كيف تحسب الحاسبة أجزاء السنة؟', 'تُحسب السنوات المكتملة بالتقويم الميلادي، ثم يُقسَم عدد الأيام المتبقية على عدد أيام سنة الخدمة الجارية.'],
    ['هل المبلغ المعروض معتمد رسميًا؟', 'المبلغ تقديري. تحقّق من الاستحقاق الرسمي لدى وزارة الموارد البشرية والتنمية الاجتماعية أو منصة قوى. عند الاستقالة بعد خمس سنوات بالضبط، يستخدم هذا التقدير الثلثين بينما تنص المادة 85 على الثلث لهذه المدة.'],
    ['كيف أعبّئ المخالصة؟', 'بعد الحساب، افتح قالب المخالصة مع صف واحد يحتوي على نتيجة التقدير. تتم العملية داخل متصفحك.'],
  ],
} as const;

export function SaudiEosbLandingShell({ href, engineUrl }: { href: (path: string) => string; engineUrl: string }) {
  const workbench = href(workbenchPaths.ar);
  return (
    <main>
      <h1>{eosbLanding.heading}</h1>
      <p>احسب تقديرًا بالريال السعودي مع كتابة المبلغ بالحروف العربية.</p>
      <p>يستخدم الحساب ذكرى بداية الخدمة بالتقويم الميلادي. ويُحسب الجزء المتبقي من السنة بنسبة أيام الخدمة إلى أيام سنة الخدمة الجارية.</p>
      <form id="saudi-eosb-form" data-calculator-engine={engineUrl}
        data-estimate-url={workbench + menaStarterHash(eosbEstimateId)}
        ref={form => { if (form && import.meta.env.DEV) void import('../calculator-entry').then(({ connectCalculators }) => connectCalculators(form)); }}>
        <p><label htmlFor="eosb-wage">الأجر الشهري الأخير بالريال السعودي</label></p>
        <p><input id="eosb-wage" type="text" inputMode="decimal" dir="ltr" autoComplete="off" required /></p>
        <p><label htmlFor="eosb-start">تاريخ بدء العمل (ميلادي)</label></p>
        <p><input id="eosb-start" type="date" dir="ltr" required /></p>
        <p><label htmlFor="eosb-end">تاريخ انتهاء العمل (ميلادي)</label></p>
        <p><input id="eosb-end" type="date" dir="ltr" required /></p>
        <p><label htmlFor="eosb-reason">سبب انتهاء العمل</label></p>
        <p><select id="eosb-reason" defaultValue="termination">
          <option value="termination">انتهاء العقد أو إنهاؤه من صاحب العمل</option>
          <option value="resignation">استقالة الموظف</option>
        </select></p>
        <button type="submit">احسب المكافأة التقديرية</button>
        <p id="eosb-status" role="status" />
        <output id="eosb-result" htmlFor="eosb-wage eosb-start eosb-end eosb-reason" hidden>
          <span>المبلغ التقديري</span>{' '}<bdi id="eosb-amount" dir="ltr" />
          <br /><span id="eosb-tafqeet" />
        </output>
        <p id="eosb-boundary" hidden>
          <span lang="ar" /><br /><span lang="en" dir="ltr" />
        </p>
        <p id="eosb-disclaimer" hidden>
          <span lang="ar" /><br /><span lang="en" dir="ltr" />
        </p>
        <p><button type="button" id="eosb-handoff" data-starter-handoff hidden>افتح المخالصة بالنتيجة</button></p>
        <p><button type="button" data-starter-csv hidden>نزّل صف النتيجة بصيغة CSV</button></p>
      </form>
      <p><a href={workbench + menaStarterHash('eosb-settlement')}>جرّب المخالصة بعينة اصطناعية</a></p>
      <h2>أسئلة شائعة</h2>
      <dl>{eosbLanding.faq.map(([question, answer]) => <div key={question}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl>
      <p><a href={workbench}>مساحة عمل تعبئة نماذج PDF</a></p>
    </main>
  );
}
