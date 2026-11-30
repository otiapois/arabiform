import { workbenchPaths } from '../bidi-preflight-route';
import { companionPaths, eosbEstimateId, menaPaths, menaStarterHash } from '../mena-routes';

export const eosbLanding = {
  path: companionPaths.eosb,
  lang: 'ar',
  title: 'حاسبة مكافأة نهاية الخدمة في السعودية ومخالصة PDF | ArabiForm',
  description: 'قدّر مكافأة نهاية الخدمة بالريال السعودي من الأجر الأخير ومدة الخدمة، ثم افتح مخالصة PDF قابلة للتعبئة محليًا.',
  heading: 'حاسبة مكافأة نهاية الخدمة في السعودية',
  faq: [
    ['كيف تحسب الحاسبة أجزاء السنة؟', 'تُحسب السنوات المكتملة بالتقويم الميلادي، ثم يُقسَم عدد الأيام المتبقية على عدد أيام سنة الخدمة الجارية.'],
    ['هل المبلغ المعروض معتمد رسميًا؟', 'المبلغ تقديري. تحقّق من الاستحقاق الرسمي لدى وزارة الموارد البشرية والتنمية الاجتماعية أو منصة قوى. وفق المادة 85، يستحق المستقيل ثلث المكافأة من سنتين وحتى تمام خمس سنوات، والثلثين بعد تجاوز خمس سنوات وقبل إتمام عشر سنوات.'],
    ['كيف أعبّئ المخالصة؟', 'بعد الحساب، افتح قالب المخالصة مع صف واحد يحتوي على نتيجة التقدير. تتم العملية داخل متصفحك.'],
  ],
} as const;

const ltr = (value: string) => <bdi dir="ltr" className="ltr-token">{value}</bdi>;

