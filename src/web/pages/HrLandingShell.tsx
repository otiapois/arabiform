import { bidiPreflightPaths, workbenchPaths } from '../bidi-preflight-route';
import { menaPaths, menaStarterHash } from '../mena-routes';

const samples = [
  ['attendance-sheet', 'سجل الحضور والانصراف الشهري'],
  ['leave-request', 'نموذج طلب إجازة'],
] as const;

export const hrLanding = {
  path: menaPaths.hr,
  lang: 'ar',
  title: 'نموذج حضور وانصراف الموظفين وطلب إجازة PDF | ArabiForm',
  description: 'جرّب سجل الحضور والانصراف الشهري ونموذج طلب إجازة PDF. املأ النموذج ثنائي اللغة من جدول CSV أو Excel داخل المتصفح.',
  heading: 'نموذج حضور وانصراف الموظفين ونموذج طلب إجازة PDF',
  faq: [
    ['ما الذي تتضمنه العينة؟', 'لكل قالب نموذج PDF قابل للتعبئة وجدول CSV اصطناعي بأسماء وأرقام خيالية.'],
    ['هل تبقى الأصفار في أول رقم الموظف؟', 'نعم. يخزّن النموذج رقم الموظف كنص، مثل 00123. إذا سبق أن حذفت الأصفار في Excel، راجع الرقم وأعد إدخاله كنص.'],
  ],
} as const;

const ltr = (value: string) => <bdi dir="ltr" className="ltr-token">{value}</bdi>;

