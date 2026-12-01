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
    ['ما أنواع الملفات المدعومة؟', 'يمكنك اختيار ملف PDF بحقول تفاعلية من نوع AcroForm أو ملف PDF مسطّح أو صورة PNG أو JPG. ملفات XFA وملفات PDF المشفّرة أو الموقّعة خارج نطاق الدعم.'],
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
            <h2 id="custom-pdf-workflow">من الملف الأصلي إلى دفعة جاهزة للتنزيل</h2>
          </div>
          <div className="bidi-checks-grid">
            <article className="bidi-check-card">
              <h3>اختر الملف</h3>
              <p>افتح «قالب مخصص» واختر ملف PDF أو صورة PNG أو JPG من جهازك. إذا كان ملف PDF يحتوي على حقول تفاعلية مدعومة، تظهر الحقول في المعاينة لتسميتها.</p>
            </article>
            <article className="bidi-check-card">
              <h3>ضع الحقول وسمِّها</h3>
              <p>في النموذج المسطّح أو الممسوح ضوئيًا، ضع الحقول فوق الأماكن التي تريد تعبئتها. سمِّ كل حقل باسم واضح مثل «اسم الموظف»، ثم احفظ القالب المخصص.</p>
            </article>
            <article className="bidi-check-card">
              <h3>عبّئ القالب من جدول</h3>
              <p>افتح «دفعة من جدول» واختر ملف CSV أو Excel بصيغة XLSX. طابِق أعمدة الجدول مع الحقول، وراجع المعاينة قبل تنزيل ملفات PDF.</p>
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
