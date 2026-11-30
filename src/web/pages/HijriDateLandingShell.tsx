import { workbenchPaths } from '../bidi-preflight-route';
import { companionPaths, deliveryDateId, menaStarterHash } from '../mena-routes';

export const hijriLanding = {
  path: companionPaths.hijri,
  lang: 'ar',
  title: 'محول التاريخ الهجري والميلادي وتعبئة PDF | ArabiForm',
  description: 'حوّل التاريخ بين الهجري والميلادي داخل المتصفح. اعرض اليوم والتاريخ بالعربية وجرّب تعبئة التاريخ الهجري تلقائيًا في سند PDF.',
  heading: 'محول التاريخ بين الهجري والميلادي',
  faq: [
    ['ما نطاق التواريخ المدعوم؟', 'يدعم المحول التواريخ الميلادية من عام 1900 إلى عام 2100 وما يقابلها هجريًا.'],
    ['هل تطابق النتيجة التقويم الرسمي؟', 'يستخدم المحول التقويم الهجري الحسابي. قد يختلف التاريخ يومًا واحدًا عن التاريخ المعتمد حسب رؤية الهلال.'],
    ['كيف أضيف التاريخ الهجري إلى ملفات PDF؟', 'ضع التاريخ الميلادي بالصيغة YYYY-MM-DD في عمود GregorianDate، واستخدم حقل النص {{HijriDate}} في قالب PDF ليُحسب التاريخ الهجري لكل صف.'],
  ],
} as const;

export function HijriDateLandingShell({ href, engineUrl }: { href: (path: string) => string; engineUrl: string }) {
  const workbench = href(workbenchPaths.ar);
  return (
    <main>
      <h1>{hijriLanding.heading}</h1>
      <p>حوّل التاريخ في الاتجاهين من عام 1900 إلى عام 2100 ميلاديًا.</p>
      <form id="hijri-date-form" data-calculator-engine={engineUrl}
        data-estimate-url={workbench + menaStarterHash(deliveryDateId)}
        ref={form => { if (form && import.meta.env.DEV) void import('../calculator-entry').then(({ connectCalculators }) => connectCalculators(form)); }}>
        <p><label htmlFor="hijri-direction">اتجاه التحويل</label></p>
        <p><select id="hijri-direction" defaultValue="gregorian">
          <option value="gregorian">من الميلادي إلى الهجري</option>
          <option value="hijri">من الهجري إلى الميلادي</option>
        </select></p>
        <p><label htmlFor="hijri-date">التاريخ</label>{' '}<bdi dir="ltr" id="hijri-format">YYYY-MM-DD</bdi></p>
        <p><input id="hijri-date" type="text" dir="ltr" aria-describedby="hijri-format" autoComplete="off" required /></p>
        <button type="submit">حوّل التاريخ</button>
        <p id="hijri-status" role="status" />
        <output id="hijri-result" htmlFor="hijri-direction hijri-date" hidden>
          <br /><span>التاريخ الميلادي</span>{' '}<bdi id="gregorian-result" dir="ltr" />
          <br /><span>التاريخ الهجري</span>{' '}<bdi id="hijri-numeric" dir="ltr" />{' '}<span id="hijri-arabic" />
          <br /><span>اليوم</span>{' '}<span id="hijri-weekday-ar" />{' '}<bdi id="hijri-weekday-en" lang="en" dir="ltr" />
        </output>
        <p id="hijri-note" hidden><span lang="ar" /><br /><span lang="en" dir="ltr" /></p>
        <p><button type="button" id="hijri-handoff" data-starter-handoff hidden>افتح سند التسليم بالتاريخ المحوّل</button></p>
        <p><button type="button" data-starter-csv hidden>نزّل صف التاريخ بصيغة CSV</button></p>
      </form>
      <p><a href={workbench + menaStarterHash('delivery-note')}>جرّب سند تسليم مخازن بعينة اصطناعية</a></p>
      <h2>أسئلة شائعة</h2>
      <dl>{hijriLanding.faq.map(([question, answer]) => <div key={question}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl>
      <p><a href={workbench}>مساحة عمل تعبئة نماذج PDF</a></p>
    </main>
  );
}