export function HrLandingShell({ href }: { href: (path: string) => string }) {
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

      <main className="shell mena-landing-main" data-mena-landing="hr">
        <section className="mena-hero" aria-labelledby="hr-hero-heading">
          <div className="mena-hero-copy">
            <p className="editorial-eyebrow">
              نماذج الموارد البشرية العربية {ltr('PDF')} · حفظ الأصفار البادئة · معالجة محلية 100%
            </p>
            <h1 id="hr-hero-heading">{hrLanding.heading}</h1>
            <p className="mena-hero-summary">
              قالبان قابلان للتعبئة بالعربية والإنجليزية: سجل حضور وانصراف شهري لـ {ltr('31')} يومًا، ونموذج طلب إجازة رسمي. راجع كل صف داخل المتصفح ثم نزّل ملفات {ltr('PDF')} الجاهزة كحزمة {ltr('ZIP')} أو ملف طباعة واحد.
            </p>
            <div className="mena-hero-actions">
              {samples.map(([id, name], index) => (
                <a
                  key={id}
                  href={href(workbenchPaths.ar) + menaStarterHash(id)}
                  data-testid={'launch-mena-' + id}
                  className={index === 0 ? 'button primary mena-primary-launch' : 'button secondary'}
                >
                  جرّب {name} (عينة اصطناعية)
                </a>
              ))}
            </div>
            <p className="bidi-live-note" role="status">
              صفحة الدليل خالية من أي سكربتات تشغيل؛ عند النقر تُحمَّل عينة {ltr('PDF')} وجدول{' '}
              {ltr('CSV')} الاصطناعيان مباشرة داخل متصفحك دون رفع أي ملف.
            </p>
          </div>

          <aside className="mena-specimen-panel" aria-labelledby="hr-specimen-heading">
            <div className="mena-specimen-head">
              <strong id="hr-specimen-heading">معاينة حقول نماذج الموارد البشرية</strong>
              {ltr('ATT-31 · LV-001 · A4')}
            </div>
            <dl className="mena-specimen-fields">
              <div className="mena-specimen-field">
                <dt>رقم الموظف (نص حرفي)</dt>
                <dd>{ltr('00123')} · {ltr('00007')}</dd>
              </div>
              <div className="mena-specimen-field">
                <dt>رقم الإقامة / الهوية</dt>
                <dd>{ltr('0001234567')}</dd>
              </div>
              <div className="mena-specimen-field">
                <dt>جدول الحضور الشهري</dt>
                <dd>{ltr('31 Days')} · {ltr('08:00 – 17:00')}</dd>
              </div>
              <div className="mena-specimen-field">
                <dt>تفاصيل طلب الإجازة</dt>
                <dd>{ltr('2026-12-06 → 2026-12-08')} (3 أيام)</dd>
              </div>
            </dl>
            <div className="mena-specimen-tafqeet">
              <small>حفظ الأصفار البادئة والتشكيل العربي</small>
              <strong>تُكتب أرقام الموظفين والإقامات كما هي كنص مع فحص حدود الحروف العربية دون قصّ.</strong>
            </div>
          </aside>
        </section>

        <ul className="bidi-trust-strip" role="list">
          <li>
            <strong>{ltr("connect-src 'none'")}</strong>
            <span>تبقى بيانات الموظفين وأرقام الإقامات وجداول الرواتب داخل جهازك دون رفع لأي خادم.</span>
          </li>
          <li>
            <strong>{ltr('00123')} · {ltr('0001234567')}</strong>
            <span>حفظ دقيق للأصفار البادئة لرقم الموظف ورقم الهوية دون تحويل رقمي يفقد الخانات الأولى.</span>
          </li>
          <li>
            <strong>{ltr('Web Worker')} · {ltr('0')} بكسل مقصوص</strong>
            <span>تصدير دفعات الموظفين في الخلفية مع شريط تقدم وإلغاء فوري وخطوط نوتو عربية مضمّنة.</span>
          </li>
        </ul>

        <section className="bidi-checks" aria-labelledby="hr-workflow-heading">
          <div className="bidi-section-head">
            <p className="editorial-eyebrow">تعبئة دفعات الموظفين من CSV وExcel</p>
            <h2 id="hr-workflow-heading">قالبان جاهزان للاستخدام المباشر في قسم الموارد البشرية</h2>
          </div>
          <div className="bidi-checks-grid">
            <article className="bidi-check-card">
              <span className="bidi-check-index" aria-hidden="true">01</span>
              <h3>سجل الحضور والانصراف الشهري ({ltr('31')} يومًا)</h3>
              <p>
                يعبّئ أوقات الدخول والخروج وحالة اليوم لكل موظف من جدول واحد، مع إبقاء خانات اليوم {ltr('31')} فارغة تلقائيًا في الأشهر ذات الثلاثين يومًا.
              </p>
            </article>
            <article className="bidi-check-card">
              <span className="bidi-check-index" aria-hidden="true">02</span>
              <h3>نموذج طلب إجازة رسمي ثنائي اللغة</h3>
              <p>
                يجمع اسم الموظف ورقمه الوظيفي ورقم الإقامة وتواريخ الإجازة وسببها في صفحة {ltr('A4')} منظمة قابلة للتعديل أو الطباعة الفورية.
              </p>
            </article>
          </div>
        </section>

        <section className="bidi-faq-section" aria-labelledby="hr-faq">
          <div className="bidi-section-head">
            <p className="editorial-eyebrow">إجابات مباشرة وشفافة</p>
            <h2 id="hr-faq">أسئلة شائعة</h2>
          </div>
          <dl className="bidi-faq-grid">
            {hrLanding.faq.map(([question, answer]) => (
              <div className="bidi-faq-item" key={question}>
                <dt>{question}</dt>
                <dd>{answer}</dd>
              </div>
            ))}
          </dl>
        </section>

        <nav className="bidi-related-nav" aria-label="روابط ArabiForm">
          <p className="bidi-related-title">أدلة وقوالب عربية متصلة:</p>
          <ul>
            <li><a href={href(workbenchPaths.ar)}>افتح مساحة العمل بالعربية</a></li>
            <li><a href={href(menaPaths.receipt)}>دليل سند القبض والصرف</a></li>
            <li><a href={href(menaPaths.invoice)}>دليل الفاتورة وعرض السعر</a></li>
            <li><a href={href(menaPaths.tafqeet)}>تفقيط الأرقام بالريال وعملات الخليج</a></li>
            <li><a href={href(bidiPreflightPaths.ar)}>فحص اتجاه النص العربي والطباعة</a></li>
            <li><a href={href('/preserve-leading-zeros-pdf')}>دليل حفظ الأصفار البادئة (EN)</a></li>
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