export function SaudiEosbLandingShell({ href, engineUrl }: { href: (path: string) => string; engineUrl: string }) {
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

      <main className="shell mena-landing-main calc-page" data-calculator="eosb">
        <section className="mena-hero calc-hero" aria-labelledby="eosb-heading">
          <div className="mena-hero-copy">
            <p className="editorial-eyebrow">حاسبة تقديرية بالريال السعودي · تفقيط تلقائي · مخالصة {ltr('PDF')} محلية</p>
            <h1 id="eosb-heading">{eosbLanding.heading}</h1>
            <p className="mena-hero-summary">احسب تقديرًا بالريال السعودي مع كتابة المبلغ بالحروف العربية.</p>
            <p className="calc-hero-note">يستخدم الحساب ذكرى بداية الخدمة بالتقويم الميلادي. ويُحسب الجزء المتبقي من السنة بنسبة أيام الخدمة إلى أيام سنة الخدمة الجارية.</p>
          </div>
          <p className="calc-honesty" role="note">
            <strong>أداة تقديرية مستقلة</strong>
            <span>ليست تابعة لوزارة الموارد البشرية والتنمية الاجتماعية ولا لمنصة قوى. راجع المبلغ الرسمي لديهما قبل الصرف.</span>
          </p>
        </section>

        <div className="calc-grid">
          <form id="saudi-eosb-form" className="calc-card" aria-labelledby="eosb-form-heading" data-calculator-engine={engineUrl}
            data-estimate-url={workbench + menaStarterHash(eosbEstimateId)}
            ref={form => { if (form && import.meta.env.DEV) void import('../calculator-entry').then(({ connectCalculators }) => connectCalculators(form)); }}>
            <div className="calc-card-head">
              <h2 id="eosb-form-heading">بيانات الخدمة</h2>
              <span className="calc-live-pill">داخل متصفحك · {ltr('0 B')} رفع</span>
            </div>

            <div className="calc-field">
              <label htmlFor="eosb-reason">سبب انتهاء العمل</label>
              <select id="eosb-reason" className="calc-select" defaultValue="termination">
                <option value="termination">انتهاء العقد أو إنهاؤه من صاحب العمل</option>
                <option value="resignation">استقالة الموظف</option>
              </select>
              <div className="calc-articles" aria-hidden="true">
                <span className="calc-article calc-article-84"><b>المادة {ltr('84')}</b>انتهاء العقد أو إنهاؤه من صاحب العمل: المكافأة كاملة</span>
                <span className="calc-article calc-article-85"><b>المادة {ltr('85')}</b>الاستقالة: نسبة من المكافأة حسب مدة الخدمة</span>
              </div>
            </div>

            <div className="calc-field">
              <label htmlFor="eosb-wage">الأجر الشهري الأخير بالريال السعودي</label>
              <span className="calc-money">
                <input id="eosb-wage" className="calc-input calc-input-amount" type="text" inputMode="decimal" dir="ltr" autoComplete="off" placeholder="6123.45" required />
                <bdi dir="ltr" className="calc-unit" aria-hidden="true">SAR</bdi>
              </span>
            </div>

            <div className="calc-row">
              <div className="calc-field">
                <label htmlFor="eosb-start">تاريخ بدء العمل (ميلادي)</label>
                <input id="eosb-start" className="calc-input" type="date" dir="ltr" required />
              </div>
              <div className="calc-field">
                <label htmlFor="eosb-end">تاريخ انتهاء العمل (ميلادي)</label>
                <input id="eosb-end" className="calc-input" type="date" dir="ltr" required />
              </div>
            </div>

            <button type="submit" className="button primary calc-submit">احسب المكافأة التقديرية</button>
            <p id="eosb-status" className="calc-status" role="status" />

            <output id="eosb-result" className="calc-result" htmlFor="eosb-wage eosb-start eosb-end eosb-reason" hidden>
              <span className="calc-result-label">المبلغ التقديري</span>{' '}<bdi id="eosb-amount" className="calc-amount" dir="ltr" />
              <span className="calc-words">
                <small>المبلغ بالحروف (تفقيط)</small>
                <span id="eosb-tafqeet" />
              </span>
              <dl id="eosb-breakdown" className="calc-breakdown" />
            </output>
            <p id="eosb-boundary" className="calc-note calc-note-amber" hidden>
              <span lang="ar" /><br /><span lang="en" dir="ltr" />
            </p>
            <p id="eosb-disclaimer" className="calc-note" hidden>
              <span lang="ar" /><br /><span lang="en" dir="ltr" />
            </p>
            <div className="calc-actions">
              <button type="button" id="eosb-handoff" className="button primary calc-handoff" data-starter-handoff hidden>حمّلها في مخالصة نهاية خدمة <bdi dir="ltr">PDF</bdi></button>
              <button type="button" className="button secondary" data-starter-csv hidden>نزّل صف النتيجة بصيغة CSV</button>
            </div>
          </form>

          <aside className="calc-side" aria-labelledby="eosb-rules-heading">
            <h2 id="eosb-rules-heading">كيف يُبنى التقدير؟</h2>
            <ol className="calc-rules">
              <li><b>السنوات الخمس الأولى</b><span>أجر نصف شهر عن كل سنة.</span></li>
              <li><b>ما بعد السنة الخامسة</b><span>أجر شهر كامل عن كل سنة.</span></li>
              <li><b>عند الاستقالة</b><span>لا مكافأة قبل إتمام سنتين، والثلث من سنتين وحتى تمام خمس سنوات، والثلثان بعد تجاوز خمس سنوات وقبل إتمام عشر سنوات، والمكافأة كاملة عند إتمام عشر سنوات فأكثر.</span></li>
            </ol>
            <div className="calc-side-box">
              <h3>من النتيجة إلى مخالصة {ltr('PDF')}</h3>
              <p>زر المخالصة ينقل صف النتيجة إلى قالب «مخالصة نهاية خدمة» ثنائي اللغة مع حقل {ltr('{{Tafqeet}}')}، فتراجع الحقول وتنزّل الملف من متصفحك.</p>
              <a className="button secondary calc-side-link" href={workbench + menaStarterHash('eosb-settlement')}>جرّب المخالصة بعينة اصطناعية</a>
            </div>
          </aside>
        </div>

        <ul className="bidi-trust-strip" role="list">
          <li>
            <strong>{ltr("connect-src 'none'")}</strong>
            <span>يبقى الأجر والتواريخ داخل جهازك؛ لا تُرسل الصفحة أي بيانات إلى خادم.</span>
          </li>
          <li>
            <strong>{ltr('{{Tafqeet}}')} · {ltr('SAR')}</strong>
            <span>يُكتب المبلغ التقديري بالحروف العربية بالهللات، جاهزًا لحقل المخالصة.</span>
          </li>
          <li>
            <strong>المادتان {ltr('84')} و{ltr('85')}</strong>
            <span>تقدير مبني على نصوص نظام العمل السعودي، مع تنبيه صريح عند حالة الخمس سنوات بالضبط.</span>
          </li>
        </ul>

        <section className="bidi-faq-section" aria-labelledby="eosb-faq">
          <div className="bidi-section-head">
            <p className="editorial-eyebrow">إجابات مباشرة وشفافة</p>
            <h2 id="eosb-faq">أسئلة شائعة</h2>
          </div>
          <dl className="bidi-faq-grid">{eosbLanding.faq.map(([question, answer]) => <div className="bidi-faq-item" key={question}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl>
        </section>

        <nav className="bidi-related-nav" aria-label="روابط ArabiForm">
          <p className="bidi-related-title">أدوات وقوالب عربية متصلة:</p>
          <ul>
            <li><a href={workbench}>مساحة عمل تعبئة نماذج PDF</a></li>
            <li><a href={href(companionPaths.hijri)}>محول التاريخ الهجري والميلادي</a></li>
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
