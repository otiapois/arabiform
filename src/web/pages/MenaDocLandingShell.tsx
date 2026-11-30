import type { ReactNode } from 'react';
import { bidiPreflightPaths, workbenchPaths } from '../bidi-preflight-route';
import { starterCopy } from '../components/StarterGallerySlot';
import { menaPaths, menaStarterHash } from '../mena-routes';

export const menaLandings = {
  tafqeet: {
    path: menaPaths.tafqeet,
    title: 'تفقيط الأرقام بالريال السعودي وتحويل الرقم إلى كتابة | ArabiForm',
    description: 'حوّل الأرقام إلى كتابة عربية بالريال السعودي وسبع عملات أخرى. جرّب تفقيط الأرقام محليًا وافتح نموذج سند قبض أو فاتورة ببيانات اصطناعية.',
    heading: 'تفقيط الأرقام بالريال السعودي وعملات أخرى',
    summary: 'أدخل مبلغًا لتحويله إلى كلمات عربية. يظهر التفقيط في هذه الصفحة داخل متصفحك.',
    faq: [
      ['ما العملات المتاحة؟', 'الريال السعودي والدرهم الإماراتي والجنيه المصري والدينار الكويتي والريال القطري والدينار البحريني والريال العماني والدولار الأمريكي.'],
      ['كم منزلة عشرية يمكنني إدخالها؟', 'تقبل الأداة ثلاث منازل للدينار الكويتي والبحريني والريال العماني، ومنزلتين للعملات الأخرى.'],
      ['هل ينتقل المبلغ الذي كتبته إلى العينة؟', 'تستخدم نماذج سند القبض والفاتورة جدولًا ببيانات اصطناعية. يمكنك تعديل المبلغ في مساحة العمل قبل التصدير.'],
    ],
    starters: ['receipt-voucher', 'tax-invoice'],
  },
  receipt: {
    path: menaPaths.receipt,
    title: 'نموذج سند قبض وسند صرف PDF قابل للتعبئة | ArabiForm',
    description: 'جرّب نموذج سند قبض أو سند صرف PDF ثنائي اللغة. افتح عينة إيصال استلام نقدية مع جدول CSV وتفقيط المبلغ داخل المتصفح.',
    heading: 'نموذج سند قبض وسند صرف PDF',
    summary: 'افتح نموذج سند قبض أو إيصال استلام نقدية قابلًا للتعبئة مع جدول اصطناعي. استخدم الحقول لتسجيل سند قبض أو سند صرف بالعربية والإنجليزية.',
    faq: [
      ['هل يمكنني تعبئة عدة سندات؟', 'نعم. استخدم نموذج PDF وجدول CSV في مساحة العمل. يمكنك معاينة كل سجل وتنزيل ملف لكل صف جاهز.'],
      ['كيف يُكتب المبلغ بالحروف؟', 'تحسب مساحة العمل التفقيط من المبلغ والعملة لكل صف، ثم تضع النتيجة في حقل المبلغ بالحروف في النموذج.'],
    ],
    starters: ['receipt-voucher'],
  },
  invoice: {
    path: menaPaths.invoice,
    title: 'نموذج فاتورة ضريبية وعرض سعر PDF | ArabiForm',
    description: 'جرّب نموذج فاتورة ضريبية أو عرض سعر بالعربية والإنجليزية. افتح PDF قابلًا للتعبئة مع CSV اصطناعي وتفقيط المبالغ محليًا.',
    heading: 'نموذج فاتورة ضريبية وعرض سعر PDF',
    summary: 'اختر نموذج فاتورة ضريبية أو عرض سعر قابلًا للتعبئة بالعربية والإنجليزية، مع جدول اصطناعي للتجربة.',
    scope: 'يحسب نموذج الفاتورة في هذه العينة الضريبة بمعدل 15٪ لأغراض التعبئة والتنسيق. لا يدعم إصدار الفواتير الإلكترونية أو التوقيع التشفيري أو إثبات الامتثال لمتطلبات المرحلة الثانية لدى هيئة الزكاة والضريبة والجمارك (ZATCA).',
    faq: [
      ['كيف أجرّب النموذج؟', 'افتح عينة الفاتورة أو عرض السعر. تُحمَّل نسخة PDF وجدول CSV الاصطناعيان في مساحة العمل لتراجع الصفوف وتصدّر ملفاتك.'],
      ['هل يكتب النموذج المبلغ بالحروف؟', 'نعم. تحسب مساحة العمل التفقيط من المبلغ والعملة في عرض السعر، ومن الإجمالي بعد الضريبة والعملة في عينة الفاتورة.'],
    ],
    starters: ['tax-invoice', 'quotation'],
  },
} as const;

