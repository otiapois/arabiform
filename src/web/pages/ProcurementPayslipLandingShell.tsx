import { workbenchPaths } from '../bidi-preflight-route';
import { companionPaths, menaStarterHash } from '../mena-routes';

export const procurementPayrollLanding = {
  path: companionPaths.procurementPayroll,
  lang: 'ar',
  title: 'قالب أمر شراء وكشف راتب عربي PDF | ArabiForm',
  description: 'افتح قالب أمر شراء أو كشف راتب ثنائي اللغة مع بيانات CSV اصطناعية. عاين التفقيط والتاريخ الهجري، وصدّر ملفات PDF داخل المتصفح.',
  heading: 'قوالب أمر شراء وكشف راتب بصيغة PDF',
  faq: [
    ['هل يظل رقم أمر الشراء كما كتبته؟', 'نعم، عند حفظ الرقم كنص في الجدول، يبقى مثل PO-00123 عند التعبئة.'],
    ['كيف تُعرض مبالغ كشف الراتب والتاريخ؟', 'يشمل المثال الراتب الأساسي وبدلي السكن والنقل والتأمينات والاستقطاعات. يُفَقَّط صافي الراتب من عمود المبلغ والعملة، ويُشتق التاريخ الهجري الحسابي من التاريخ الميلادي. راجع الصافي والتاريخ قبل اعتماد الكشف.'],
    ['هل تُرفع بيانات الرواتب أو المشتريات؟', 'يمكن تشغيل القالب بعينة اصطناعية أو استخدام جدولك. يقرأ المتصفح الملفات ويُنشئ ملفات PDF محليًا.'],
  ],
} as const;

const ltr = (value: string) => <bdi dir="ltr" className="ltr-token">{value}</bdi>;

export function ProcurementPayslipLandingShell({ href }: { href: (path: string) => string }) {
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

      <main className="shell mena-landing-main a11-landing a11-procure">
        <section className="mena-hero a11-hero" aria-labelledby="procurement-payroll-heading">
          <div className="mena-hero-copy">
            <p className="editorial-eyebrow">قوالب {ltr('A4')} ثنائية اللغة · {ltr('0 B')} جافاسكربت في الصفحة · معالجة محلية</p>
            <h1 id="procurement-payroll-heading">{procurementPayrollLanding.heading}</h1>
            <p className="mena-hero-summary">{procurementPayrollLanding.description}</p>
          </div>
        </section>

        <div className="a11-compare">
          <section className="a11-compare-card" data-group="finance" aria-labelledby="purchase-order-heading">
            <div className="mena-doc-thumb a11-thumb" aria-hidden="true">
              <div className="mena-doc-thumb-top">
                <bdi dir="ltr" className="mena-doc-code ltr-token">PO-00123</bdi>
                <span className="a11-thumb-tag">مشتريات · {ltr('A4')}</span>
              </div>
              <div className="mena-doc-table">
                <span className="mena-doc-th" /><span className="mena-doc-th" /><span className="mena-doc-th" />
                <span /><span /><span />
                <span /><span /><span />
              </div>
            </div>

            <div className="a11-compare-head">
              <h2 id="purchase-order-heading">أمر شراء ثنائي اللغة</h2>
              <p>بيانات المورد وجدول البنود والكميات وتفقيط الإجمالي، مع حفظ رقم الأمر مثل {ltr('PO-00123')}.</p>
            </div>

            <dl className="a11-spec">
              <div><dt>رقم الأمر</dt><dd>{ltr('PO-00123')}</dd></div>
              <div><dt>الإجمالي</dt><dd>{ltr('{{Tafqeet}}')} · {ltr('SAR / KWD')}</dd></div>
              <div><dt>الأعمدة</dt><dd>المورّد · الأصناف · الكميات · العملة</dd></div>
            </dl>

            <a className="button primary a11-cta" href={workbench + menaStarterHash('purchase-order')}>افتح أمر الشراء مع عينة اصطناعية</a>
          </section>

          <section className="a11-compare-card" data-group="hr" aria-labelledby="salary-payslip-heading">
            <div className="mena-doc-thumb a11-thumb" aria-hidden="true">
              <div className="mena-doc-thumb-top">
                <bdi dir="ltr" className="mena-doc-code ltr-token">PS-00123</bdi>
                <span className="a11-thumb-tag">رواتب · {ltr('A4')}</span>
              </div>
              <div className="mena-doc-lines">
                <div className="mena-doc-amount">
                  <span className="mena-doc-amount-figure" />
                  <span className="mena-doc-stamp" />
                </div>
                <span className="mena-doc-line mena-doc-line-accent" />
                <span className="mena-doc-line mena-doc-line-short" />
              </div>
            </div>

            <div className="a11-compare-head">
              <h2 id="salary-payslip-heading">كشف راتب ثنائي اللغة</h2>
              <p>مفردات مرتب تشمل البدلات والتأمينات والاستقطاعات والصافي، مع تفقيط الصافي وحساب التاريخ الهجري لكل صف.</p>
            </div>

            <dl className="a11-spec">
              <div><dt>الصافي</dt><dd>{ltr('{{Tafqeet}}')} · {ltr('SAR / OMR')}</dd></div>
              <div><dt>التاريخ</dt><dd>{ltr('{{HijriDate}}')} · {ltr('PS-00123')}</dd></div>
              <div><dt>التأمينات</dt><dd>خصم التأمينات · الاستقطاعات الأخرى</dd></div>
            </dl>

            <a className="button primary a11-cta" href={workbench + menaStarterHash('salary-payslip')}>افتح كشف الراتب مع عينة اصطناعية</a>
          </section>
        </div>

        <section className="bidi-faq-section a11-faq" aria-labelledby="procurement-payroll-faq">
          <div className="bidi-section-head">
            <p className="editorial-eyebrow">إجابات مباشرة وشفافة</p>
            <h2 id="procurement-payroll-faq">أسئلة شائعة</h2>
          </div>
          <dl className="a11-faq-list">{procurementPayrollLanding.faq.map(([question, answer]) => <div key={question}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl>
        </section>

        <nav className="a11-nav" aria-label="أدوات ArabiForm">
          <ul>
            <li><a href={workbench}>مساحة عمل تعبئة ملفات PDF</a></li>
            <li><a href={href(companionPaths.nitaqat)}>حاسبة نسبة التوطين التقديرية</a></li>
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
