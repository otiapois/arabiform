import { bidiPreflightDemoHash, bidiPreflightPaths, workbenchPaths } from '../bidi-preflight-route';
import { CompetitorProofCard } from '../components/CompetitorProofCard';

export const bidiPreflightLandings = {
  en: {
    path: bidiPreflightPaths.en,
    lang: 'en',
    title: 'Arabic PDF BiDi and Print Preflight | ArabiForm',
    description: 'Check the direction of Arabic text mixed with English and numbers, plus PDF page boxes and print clearance. Try the browser-local synthetic stress sample.',
    heading: 'Arabic PDF BiDi and print preflight',
    summary: 'Check how Arabic text reads beside English and numbers, and inspect page margins before printing.',
    demo: 'Try the synthetic mixed-BiDi stress sample',
    guide: 'What the preflight checks',
    paragraphs: [
      'The text check flags mixed-direction patterns in the roster, including numbers next to punctuation and hidden direction marks. Review each finding in context before applying the available corrections.',
      'The print check shows the page boxes, safe margin and font information. Use the synthetic PDF and roster to see the checks and the rendered PDF in your browser.',
    ],
    faq: [
      ['Does this check Arabic spelling?', 'The text check reports direction and rendering risks. Review the spelling and intended reading order separately.'],
      ['Do I need to upload my PDF or roster?', 'The workbench reads the files you select and performs the checks in your browser. The synthetic sample opens with fictional data.'],
      ['Will SKUs, prices, and leading-zero IDs stay readable beside Arabic?', 'Yes. Pre-flight spots unsafe direction jumps around tokens like XG-120, 299.50 SAR, and 00123 so you can apply one-click safe isolation before exporting.'],
      ['Does ArabiForm require Adobe Acrobat or a paid subscription?', 'No. The browser-local workbench runs in your browser at $0 with no server uploads, no Adobe Acrobat license, and no forced recurring subscription.'],
    ],
    guideLink: 'Fill Arabic PDF forms with a roster',
    otherLanguage: 'العربية',
  },
  ar: {
    path: bidiPreflightPaths.ar,
    lang: 'ar',
    title: 'فحص اتجاه النص العربي والطباعة في PDF | ArabiForm',
    description: 'افحص اتجاه النص العربي عند مزجه بالإنجليزية والأرقام، وراجع حدود صفحات PDF وهوامش الطباعة. جرّب العينة الاصطناعية داخل متصفحك.',
    heading: 'فحص اتجاه النص العربي والطباعة في ملفات PDF',
    summary: 'تحقّق من ترتيب النص العربي إلى جانب الإنجليزية والأرقام، وراجع هوامش الصفحات قبل الطباعة.',
    demo: 'جرّب العينة الاصطناعية لاختبار النص المختلط الاتجاه',
    guide: 'ما الذي يشمله الفحص؟',
    paragraphs: [
      'يرصد فحص النص أنماطًا قد تربك ترتيب القراءة في الجدول، مثل الأرقام المجاورة لعلامات الترقيم ومحارف الاتجاه المخفية. راجع كل ملاحظة في سياقها قبل تطبيق التصحيحات المتاحة.',
      'يعرض فحص الطباعة حدود الصفحات والهامش الآمن ومعلومات الخطوط. استخدم ملف PDF والجدول الاصطناعيين لتجربة الفحص ومعاينة الملف داخل متصفحك.',
    ],
    faq: [
      ['هل يدقّق الفحص الإملاء العربي؟', 'يعرض فحص النص مشكلات الاتجاه والعرض المحتملة. راجع الإملاء وترتيب القراءة المقصود على حدة.'],
      ['هل أحتاج إلى رفع ملف PDF أو جدول البيانات؟', 'تقرأ واجهة العمل الملفات التي تختارها وتجري الفحص داخل متصفحك. وتفتح العينة الاصطناعية ببيانات خيالية.'],
      ['هل تبقى رموز المنتجات والأسعار والأصفار البادئة سليمة بجانب العربية؟', 'نعم. يكشف الفحص تعارض الاتجاه حول رموز مثل XG-120 و299.50 SAR و00123، ويتيح إصلاح المشكلات الآمنة بنقرة واحدة قبل التصدير.'],
      ['هل يتطلب ArabiForm برنامج Adobe Acrobat أو اشتراكًا شهريًا إجباريًا؟', 'لا. تعمل مساحة العمل بالكامل داخل المتصفح مجانًا دون رفع ملفاتك ودون الحاجة إلى ترخيص Adobe Acrobat.'],
    ],
    guideLink: 'دمج بيانات الجداول في ملفات PDF',
    otherLanguage: 'English',
  },
} as const;