export type MenaLandingKind = keyof typeof menaLandings;

const ltr = (value: string) => <bdi dir="ltr" className="ltr-token">{value}</bdi>;

function DocumentSpecimen({ kind }: { kind: 'receipt' | 'invoice' }) {
  if (kind === 'receipt') {
    return (
      <aside className="mena-specimen-panel" aria-labelledby="doc-specimen-heading">
        <div className="mena-specimen-head">
          <strong id="doc-specimen-heading">معاينة حقول سند القبض الجاهز</strong>
          {ltr('RC-001 · A4')}
        </div>
        <dl className="mena-specimen-fields">
          <div className="mena-specimen-field">
            <dt>رقم السند / المعرّف</dt>
            <dd>{ltr('RC-001')} · {ltr('00123')}</dd>
          </div>
          <div className="mena-specimen-field">
            <dt>المبلغ والعملة</dt>
            <dd>{ltr('299.50 SAR')}</dd>
          </div>
          <div className="mena-specimen-field">
            <dt>المتغير التلقائي في القالب</dt>
            <dd>{ltr('{{Tafqeet}}')}</dd>
          </div>
        </dl>
        <div className="mena-specimen-tafqeet">
          <small>المبلغ بالحروف (تفقيط تلقائي لكل صف)</small>
          <strong>فقط مئتان وتسعة وتسعون ريالًا سعوديًا وخمسون هللةً لا غير</strong>
        </div>
      </aside>
    );
  }

  return (
    <aside className="mena-specimen-panel" aria-labelledby="doc-specimen-heading">
      <div className="mena-specimen-head">
        <strong id="doc-specimen-heading">معاينة حقول الفاتورة وعرض السعر</strong>
        {ltr('INV-001 · QT-001')}
      </div>
      <dl className="mena-specimen-fields">
        <div className="mena-specimen-field">
          <dt>المجموع قبل الضريبة</dt>
          <dd>{ltr('241.24 SAR')}</dd>
        </div>
        <div className="mena-specimen-field">
          <dt>ضريبة 15% (عينة تنسيق)</dt>
          <dd>{ltr('36.19 SAR')}</dd>
        </div>
        <div className="mena-specimen-field">
          <dt>الإجمالي الشامل</dt>
          <dd>{ltr('277.43 SAR')}</dd>
        </div>
      </dl>
      <div className="mena-specimen-tafqeet">
        <small>تفقيط الإجمالي عبر {ltr('{{Tafqeet}}')}</small>
        <strong>فقط مئتان وسبعة وسبعون ريالًا سعوديًا وثلاث وأربعون هللةً لا غير</strong>
      </div>
    </aside>
  );
}

