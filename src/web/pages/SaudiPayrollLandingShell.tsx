import { LandingFaqList } from './LandingFaqList';

const gosiReference = 'https://beta.gosi.gov.sa/en/news/0026062025';
const payrollPath = '/ar/saudi-payroll-gosi-payslip-pdf';

export const saudiPayrollLanding = {
  path: payrollPath,
  lang: 'ar',
  hreflang: { ar: payrollPath },
  title: 'كشف راتب سعودي PDF | تقدير التأمينات وفحص حماية الأجور | ArabiForm',
  description: 'أنشئ كشف راتب سعودي بصيغة PDF مع تقدير توضيحي للتأمينات وفحص محلي لصيغة بيانات حماية الأجور وحساب الصافي.',
  heading: 'كشف راتب سعودي PDF مع تقدير التأمينات',
  faq: [
    ['لمن يصلح تقدير التأمينات؟', 'التقدير توضيحي لفئة المشتركين الخاضعين للنظام السابق. تختلف النسب الرسمية بحسب فئة المشترك والنظام الذي يخضع له. تحقّق من النسبة المطبقة على الموظف لدى التأمينات الاجتماعية قبل اعتماد الراتب.'],
    ['ماذا يفحص التدقيق المحلي لبيانات حماية الأجور؟', 'يفحص المتصفح صيغة بيانات الهوية والآيبان السعودي، ويطابق صافي الراتب المدخل مع مجموع المستحقات بعد طرح الخصومات. راجع البيانات مع سجلاتك قبل اعتمادها.'],
    ['هل يرسل ArabiForm البيانات إلى منصة مُدد؟', 'يقتصر العمل على الفحص المحلي وإنشاء ملف PDF على جهازك. ArabiForm غير معتمد من التأمينات الاجتماعية أو منصة مُدد، ولا يرسل ملفًا إلى برنامج حماية الأجور.'],
  ],
} as const;

export function SaudiPayrollLandingShell({ href }: { href: (path: string) => string }) {
  const copy = saudiPayrollLanding;
  return (
    <div className="bidi-landing-page">
      <header className="site-header bidi-header">
        <div className="shell header-inner bidi-header-inner">
          <a className="brand" href={href('/')}>ArabiForm</a>
          <p className="privacy-badge bidi-header-badge">تبقى بيانات الرواتب على جهازك</p>
        </div>
      </header>

      <main className="shell mena-landing-main">
        <section className="mena-hero mena-hero-single" aria-labelledby="saudi-payroll-heading">
          <div className="mena-hero-copy">
            <h1 id="saudi-payroll-heading">{copy.heading}</h1>
            <p className="mena-hero-summary">{copy.description}</p>
            <div className="mena-hero-actions">
              <a className="button primary mena-primary-launch" href={href('/') + '?lang=ar&template=ar-payslip'}>افتح قالب كشف الراتب</a>
            </div>
          </div>
        </section>

        <section className="bidi-checks" aria-labelledby="saudi-payroll-workflow">
          <div className="bidi-section-head">
            <h2 id="saudi-payroll-workflow">راجع بيانات الراتب قبل تنزيل الكشف</h2>
          </div>
          <div className="bidi-checks-grid">
            <article className="bidi-check-card">
              <h3>تقدير اشتراك التأمينات الاجتماعية <bdi dir="ltr">(GOSI)</bdi></h3>
              <p>يعطي القالب تقديرًا توضيحيًا لحصتي الموظف وصاحب العمل وفق مثال لفئة المشتركين في النظام السابق. تدرّجت نسب الاشتراك لفئة الداخلين الجدد إلى سوق العمل. <a href={gosiReference}>إعلان التأمينات الاجتماعية عن تطبيق النظام الجديد (بالإنجليزية)</a>.</p>
            </article>
            <article className="bidi-check-card">
              <h3>فحص بيانات حماية الأجور <bdi dir="ltr">(WPS)</bdi></h3>
              <p>راجِع صيغة الهوية والآيبان السعودي، وتحقّق من معادلة الصافي بالهللة. يعمل الفحص في متصفحك قبل تنزيل كشف الراتب.</p>
            </article>
          </div>
        </section>

        <section className="bidi-faq-section" aria-labelledby="saudi-payroll-faq">
          <div className="bidi-section-head">
            <h2 id="saudi-payroll-faq">أسئلة شائعة</h2>
          </div>
          <LandingFaqList faq={copy.faq} microdataLanguage="ar" />
        </section>

        <nav className="bidi-related-nav" aria-label="أدلة ArabiForm">
          <ul>
            <li><a href={href('/ar/arabic-purchase-order-payslip-pdf')}>قوالب أمر شراء وكشف راتب ثنائي اللغة</a></li>
            <li><a href={href('/ar/pdf-mail-merge')}>دليل دمج بيانات الجداول في نماذج PDF</a></li>
          </ul>
        </nav>
      </main>
    </div>
  );
}
