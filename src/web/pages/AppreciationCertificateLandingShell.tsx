import { LandingFaqList } from './LandingFaqList';

export const appreciationCertificateLanding = {
  path: '/ar/arabic-appreciation-certificate-pdf',
  lang: 'ar',
  hreflang: { ar: '/ar/arabic-appreciation-certificate-pdf' },
  title: 'نموذج شهادة شكر وتقدير PDF بالعربية | ArabiForm',
  description: 'أنشئ شهادة شكر وتقدير PDF بالعربية، أو خصّص دفعة شهادات من جدول CSV أو Excel. تُعالَج الأسماء والملفات داخل متصفحك.',
  heading: 'نموذج شهادة شكر وتقدير PDF بالعربية',
  faq: [
    ['كيف أعدّ شهادة شكر وتقدير واحدة؟', 'افتح القالب وعدّل اسم المكرَّم والجهة المانحة وسبب التكريم والتاريخ. راجع المعاينة ثم نزّل الشهادة بصيغة PDF.'],
    ['هل يمكن إصدار شهادات لعدة أسماء دفعة واحدة؟', 'افتح وضع الدفعة وجرّب العينة الاصطناعية أو اختر جدول CSV أو Excel من جهازك. طابق الأعمدة مع حقول الشهادة، وراجع الصفوف قبل تنزيل ملفات PDF في أرشيف ZIP.'],
    ['أين تُعالَج الأسماء والملفات؟', 'يعالج متصفحك القالب والجدول وينشئ ملفات PDF على جهازك من دون رفعها إلى خادم.'],
  ],
} as const;

export function AppreciationCertificateLandingShell({ href }: { href: (path: string) => string }) {
  const copy = appreciationCertificateLanding;
  const templateUrl = href('/') + '?lang=ar&template=ar-certificate-appreciation';
  return (
    <div className="bidi-landing-page">
      <header className="site-header bidi-header">
        <div className="shell header-inner bidi-header-inner">
          <a className="brand" href={href('/')}>ArabiForm</a>
          <p className="privacy-badge bidi-header-badge">تبقى الملفات على جهازك</p>
        </div>
      </header>

      <main className="shell mena-landing-main">
        <section className="mena-hero mena-hero-single" aria-labelledby="appreciation-certificate-heading">
          <div className="mena-hero-copy">
            <h1 id="appreciation-certificate-heading">{copy.heading}</h1>
            <p className="mena-hero-summary">{copy.description}</p>
            <div className="mena-hero-actions">
              <a className="button primary mena-primary-launch" href={templateUrl}>افتح قالب الشهادة</a>
              <a className="button secondary" href={templateUrl + '&tab=batch'}>أنشئ دفعة شهادات من جدول</a>
            </div>
          </div>
        </section>

        <section className="bidi-checks" aria-labelledby="appreciation-certificate-workflow">
          <div className="bidi-section-head">
            <h2 id="appreciation-certificate-workflow">خصّص الشهادة قبل تنزيلها</h2>
          </div>
          <div className="bidi-checks-grid">
            <article className="bidi-check-card">
              <h3>شهادة لفرد واحد</h3>
              <p>ابدأ بعينة اصطناعية، ثم أدخل الاسم والجهة المانحة وسبب التكريم والتاريخ. يمكنك إضافة رقم الشهادة أو ساعات التدريب أو صفة الموقّع.</p>
            </article>
            <article className="bidi-check-card">
              <h3>شهادة لكل صف في جدول الأسماء</h3>
              <p>طابق أعمدة الجدول مع حقول القالب وراجع المعاينة. يُحفظ رقم الشهادة مثل <bdi dir="ltr">00123</bdi> بأصفاره البادئة إذا كان مخزّنًا كنص.</p>
            </article>
          </div>
        </section>

        <section className="bidi-faq-section" aria-labelledby="appreciation-certificate-faq">
          <div className="bidi-section-head">
            <h2 id="appreciation-certificate-faq">أسئلة شائعة</h2>
          </div>
          <LandingFaqList faq={copy.faq} microdataLanguage="ar" />
        </section>

        <nav className="bidi-related-nav" aria-label="أدلة ArabiForm">
          <ul>
            <li><a href={href('/ar/pdf-mail-merge')}>دليل دمج بيانات الجداول في نماذج PDF</a></li>
            <li><a href={href('/ar/arabic-pdf-bidi-preflight')}>دليل فحص اتجاه النص العربي والطباعة</a></li>
          </ul>
        </nav>
      </main>
    </div>
  );
}
