import { workbenchPaths } from '../bidi-preflight-route';
import { companionPaths, deliveryDateId, menaPaths, menaStarterHash } from '../mena-routes';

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

const ltr = (value: string) => <bdi dir="ltr" className="ltr-token">{value}</bdi>;

export function HijriDateLandingShell({ href, engineUrl }: { href: (path: string) => string; engineUrl: string }) {
  const workbench = href(workbenchPaths.ar);
  return (
    <div className="bidi-landing-page">
      <header className="site-header bidi-header">
        <div className="shell header-inner bidi-header-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true"><span /></span>
            <span>ArabiForm</span>
          </div>
          <div className="privacy-badge bidi-header-badge">
            <span className="privacy-dot" aria-hidden="true" />
            <span>يعمل محليًا بالكامل · {ltr("connect-src 'none'")}</span>
          </div>
        </div>
      </header>

      <main className="shell mena-landing-main calc-page" data-calculator="hijri">
        <section className="mena-hero calc-hero" aria-labelledby="hijri-heading">
          <div className="mena-hero-copy">
            <p className="editorial-eyebrow">تحويل في الاتجاهين دون اتصال · {ltr('1900–2100')} · حقل {ltr('{{HijriDate}}')} في قوالب {ltr('PDF')}</p>
            <h1 id="hijri-heading">{hijriLanding.heading}</h1>
            <p className="mena-hero-summary">حوّل التاريخ في الاتجاهين من عام 1900 إلى عام 2100 ميلاديًا.</p>
          </div>
          <p className="calc-honesty" role="note">
            <strong>تقويم حسابي · قد يختلف يومًا واحدًا {ltr('±1')}</strong>
            <span>يعتمد التاريخ الرسمي على رؤية الهلال، فراجع التاريخ المعتمد في المعاملات الرسمية.</span>
          </p>
        </section>

        <div className="calc-grid">
          <form id="hijri-date-form" className="calc-card" aria-labelledby="hijri-form-heading" data-calculator-engine={engineUrl}
            data-estimate-url={workbench + menaStarterHash(deliveryDateId)}
            ref={form => { if (form && import.meta.env.DEV) void import('../calculator-entry').then(({ connectCalculators }) => connectCalculators(form)); }}>
            <div className="calc-card-head">
              <h2 id="hijri-form-heading">حوّل تاريخًا</h2>
              <span className="calc-live-pill">داخل متصفحك · {ltr('0 B')} رفع</span>
            </div>

            <div className="calc-row">
              <div className="calc-field">
                <label htmlFor="hijri-direction">اتجاه التحويل</label>
                <select id="hijri-direction" className="calc-select" defaultValue="gregorian">
                  <option value="gregorian">من الميلادي إلى الهجري</option>
                  <option value="hijri">من الهجري إلى الميلادي</option>
                </select>
              </div>
              <div className="calc-field">
                <label htmlFor="hijri-date">التاريخ</label>
                <input id="hijri-date" className="calc-input calc-input-amount" type="text" dir="ltr" aria-describedby="hijri-format" autoComplete="off" placeholder="2024-03-12" required />
                <span className="calc-hint">الصيغة <bdi dir="ltr" id="hijri-format">YYYY-MM-DD</bdi></span>
              </div>
            </div>

            <button type="submit" className="button primary calc-submit">حوّل التاريخ</button>
            <p id="hijri-status" className="calc-status" role="status" />

            <output id="hijri-result" className="calc-result calc-dates" htmlFor="hijri-direction hijri-date" hidden>
              <span className="calc-date-tile calc-date-main">
                <small>التاريخ الهجري</small>
                <span id="hijri-arabic" className="calc-date-big" />
                <bdi id="hijri-numeric" className="calc-date-code" dir="ltr" />
              </span>
              <span className="calc-date-tile">
                <small>التاريخ الميلادي</small>
                <bdi id="gregorian-result" className="calc-date-code calc-date-mid" dir="ltr" />
              </span>
              <span className="calc-date-tile">
                <small>اليوم</small>
                <span id="hijri-weekday-ar" className="calc-date-mid" />
                <bdi id="hijri-weekday-en" className="calc-date-code" lang="en" dir="ltr" />
              </span>
              <button type="button" className="button secondary calc-copy" data-hijri-copy>نسخ التاريخ الهجري</button>
            </output>
            <p id="hijri-note" className="calc-note calc-note-amber" hidden><span lang="ar" /><br /><span lang="en" dir="ltr" /></p>
            <div className="calc-actions">
              <button type="button" id="hijri-handoff" className="button primary calc-handoff" data-starter-handoff hidden>افتح سند التسليم بالتاريخ المحوّل</button>
              <button type="button" className="button secondary" data-starter-csv hidden>نزّل صف التاريخ بصيغة CSV</button>
            </div>
          </form>

          <aside className="calc-side" aria-labelledby="hijri-merge-heading">
            <h2 id="hijri-merge-heading">التاريخ الهجري لكل صف في {ltr('PDF')}</h2>
            <ol className="calc-rules">
              <li><b>عمود ميلادي واحد</b><span>اكتب التاريخ في عمود {ltr('GregorianDate')} بالصيغة {ltr('YYYY-MM-DD')}.</span></li>
              <li><b>حقل {ltr('{{HijriDate}}')}</b><span>سمِّ حقل النص في قالب {ltr('PDF')} بهذا الاسم.</span></li>
              <li><b>تحويل تلقائي</b><span>تحسب مساحة العمل التاريخ الهجري لكل صف قبل التصدير.</span></li>
            </ol>
            <table className="calc-specimen">
              <thead><tr><th scope="col">{ltr('GregorianDate')}</th><th scope="col">{ltr('{{HijriDate}}')}</th></tr></thead>
              <tbody>
                <tr><td>{ltr('2024-03-11')}</td><td>١ رمضان ١٤٤٥ هـ</td></tr>
                <tr><td>{ltr('2024-03-12')}</td><td>٢ رمضان ١٤٤٥ هـ</td></tr>
              </tbody>
            </table>
            <a className="button secondary calc-side-link" href={workbench + menaStarterHash('delivery-note')}>جرّب سند تسليم مخازن بعينة اصطناعية</a>
          </aside>
        </div>

        <ul className="bidi-trust-strip" role="list">
          <li>
            <strong>{ltr("connect-src 'none'")}</strong>
            <span>يُحسب التحويل داخل متصفحك دون أي طلب شبكة.</span>
          </li>
          <li>
            <strong>{ltr('{{HijriDate}}')} · {ltr('00123')}</strong>
            <span>تاريخ هجري لكل صف مع حفظ الأصفار البادئة لأرقام السندات والأصناف.</span>
          </li>
          <li>
            <strong>{ltr('±1')} يوم</strong>
            <span>تنبيه صريح مع كل نتيجة بأن التقويم الحسابي قد يختلف عن الرؤية.</span>
          </li>
        </ul>

        <section className="bidi-faq-section" aria-labelledby="hijri-faq">
          <div className="bidi-section-head">
            <p className="editorial-eyebrow">إجابات مباشرة وشفافة</p>
            <h2 id="hijri-faq">أسئلة شائعة</h2>
          </div>
          <dl className="bidi-faq-grid">{hijriLanding.faq.map(([question, answer]) => <div className="bidi-faq-item" key={question}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl>
        </section>

        <nav className="bidi-related-nav" aria-label="روابط ArabiForm">
          <p className="bidi-related-title">أدوات وقوالب عربية متصلة:</p>
          <ul>
            <li><a href={workbench}>مساحة عمل تعبئة نماذج PDF</a></li>
            <li><a href={href(companionPaths.eosb)}>حاسبة مكافأة نهاية الخدمة</a></li>
            <li><a href={href(menaPaths.tafqeet)}>تفقيط الأرقام بالريال وعملات الخليج</a></li>
            <li><a href={href(menaPaths.hr)}>نماذج الحضور وطلب الإجازة</a></li>
          </ul>
        </nav>
      </main>

      <footer className="site-footer bidi-footer">
        <div className="shell footer-inner">
          <span>ArabiForm — معالجة محلية بالكامل داخل المتصفح لملفات PDF العربية.</span>
          <p>صفر عمليات رفع · سياسة {ltr("connect-src 'none'")} · خطوط نوتو مضمّنة محليًا.</p>
        </div>
      </footer>
    </div>
  );
}
