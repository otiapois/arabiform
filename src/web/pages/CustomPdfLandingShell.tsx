import { LandingFaqList } from './LandingFaqList';

const path = '/ar/arabic-custom-pdf-form-builder/';

export const customPdfLanding = {
  path,
  lang: 'ar',
  hreflang: { ar: path },
  title: 'إنشاء نموذج PDF قابل للتعبئة بالعربية | ArabiForm',
  description: 'أضف حقولًا إلى ملف PDF أو نموذج ممسوح ضوئيًا، ثم عبّئه بالعربية من جدول CSV أو Excel. تبقى الملفات على جهازك.',
  heading: 'إنشاء نموذج PDF قابل للتعبئة بالعربية',
  faq: [
    ['هل يتعرّف ArabiForm على النص في النموذج الممسوح ضوئيًا؟', 'تبقى صورة المسح خلفيةً للصفحة. ضع الحقول القابلة للتعبئة يدويًا فوقها وسمِّها قبل إدخال البيانات. لا تستخدم الأداة التعرّف الضوئي على الحروف (OCR).'],
    ['ما أنواع الملفات المدعومة؟', 'لتعبئة نسخة واحدة بقالب مخصص، اختر ملف PDF أو صورة PNG أو JPG. للتعبئة على دفعات، تحتاج إلى ملف PDF بحقول AcroForm وجدول بصيغة CSV أو XLSX. ملفات XFA وملفات PDF المشفّرة أو الموقّعة خارج نطاق الدعم.'],
    ['هل تُرفع ملفات النموذج أو الجدول إلى خادم؟', 'يقرأ المتصفح الملفات ويجهّز المعاينة والتنزيل على جهازك.'],
  ],
} as const;

export function CustomPdfLandingShell({ href }: { href: (path: string) => string }) {
  const copy = customPdfLanding;
  const workbench = href('/') + '?lang=ar';
  return (
    <div className="bidi-landing-page p2-shell">
      <header className="site-header bidi-header">
        <div className="shell header-inner bidi-header-inner">
          <a className="brand" href={href('/')}>ArabiForm</a>
          <p className="privacy-badge bidi-header-badge">تبقى ملفاتك على جهازك</p>
        </div>
      </header>

      <main className="shell mena-landing-main">
        <section className="mena-hero mena-hero-single" aria-labelledby="custom-pdf-heading">
          <div className="mena-hero-copy">
            <h1 id="custom-pdf-heading">{copy.heading}</h1>
            <p className="mena-hero-summary">{copy.description}</p>
            <div className="mena-hero-actions">
              <a className="button p2-btn-primary mena-primary-launch" href={workbench}>افتح أداة القوالب بالعربية</a>
            </div>
          </div>
        </section>

        <section className="bidi-checks" aria-labelledby="custom-pdf-workflow">
          <div className="bidi-section-head">
            <h2 id="custom-pdf-workflow">تعبئة نسخة واحدة أو دفعة من جدول</h2>
          </div>
          <div className="bidi-checks-grid">
            <article className="bidi-check-card">
              <h3>عبّئ نسخة واحدة</h3>
              <p>افتح «قالب مخصص» واختر ملف PDF أو صورة PNG أو JPG من جهازك. عاين الصفحة وضع الحقول يدويًا إذا كانت مسطّحة. احفظ القالب ثم املأ نسخة واحدة ونزّلها.</p>
            </article>
            <article className="bidi-check-card">
              <h3>جهّز ملف PDF مسطّحًا للتعبئة على دفعات</h3>
              <p>افتح «مساحة العمل المتقدمة الكاملة» من أسفل الصفحة واختر «تصميم الحقول». اختر ملف PDF المسطّح أو الممسوح ضوئيًا، وضع الحقول وسمِّها، ثم اضغط «نزّل قالب AcroForm».</p>
            </article>
            <article className="bidi-check-card">
              <h3>عبّئ القالب من جدول</h3>
              <p>في «دفعة من جدول»، اختر قالب AcroForm الذي نزّلته أو نموذج AcroForm جاهزًا. اختر ملف CSV أو Excel بصيغة XLSX. بعد إضافة الملفين، طابِق أعمدة الجدول مع الحقول وراجع المعاينة قبل تنزيل ملفات PDF.</p>
            </article>
          </div>
        </section>

        <section className="bidi-faq-section" aria-labelledby="custom-pdf-faq">
          <div className="bidi-section-head">
            <h2 id="custom-pdf-faq">أسئلة شائعة</h2>
          </div>
          <LandingFaqList faq={copy.faq} microdataLanguage="ar" />
        </section>

        <nav className="bidi-related-nav" aria-label="أدلة ArabiForm">
          <ul>
            <li><a href={href('/ar/pdf-mail-merge')}>دليل دمج بيانات الجداول في نماذج PDF</a></li>
          </ul>
        </nav>
      </main>
    </div>
  );
}