export function MenaDocLandingShell({ kind, href, children }: {
  kind: MenaLandingKind;
  href: (path: string) => string;
  children?: ReactNode;
}) {
  const copy = menaLandings[kind];
  const isTafqeet = kind === 'tafqeet';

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

      <main className="shell mena-landing-main" data-mena-landing={kind}>
        <section
          className={isTafqeet ? 'mena-hero mena-hero-single' : 'mena-hero'}
          aria-labelledby="mena-hero-heading"
        >
          <div className="mena-hero-copy">
            <p className="editorial-eyebrow">
              {isTafqeet
                ? 'محوّل تفقيط عربي محلي 100% · 8 عملات عربية وعالمية · بدون رفع بيانات'
                : kind === 'receipt'
                  ? 'نموذج سند قبض وصرف PDF ثنائي اللغة · تفقيط تلقائي · بدون رفع ملفات'
                  : 'نماذج فواتير وعروض أسعار PDF ثنائية اللغة · حساب تلقائي وتفقيط محلي'}
            </p>
            <h1 id="mena-hero-heading">{copy.heading}</h1>
            <p className="mena-hero-summary">{copy.summary}</p>
            {!isTafqeet && (
              <>
                <div className="mena-hero-actions">
                  {copy.starters.map((id, index) => (
                    <a
                      key={id}
                      href={href(workbenchPaths.ar) + menaStarterHash(id)}
                      data-testid={'launch-mena-' + id}
                      className={index === 0 ? 'button primary mena-primary-launch' : 'button secondary'}
                    >
                      جرّب {starterCopy[id].ar} <bdi dir="ltr">PDF</bdi>
                    </a>
                  ))}
                </div>
                <p className="bidi-live-note" role="status">
                  صفحة الدليل خالية من أي سكربتات تشغيل؛ عند النقر تُحمَّل عينة {ltr('PDF')} وجدول{' '}
                  {ltr('CSV')} الاصطناعيان مباشرة داخل متصفحك.
                </p>
              </>
            )}
          </div>
          {!isTafqeet && <DocumentSpecimen kind={kind} />}
        </section>

        {children}

        {'scope' in copy && (
          <section className="mena-scope-callout" aria-labelledby="mena-scope-heading">
            <span id="mena-scope-heading" className="mena-scope-label">
              نطاق القالب والشفافية · قالب تنسيق وطباعة فقط
            </span>
            <p>{copy.scope}</p>
          </section>
        )}

        <ul className="bidi-trust-strip" role="list">
          <li>
            <strong>{ltr("connect-src 'none'")}</strong>
            <span>تبقى ملفات السندات والفواتير وجداول العملاء داخل جهازك دون رفع لأي خادم.</span>
          </li>
          <li>
            <strong>{ltr('HarfBuzz')} · 0 بكسل مقصوص</strong>
            <span>فحص دقيق لحدود الحروف العربية وعلامات التشكيل داخل كل حقل قبل التصدير والطباعة.</span>
          </li>
          <li>
            <strong>{ltr('{{Tafqeet}}')} · {ltr('00123')}</strong>
            <span>توليد تلقائي للمبلغ بالحروف العربية مع حفظ الأصفار البادئة لأرقام الهوية والمرجع.</span>
          </li>
        </ul>

        {!isTafqeet && (
          <section className="bidi-checks" aria-labelledby="mena-workflow-heading">
            <div className="bidi-section-head">
              <p className="editorial-eyebrow">تعبئة دفعات CSV وExcel بدقة محاسبية</p>
              <h2 id="mena-workflow-heading">كيف تعمل النماذج الجاهزة داخل مساحة العمل؟</h2>
            </div>
            <div className="bidi-checks-grid">
              <article className="bidi-check-card">
                <span className="bidi-check-index" aria-hidden="true">01</span>
                <h3>تعبئة دفعة كاملة من جدول {ltr('CSV')} أو {ltr('Excel')}</h3>
                <p>
                  ارفع جدولك أو عدّل صفوف العينة مباشرة؛ يقرأ ArabiForm المبالغ مثل {ltr('299.50 SAR')} أو{' '}
                  {ltr('1500.125 OMR')} ويدمجها في قالب {ltr('AcroForm PDF')} مع الحفاظ على الأرقام والرموز.
                </p>
              </article>
              <article className="bidi-check-card">
                <span className="bidi-check-index" aria-hidden="true">02</span>
                <h3>تفقيط تلقائي في حقل {ltr('{{Tafqeet}}')} ومعاينة قبل التنزيل</h3>
                <p>
                  يُحدَّث المبلغ بالحروف العربية تلقائيًا لكل صف عند تعديل القيمة، مع إمكانية تنزيل ملفات منفصلة (
                  {ltr('ZIP')}) أو ملف {ltr('PDF')} واحد جاهز للطباعة.
                </p>
              </article>
            </div>
          </section>
        )}

        <section className="bidi-faq-section" aria-labelledby="mena-faq-heading">
          <div className="bidi-section-head">
            <p className="editorial-eyebrow">إجابات مباشرة وشفافة</p>
            <h2 id="mena-faq-heading">أسئلة شائعة</h2>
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

        <nav className="bidi-related-nav" aria-label="روابط أدوات ArabiForm">
          <p className="bidi-related-title">أدلة وقوالب عربية متصلة:</p>
          <ul>
            <li><a href={href(workbenchPaths.ar)}>افتح مساحة العمل</a></li>
            {kind !== 'tafqeet' && <li><a href={href(menaPaths.tafqeet)}>تفقيط الأرقام</a></li>}
            {kind !== 'receipt' && <li><a href={href(menaPaths.receipt)}>دليل سند القبض والصرف</a></li>}
            {kind !== 'invoice' && <li><a href={href(menaPaths.invoice)}>دليل الفاتورة وعرض السعر</a></li>}
            <li><a href={href(bidiPreflightPaths.ar)}>فحص اتجاه النص العربي والطباعة</a></li>
            <li><a href={href('/privacy-and-proof')}>الخصوصية وإثبات العمل المحلي (EN)</a></li>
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
