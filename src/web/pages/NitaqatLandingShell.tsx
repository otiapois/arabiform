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

const ltr = (value: string) => <bdi dir="ltr" className="ltr-token">{value}</bdi>;

export function NitaqatLandingShell({ href, engineUrl }: { href: (path: string) => string; engineUrl: string }) {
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

      <main className="shell mena-landing-main a11-landing a11-nitaqat">
        <section className="mena-hero a11-hero" aria-labelledby="nitaqat-heading">
          <div className="mena-hero-copy">
            <p className="editorial-eyebrow">تقدير نسبة التوطين · حساب محلي · ملخص {ltr('PDF')} قابل للتعبئة</p>
            <h1 id="nitaqat-heading">{nitaqatLanding.heading}</h1>
            <p className="mena-hero-summary">{nitaqatLanding.description}</p>
          </div>
        </section>

        <p className="a11-note" role="note">
          تقدير مستقل للتخطيط الداخلي. تحقّق من قواعد الاحتساب والنطاق الرسمي على منصة قوى أو لدى وزارة الموارد البشرية والتنمية الاجتماعية.
        </p>

        <form id="saudi-nitaqat-form" className="calc-card a11-nitaqat-card" aria-labelledby="nitaqat-inputs" data-calculator-engine={engineUrl}
          data-estimate-url={workbench + menaStarterHash(nitaqatEstimateId)}
          ref={form => { if (form && import.meta.env.DEV) void import('../calculator-entry').then(({ connectCalculators }) => connectCalculators(form)); }}>
          <div className="calc-card-head">
            <h2 id="nitaqat-inputs">أعداد الموظفين وأوزانهم</h2>
            <span className="calc-live-pill">داخل متصفحك · {ltr('0 B')} رفع</span>
          </div>
          <p className="a11-form-lead">أدخل أعدادًا صحيحة غير سالبة وسجّل كل موظف في فئة واحدة. يُحتسب الموظف كامل الوزن بنسبة {ltr('100%')}. أدخل الأوزان الإضافية وهدف التخطيط من {ltr('0%')} إلى {ltr('100%')} بمنزلتين عشريتين على الأكثر.</p>

          <div className="a11-fieldset-grid">
            <fieldset className="a11-fieldset">
              <legend>موظفون سعوديون</legend>
              <p className="a11-field"><label htmlFor="nitaqat-saudi-count">عدد السعوديين كاملي الوزن</label>
                <input id="nitaqat-saudi-count" type="text" dir="ltr" inputMode="numeric" defaultValue="0" required /></p>
              <p className="a11-field"><label htmlFor="nitaqat-weighted-saudi-count">عدد السعوديين في الفئة المرجّحة</label>
                <input id="nitaqat-weighted-saudi-count" type="text" dir="ltr" inputMode="numeric" defaultValue="0" required /></p>
              <p className="a11-field"><label htmlFor="nitaqat-saudi-weight">وزن الفئة السعودية (%)</label>
                <input id="nitaqat-saudi-weight" type="text" dir="ltr" inputMode="decimal" defaultValue="100" required /></p>
            </fieldset>

            <fieldset className="a11-fieldset">
              <legend>موظفون غير سعوديين</legend>
              <p className="a11-field"><label htmlFor="nitaqat-non-saudi-count">عدد غير السعوديين كاملي الوزن</label>
                <input id="nitaqat-non-saudi-count" type="text" dir="ltr" inputMode="numeric" defaultValue="0" required /></p>
              <p className="a11-field"><label htmlFor="nitaqat-weighted-non-saudi-count">عدد غير السعوديين في الفئة المرجّحة</label>
                <input id="nitaqat-weighted-non-saudi-count" type="text" dir="ltr" inputMode="numeric" defaultValue="0" required /></p>
              <p className="a11-field"><label htmlFor="nitaqat-non-saudi-weight">وزن الفئة غير السعودية (%)</label>
                <input id="nitaqat-non-saudi-weight" type="text" dir="ltr" inputMode="decimal" defaultValue="100" required /></p>
            </fieldset>

            <div className="a11-target-row">
              <p className="a11-field a11-target-field"><label htmlFor="nitaqat-target">هدف التخطيط (%)</label>
                <input id="nitaqat-target" type="text" dir="ltr" inputMode="decimal" defaultValue="30" required /></p>
              <button type="submit" className="button primary a11-submit">احسب نسبة التوطين</button>
            </div>
          </div>

          <p id="nitaqat-status" className="a11-status" role="status" />

          <output id="nitaqat-result" className="calc-result a11-nitaqat-result" hidden>
            <span className="a11-result-head">
              <span className="a11-result-label">نسبة التوطين التقديرية</span>
              <span id="nitaqat-band" className="a11-band-pill" />
            </span>
            <bdi id="nitaqat-percentage" className="a11-pct" dir="ltr" />
            <span className="a11-gauge" aria-hidden="true">
              <span className="a11-gauge-fill" />
              <span className="a11-gauge-target" />
            </span>
          </output>

          <div className="a11-legend" aria-label="نطاقات قوى المرجعية">
            <ul className="a11-legend-pills">
              <li>بلاتيني</li>
              <li>أخضر مرتفع</li>
              <li>أخضر متوسط</li>
              <li>أخضر منخفض</li>
              <li>أحمر</li>
            </ul>
            <p>يُحدَّد النطاق الرسمي على منصة قوى حسب النشاط الاقتصادي وحجم المنشأة.</p>
          </div>

          <div className="a11-actions">
            <button id="nitaqat-handoff" type="button" className="button primary" data-starter-handoff hidden>افتح ملخص الموارد البشرية بصيغة PDF</button>
            <button type="button" className="button secondary" data-starter-csv hidden>نزّل صف الملخص بصيغة CSV</button>
          </div>
        </form>

        <section className="bidi-faq-section a11-faq" aria-labelledby="nitaqat-faq">
          <div className="bidi-section-head">
            <p className="editorial-eyebrow">إجابات مباشرة وشفافة</p>
            <h2 id="nitaqat-faq">أسئلة شائعة</h2>
          </div>
          <dl className="a11-faq-list">{nitaqatLanding.faq.map(([question, answer]) => <div key={question}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl>
        </section>

        <nav className="a11-nav" aria-label="أدوات ArabiForm">
          <ul>
            <li><a href={workbench}>مساحة عمل تعبئة ملفات PDF</a></li>
            <li><a href={href(companionPaths.eosb)}>حاسبة مكافأة نهاية الخدمة</a></li>
            <li><a href={href(companionPaths.procurementPayroll)}>قوالب أمر الشراء وكشف الراتب</a></li>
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