const ltr = (value: string) => <bdi dir="ltr" className="ltr-token">{value}</bdi>;

export function BidiPreflightLandingShell({ locale, href }: {
  locale: keyof typeof bidiPreflightLandings;
  href: (path: string) => string;
}) {
  const copy = bidiPreflightLandings[locale];
  const arabic = locale === 'ar';
  const other = arabic ? 'en' : 'ar';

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
            <span>
              {arabic ? (
                <>يعمل محليًا بالكامل · {ltr("connect-src 'none'")}</>
              ) : (
                <>100% Browser-Local · {ltr("connect-src 'none'")}</>
              )}
            </span>
          </div>
        </div>
      </header>

      <main className="shell bidi-main">
        <section className="bidi-hero" aria-labelledby="bidi-hero-heading">
          <div className="bidi-hero-copy">
            <p className="editorial-eyebrow">
              {arabic
                ? 'فحص اتجاه النص العربي وسلامة الطباعة · بدون رفع ملفات'
                : 'Arabic BiDi & Print Pre-Flight · Zero Server Uploads'}
            </p>
            <h1 id="bidi-hero-heading">{copy.heading}</h1>
            <p className="bidi-hero-summary">{copy.summary}</p>
            <p className="bidi-hero-detail">
              {arabic ? (
                <>
                  اكتشف انقلاب ترتيب الرموز مثل {ltr('XG-120')} و{ltr('299.50 SAR')} والأصفار
                  البادئة {ltr('00123')}، وتأكّد من عدم قصّ الحروف العربية أو تجاوز هوامش القصّ قبل
                  إرسال أي دفعة إلى الطباعة أو العملاء.
                </>
              ) : (
                <>
                  Catch flipped tokens like {ltr('XG-120')}, {ltr('299.50 SAR')}, and leading-zero
                  IDs ({ltr('00123')}), inspect clipped Arabic descenders, and verify safe print
                  margins before sending a single PDF to print or clients.
                </>
              )}
            </p>
            <div className="bidi-hero-actions">
              <a
                className="button primary bidi-launch-cta"
                href={href(workbenchPaths[locale]) + bidiPreflightDemoHash}
                data-testid="bidi-launch-demo"
              >
                {copy.demo}
              </a>
              <a
                className="button secondary"
                href={href(arabic ? workbenchPaths.ar : '/arabic-pdf-form-filler')}
              >
                {copy.guideLink}
              </a>
              <a
                className="button secondary bidi-locale-switch"
                href={href(bidiPreflightPaths[other])}
                lang={other}
              >
                {copy.otherLanguage}
              </a>
            </div>
            <p className="bidi-live-note" role="status">
              {arabic
                ? 'صفحة الدليل ثابتة بالكامل بدون جافاسكربت تشغيل؛ عند الضغط على الزر الأخضر تُفتح العينة الاصطناعية مباشرة داخل متصفحك.'
                : 'Zero client scripts load on this guide page; clicking the primary button launches the interactive browser-local pre-flight demo immediately.'}
            </p>
          </div>

          <aside className="bidi-specimen-card" aria-labelledby="bidi-specimen-title">
            <h2 id="bidi-specimen-title">
              {arabic ? 'نموذج الفحص الفوري للرموز المختلطة' : 'Live Mixed-Token Isolation Check'}
            </h2>
            <div className="bidi-specimen-row bidi-specimen-bad">
              <span className="specimen-tag specimen-tag-bad">
                {arabic ? 'قبل الفحص · خطر انقلاب' : 'Before · Direction drift'}
              </span>
              <p className="specimen-sample">
                {arabic ? (
                  <>فاتورة صنف {ltr('XG-120')} - السعر {ltr('299.50 SAR')} (رقم {ltr('00123')})</>
                ) : (
                  <>Arabic + mixed punctuation around {ltr('XG-120')} / {ltr('299.50 SAR')} / {ltr('00123')}</>
                )}
              </p>
              <small>
                {arabic
                  ? 'محارف اتجاه مخفية أو أرقام مجاورة لعلامات ترقيم قد تعكس قراءة الرمز والسعر.'
                  : 'Hidden RLO marks and neutral punctuation between Arabic and Latin tokens can reorder SKUs and totals.'}
              </small>
            </div>
            <div className="bidi-specimen-row bidi-specimen-good">
              <span className="specimen-tag specimen-tag-good">
                {arabic ? 'بعد التنظيف الآمن · 0 أخطاء' : 'After 1-Click Safe Fix · Verified'}
              </span>
              <p className="specimen-sample">
                {arabic ? (
                  <>رمز المنتج: {ltr('XG-120')} · المبلغ: {ltr('299.50 SAR')} · المعرّف: {ltr('00123')}</>
                ) : (
                  <>
                    <span lang="ar" dir="rtl">رمز المنتج:</span> {ltr('XG-120')} ·{' '}
                    <span lang="ar" dir="rtl">المبلغ:</span> {ltr('299.50 SAR')} ·{' '}
                    <span lang="ar" dir="rtl">المعرّف:</span> {ltr('00123')}
                  </>
                )}
              </p>
              <small>
                {arabic
                  ? 'فحص حدود الحبر عبر HarfBuzz (0 بكسل مقصوص) + فحص هوامش الأمان للطباعة 5 mm.'
                  : 'HarfBuzz ink-bounds check (0 clipped pixels) + 5 mm print safe-zone overlay.'}
              </small>
            </div>
          </aside>
        </section>

        <ul className="bidi-trust-strip" role="list">
          <li>
            <strong>{ltr("connect-src 'none'")}</strong>
            <span>
              {arabic
                ? 'لا تغادر ملفات PDF أو جداول البيانات جهازك أبدًا.'
                : 'Your PDFs and spreadsheets never leave your browser.'}
            </span>
          </li>
          <li>
            <strong>
              {arabic ? <>{ltr('HarfBuzz')} · 0 بكسل مقصوص</> : <>{ltr('HarfBuzz')} · 0 Clipped Pixels</>}
            </strong>
            <span>
              {arabic
                ? 'قياس فعلي لذيول الحروف العربية وعلامات التشكيل داخل كل حقل.'
                : 'Measures real rendered glyphs, descenders, and Tashkeel inside every field.'}
            </span>
          </li>
          <li>
            <strong>{ltr('00123')} · {ltr('XG-120')} · {ltr('299.50 SAR')}</strong>
            <span>
              {arabic
                ? 'يحفظ الأصفار البادئة والرموز اللاتينية والأسعار بجانب العربية.'
                : 'Preserves leading-zero IDs, SKU codes, and prices beside Arabic copy.'}
            </span>
          </li>
        </ul>

        <CompetitorProofCard locale={locale} headingId="bidi-competitor-proof-heading" />

        <section className="bidi-checks" aria-labelledby="bidi-checks-heading">
          <div className="bidi-section-head">
            <p className="editorial-eyebrow">
              {arabic ? 'نطاق الفحص المحلي قبل التصدير' : 'Pre-Export Diagnostic Scope'}
            </p>
            <h2 id="bidi-checks-heading">{copy.guide}</h2>
          </div>
          <div className="bidi-checks-grid">
            <article className="bidi-check-card">
              <span className="bidi-check-index" aria-hidden="true">01</span>
              <h3>
                {arabic
                  ? 'فحص النص ثنائي الاتجاه والرموز المختلطة'
                  : 'Arabic–English BiDi & Token Direction'}
              </h3>
              <p>{copy.paragraphs[0]}</p>
              <div className="bidi-token-row">
                {ltr('XG-120')}
                {ltr('299.50 SAR')}
                {ltr('00123')}
                {ltr('U+202E')}
              </div>
            </article>
            <article className="bidi-check-card">
              <span className="bidi-check-index" aria-hidden="true">02</span>
              <h3>
                {arabic
                  ? 'حدود صفحات PDF وهوامش الطباعة وتضمين الخطوط'
                  : 'PDF Page Boxes, Safe Print Margins & Fonts'}
              </h3>
              <p>{copy.paragraphs[1]}</p>
              <div className="bidi-margin-diagram" aria-hidden="true">
                <span className="margin-bleed">{ltr('BleedBox')}</span>
                <span className="margin-trim">{ltr('TrimBox')}</span>
                <span className="margin-safe">
                  {arabic ? <>منطقة الأمان {ltr('5 mm')}</> : <>{ltr('5 mm')} Safe Zone</>}
                </span>
              </div>
            </article>
          </div>
        </section>

        <section className="bidi-faq-section" aria-labelledby="bidi-faq-heading">
          <div className="bidi-section-head">
            <p className="editorial-eyebrow">
              {arabic ? 'إجابات مباشرة وشفافة' : 'Direct Answers'}
            </p>
            <h2 id="bidi-faq-heading">
              {arabic ? 'أسئلة شائعة' : 'Frequently asked questions'}
            </h2>
          </div>
          <dl className="bidi-faq-grid">
            {copy.faq.map(([question, answer]) => (
              <div className="bidi-faq-item" key={question}>
                <dt>{question}</dt>
                <dd>{answer}</dd>
              </div>
            ))}
          </dl>
        </section>

        <nav
          className="bidi-related-nav"
          aria-label={arabic ? 'روابط مساحة العمل والأدلة ذات الصلة' : 'Related workbench routes and guides'}
        >
          <p className="bidi-related-title">
            {arabic ? 'أدلة ومسارات عمل متصلة:' : 'Explore the local workbench & guides:'}
          </p>
          <ul>
            <li>
              <a href={href(workbenchPaths[locale])}>
                {arabic ? 'افتح مساحة العمل العربية' : 'Open PDF mail merge workbench'}
              </a>
            </li>
            <li>
              <a href={href(arabic ? '/arabic-pdf-form-filler' : '/ar/pdf-mail-merge')} lang={other}>
                {arabic ? 'Arabic PDF form filler (EN)' : 'دمج بيانات الجداول في PDF (AR)'}
              </a>
            </li>
            <li>
              <a href={href('/preserve-leading-zeros-pdf')}>
                {arabic ? 'دليل حفظ الأصفار البادئة (EN)' : 'Preserve leading zeros in PDF IDs'}
              </a>
            </li>
            <li>
              <a href={href('/privacy-and-proof')}>
                {arabic ? 'الخصوصية وإثبات العمل المحلي (EN)' : 'Privacy & connect-src proof'}
              </a>
            </li>
            <li>
              <a href={href(bidiPreflightPaths[other])} lang={other}>
                {copy.otherLanguage}
              </a>
            </li>
          </ul>
        </nav>
      </main>

      <footer className="site-footer bidi-footer">
        <div className="shell footer-inner">
          <span>
            {arabic
              ? 'ArabiForm — معالجة محلية بالكامل داخل المتصفح لملفات PDF العربية.'
              : 'ArabiForm — Browser-local Arabic PDF mail merge and BiDi pre-flight.'}
          </span>
          <p>
            {arabic ? (
              <>صفر عمليات رفع · سياسة {ltr("connect-src 'none'")} · خطوط نوتو مضمّنة محليًا.</>
            ) : (
              <>Zero server uploads · {ltr("connect-src 'none'")} · Bundled OFL Noto fonts.</>
            )}
          </p>
        </div>
      </footer>
    </div>
  );
}
