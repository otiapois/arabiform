import { workbenchPaths } from '../bidi-preflight-route';
import { companionPaths, menaStarterHash } from '../mena-routes';
import { LandingFaqList } from './LandingFaqList';

export const procurementPayrollLanding = {
  path: companionPaths.procurementPayroll,
  lang: 'ar',
  title: 'نموذج أمر شراء PDF عربي ونموذج كشف راتب PDF عربي إنجليزي | ArabiForm',
  description: 'جرّب نموذج أمر شراء PDF عربي أو نموذج كشف راتب PDF عربي إنجليزي مع عينات اصطناعية. عاين التفقيط والتاريخ الهجري وصدّر الملف محليًا.',
  heading: 'نموذج أمر شراء PDF عربي وكشف راتب PDF عربي إنجليزي',
  faq: [
    ['هل يظل رقم أمر الشراء كما كتبته؟', 'نعم، احفظ رقم الأمر كنص في الجدول ليبقى كما أدخلته عند التعبئة، بما في ذلك الأصفار البادئة.'],
    ['كيف تُعرض مبالغ كشف الراتب والتاريخ؟', 'يُحسب الصافي من المستحقات والخصومات المدخلة ويُكتب بالحروف حسب العملة. يُشتق التاريخ الهجري الحسابي من التاريخ الميلادي وقد يختلف يومًا بالزيادة أو النقصان بحسب رؤية الهلال.'],
    ['هل تحسب الأداة اشتراكات التأمينات؟', 'أدخل مبلغ خصم التأمينات من سجل رواتبك المعتمد. تطرح الأداة المبلغ المدخل عند حساب الصافي.'],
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
              <p>من صف المورّد والبنود والكميات إلى ملف {ltr('PDF')} بتفقيط تلقائي، وتشكيل الحروف العربية عبر {ltr('HarfBuzz')}، وفحص هوامش الطباعة.</p>
            </div>

            <dl className="a11-spec">
              <div><dt>من الجدول</dt><dd>{ltr('PO-00123')} · {ltr('1250.50 SAR')}</dd></div>
              <div><dt>في ملف {ltr('PDF')}</dt><dd>يبقى رقم الأمر كما هو ويُكتب الإجمالي بالحروف في {ltr('{{Tafqeet}}')}.</dd></div>
              <div><dt>ثلاث منازل</dt><dd>{ltr('PO-00007')} · {ltr('23.015 KWD')}</dd></div>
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
              <p>من صفّ الرواتب إلى كشف يحسب الصافي ويفقّطه ويحوّل التاريخ الميلادي إلى التاريخ الهجري الحسابي.</p>
            </div>

            <dl className="a11-spec">
              <div><dt>من الجدول</dt><dd>{ltr('PS-00123')} · الرقم الوظيفي {ltr('00123')}</dd></div>
              <div><dt>المستحقات</dt><dd>أساسي {ltr('6000.00')} + سكن {ltr('1500.00')} + نقل {ltr('500.00')}</dd></div>
              <div><dt>الخصومات</dt><dd>تأمينات تُدخلها {ltr('585.25')} + خصومات أخرى {ltr('14.75')}</dd></div>
              <div><dt>الصافي</dt><dd>{ltr('7400.00 SAR')} بعد طرح الخصومات · {ltr('{{Tafqeet}}')}</dd></div>
              <div><dt>التاريخ</dt><dd>{ltr('2024-03-11')} يصبح <bdi dir="rtl">١ رمضان ١٤٤٥ هـ</bdi> في {ltr('{{HijriDate}}')}. قد يختلف {ltr('±1')} يوم بحسب رؤية الهلال.</dd></div>
            </dl>

            <a className="button primary a11-cta" href={workbench + menaStarterHash('salary-payslip')}>افتح كشف الراتب مع عينة اصطناعية</a>
          </section>
        </div>

        <section className="bidi-faq-section a11-faq" aria-labelledby="procurement-payroll-faq">
          <div className="bidi-section-head">
            <p className="editorial-eyebrow">إجابات مباشرة وشفافة</p>
            <h2 id="procurement-payroll-faq">أسئلة شائعة</h2>
          </div>
          <LandingFaqList faq={procurementPayrollLanding.faq} microdataLanguage="ar" className="a11-faq-list" itemClassName="" />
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
