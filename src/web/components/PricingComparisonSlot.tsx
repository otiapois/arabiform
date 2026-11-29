import type { ReactNode } from 'react';
import {
  formatCommercialPrice,
  formatProBillingDisclosure,
  type CommercialConfig,
  type CommercialOfferId,
} from '../commercial-config';

type Locale = 'en' | 'ar';

const ltr = (value: string) => <bdi dir="ltr" className="ltr-token">{value}</bdi>;

function PricingCards({ config, locale }: { config: CommercialConfig; locale: Locale }) {
  const arabic = locale === 'ar';
  const [oneTimeOffer, , proOffer, customOffer] = config.offers;
  const oneTimeHeadline = oneTimeOffer.terms
    ? formatCommercialPrice(oneTimeOffer.terms.price)
    : (arabic ? 'دفع لمرة واحدة' : 'Pay Once · Per Pack');
  const oneTimeSub = oneTimeOffer.terms
    ? (arabic
      ? <>يشمل {ltr(String(oneTimeOffer.terms.includedPdfExports))} ملف PDF · بدون تجديد تلقائي</>
      : <>Includes {ltr(String(oneTimeOffer.terms.includedPdfExports))} PDF exports · zero auto-renewal</>)
    : (arabic
      ? 'بدون اشتراك شهري إجباري أو تجديد تلقائي مخفي'
      : 'No forced recurring subscription or hidden auto-renewal');
  const proNote = formatProBillingDisclosure(proOffer.terms, locale);

  const renderCta = (id: CommercialOfferId, label: string, variant: 'primary' | 'secondary', testId: string) => (
    <button
      type="button"
      className={`button ${variant} pricing-cta`}
      data-pricing-action={id}
      data-testid={testId}
      aria-haspopup="dialog"
    >
      {label}
    </button>
  );

  return (
    <section
      className="pricing-section"
      aria-labelledby="pricing-comparison-heading"
      data-testid="pricing-comparison"
    >
      <div className="pricing-head">
        <p className="editorial-eyebrow">
          {arabic ? 'خيارات واضحة · بدون اشتراك إجباري' : 'Transparent Options · No Subscription Trap'}
        </p>
        <h2 id="pricing-comparison-heading">
          {arabic
            ? 'ابدأ مجانًا داخل متصفحك، أو اختر باقة دفعة لمرة واحدة أو قالبًا مخصصًا'
            : 'Start free in your browser, or choose a one-time batch pack or custom template'}
        </h2>
        <p className="pricing-lead">
          {arabic ? (
            <>
              تعالج مساحة العمل جميع ملفاتك محليًا ({ltr("connect-src 'none'")}) بدون اشتراك شهري
              مثل {ltr('JustFill $19/mo')} (سقف {ltr('25')} سجلًا) أو ترخيص{' '}
              {ltr('AutoMailMerge $149')} + {ltr('Adobe Acrobat')}.
            </>
          ) : (
            <>
              Every batch runs browser-locally ({ltr("connect-src 'none'")}) without forced monthly
              seats like {ltr('JustFill ($19/mo, 25-record cap)')} or{' '}
              {ltr('AutoMailMerge ($149 + paid Adobe Acrobat)')}.
            </>
          )}
        </p>
      </div>

      <div className="pricing-grid">
        <article className="pricing-card" data-offer="free">
          <div className="pricing-card-top">
            <span className="pricing-badge pricing-badge-free">
              {arabic ? 'متاح الآن · محلي بالكامل' : 'Available Now · Browser-Local'}
            </span>
            <h3>{arabic ? 'مساحة العمل المجانية' : 'Free Browser Workbench'}</h3>
            <p className="pricing-price">
              <strong>{ltr('$0')}</strong>
              <span>{arabic ? 'مجانًا في المتصفح · بدون حساب' : 'Zero uploads · zero sign-up'}</span>
            </p>
          </div>
          <ul className="pricing-features" role="list">
            <li>
              {arabic
                ? <>تعبئة نماذج {ltr('AcroForm PDF')} من {ltr('CSV')} و{ltr('Excel')} محليًا</>
                : <>Local {ltr('AcroForm PDF')} form filling from {ltr('CSV')} &amp; {ltr('Excel')}</>}
            </li>
            <li>
              {arabic
                ? <>فحص حدود الحبر عبر {ltr('HarfBuzz')} وفحص {ltr('BiDi')} وهوامش الطباعة</>
                : <>{ltr('HarfBuzz')} ink-bounds, {ltr('BiDi')} &amp; print margin pre-flight</>}
            </li>
            <li>
              {arabic
                ? <>تنظيف آمن بنقرة واحدة وحفظ الأصفار البادئة ({ltr('00123')})</>
                : <>1-click safe BiDi cleaner &amp; leading-zero preservation ({ltr('00123')})</>}
            </li>
            <li>
              {arabic
                ? <>سياسة أمان {ltr("connect-src 'none'")} بدون رفع أي ملف</>
                : <>Enforced {ltr("connect-src 'none'")} with zero file uploads</>}
            </li>
          </ul>
          {renderCta(
            'free',
            arabic ? 'استخدم مساحة العمل المجانية' : 'Use Free Local Workbench',
            'secondary',
            'pricing-cta-free',
          )}
        </article>

        <article className="pricing-card pricing-card-recommended" data-offer="one-time-batch-pack">
          <div className="pricing-card-top">
            <span className="pricing-badge pricing-badge-recommended">
              {arabic ? 'موصى به · بدون اشتراك شهري' : 'Recommended · One-Time Anchor'}
            </span>
            <h3>{arabic ? 'باقة الدفعات لمرة واحدة' : oneTimeOffer.name}</h3>
            <p className="pricing-price">
              <strong>{oneTimeHeadline}</strong>
              <span>{oneTimeSub}</span>
            </p>
          </div>
          <p className="pricing-anchor-note">
            {arabic ? (
              <>بديل مباشر لاشتراك {ltr('JustFill $19/mo')} أو {ltr('AutoMailMerge $149')} + {ltr('Acrobat')}</>
            ) : (
              <>Anchored vs {ltr('JustFill $19/mo')} (25-row cap) &amp; {ltr('AutoMailMerge $149')} + {ltr('Acrobat')}</>
            )}
          </p>
          <ul className="pricing-features" role="list">
            <li>
              {arabic
                ? 'تشغيل دفعات كبيرة ومتعددة القوالب بدفعة واحدة واضحة'
                : 'Pay once for high-volume batch runs & multi-template workflows'}
            </li>
            <li>
              {arabic
                ? 'بدون تجديد تلقائي مخفي وبدون الحاجة لبرنامج Adobe Acrobat'
                : 'Zero hidden auto-renewals and zero Adobe Acrobat dependency'}
            </li>
            <li>
              {arabic
                ? <>تقارير قبل/بعد للفحص وتوثيق بصمات {ltr('SHA-256')} للدفعات</>
                : <>Offline before/after diagnostic reports &amp; {ltr('SHA-256')} custody logs</>}
            </li>
          </ul>
          {renderCta(
            'one-time-batch-pack',
            arabic ? 'تفاصيل باقة الدفعة الواحدة' : 'View One-Time Pack Details',
            'primary',
            'pricing-cta-one-time',
          )}
          <p className="pricing-pro-disclosure">{proNote}</p>
        </article>

        <article className="pricing-card" data-offer="custom-template">
          <div className="pricing-card-top">
            <span className="pricing-badge pricing-badge-service">
              {arabic ? 'نطاق محدد · تسليم جاهز' : 'Fixed-Scope Setup'}
            </span>
            <h3>{arabic ? 'تصميم قالب PDF عربي مخصص' : customOffer.name}</h3>
            <p className="pricing-price">
              <strong>{arabic ? 'حسب نطاق القالب' : 'Fixed-Scope Quote'}</strong>
              <span>{arabic ? 'فواتير · خطابات موارد بشرية · شهادات' : 'Invoices · HR letters · certificates'}</span>
            </p>
          </div>
          <ul className="pricing-features" role="list">
            <li>
              {arabic
                ? <>بناء حقول {ltr('AcroForm')} ثنائية اللغة ومحاذاة {ltr('RTL')} دقيقة</>
                : <>Custom bilingual {ltr('AcroForm')} fields &amp; calibrated {ltr('RTL')} layout</>}
            </li>
            <li>
              {arabic
                ? 'إعداد نماذج متعددة الصفحات والرموز والأسعار بدون قصّ حروف'
                : 'Multi-page RTL setup for SKUs, prices, and diacritics with 0 clipping'}
            </li>
            <li>
              {arabic
                ? 'تسليم القالب جاهزًا للتشغيل المحلي الفوري داخل ArabiForm'
                : 'Delivered verified against HarfBuzz ink-bounds for offline local reuse'}
            </li>
          </ul>
          {renderCta(
            'custom-template',
            arabic ? 'تجهيز ملخص القالب المخصص' : 'Prepare Custom Template Brief',
            'secondary',
            'pricing-cta-custom',
          )}
        </article>
      </div>
    </section>
  );
}

export function PricingComparisonSlot({ config, locale = 'en', children }: {
  config: CommercialConfig;
  locale?: Locale;
  children?: (config: CommercialConfig) => ReactNode;
}) {
  if (children) return children(config);
  return <PricingCards config={config} locale={locale} />;
}
