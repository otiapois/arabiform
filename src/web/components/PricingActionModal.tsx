import { useLayoutEffect, useRef } from 'react';
import {
  commercialConfig,
  formatCommercialPrice,
  formatProBillingDisclosure,
  type CommercialOfferId,
} from '../commercial-config';

type Props = {
  offerId: CommercialOfferId;
  arabic: boolean;
  onClose: () => void;
};

export default function PricingActionModal({ offerId, arabic, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      closeRef.current?.focus();
    }
  }, []);

  const [oneTimeOffer, , proOffer, customOffer] = commercialConfig.offers;
  const oneTimeUrl = oneTimeOffer.terms?.checkoutUrl ?? commercialConfig.proCheckoutUrl;
  const customUrl = commercialConfig.customTemplateContactUrl;
  const email = commercialConfig.contactEmail;
  const proNote = formatProBillingDisclosure(proOffer.terms, arabic ? 'ar' : 'en');

  const title = offerId === 'free'
    ? (arabic ? 'مساحة العمل المحلية المجانية ($0)' : 'Free Browser Workbench ($0)')
    : offerId === 'one-time-batch-pack'
      ? (arabic ? 'باقة الدفعات لمرة واحدة' : oneTimeOffer.name)
      : offerId === 'pro'
        ? (arabic ? 'خيار Pro الاختياري' : 'Optional Pro Plan')
        : (arabic ? 'خدمة تصميم قالب PDF عربي مخصص' : customOffer.name);

  function dismiss() {
    dialogRef.current?.close();
    onClose();
  }

  function downloadBrief() {
    void import('../scope-checklist').then(({ downloadScopeChecklist }) => downloadScopeChecklist(arabic));
  }

  return (
    <dialog
      ref={dialogRef}
      className="pricing-dialog"
      data-testid="pricing-action-dialog"
      aria-labelledby="pricing-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      <header className="pricing-dialog-head">
        <div>
          <p className="editorial-eyebrow">
            {arabic ? 'نافذة داخل الصفحة · محفوظة الحالة' : 'In-Page Details · Session Preserved'}
          </p>
          <h2 id="pricing-dialog-title">{title}</h2>
        </div>
        <button ref={closeRef} type="button" className="button secondary" onClick={dismiss}>
          {arabic ? 'إغلاق' : 'Close'}
        </button>
      </header>

      <div className="pricing-dialog-body">
        <p className="pricing-session-note" role="status">
          {arabic
            ? 'تبقى ملفات PDF وجداول البيانات المحمّلة وتعديلاتك كما هي داخل هذه الصفحة دون فقدان.'
            : 'Any PDF template, CSV/Excel roster, and edits loaded in your workbench remain untouched in this tab.'}
        </p>

        {offerId === 'free' && (
          <div className="pricing-dialog-block">
            <p>
              {arabic
                ? 'كل أدوات تعبئة PDF وفحص اتجاه النص العربي (BiDi) وحدود الحبر (HarfBuzz) وتنظيف الرموز تعمل محليًا داخل متصفحك مجانًا بدون تسجيل أو رفع ملفات.'
                : 'Full browser-local Arabic PDF form filling, HarfBuzz ink-bounds pre-flight, BiDi inspection, and 1-click safe cleaning are ready right now at $0 with zero uploads and zero sign-up.'}
            </p>
          </div>
        )}

        {(offerId === 'one-time-batch-pack' || offerId === 'pro') && (
          <div className="pricing-dialog-block">
            {oneTimeOffer.terms ? (
              <p>
                {arabic
                  ? `السعر المحدّد للباقة: ${formatCommercialPrice(oneTimeOffer.terms.price)} مقابل ${oneTimeOffer.terms.includedPdfExports} ملف PDF.`
                  : `Configured pack rate: ${formatCommercialPrice(oneTimeOffer.terms.price)} for ${oneTimeOffer.terms.includedPdfExports} PDF exports.`}
              </p>
            ) : (
              <p>
                {arabic
                  ? 'لم يقم مالك النسخة بربط رابط دفع مباشر في هذا الإصدار بعد. يمكنك متابعة تجهيز ملفاتك محليًا مجانًا الآن، أو تنزيل قائمة نطاق العمل لتوثيق حجم الدفعة المطلوبة.'
                  : 'Direct checkout is not configured in this build yet. You can run your Arabic PDF batches locally at $0 right now, or download the offline Scope Checklist to prepare your batch volume requirements.'}
              </p>
            )}
            {oneTimeUrl && (
              <p className="pricing-configured-dest">
                {arabic ? 'رابط الدفع المُعدّ: ' : 'Configured checkout URL: '}
                <code dir="ltr">{oneTimeUrl}</code>
              </p>
            )}
            <p className="quiet">{proNote}</p>
          </div>
        )}

        {offerId === 'custom-template' && (
          <div className="pricing-dialog-block">
            <p>
              {arabic
                ? 'لتصميم قالب AcroForm عربي أو ثنائي اللغة (فواتير، خطابات موارد بشرية، شهادات) مفحوص بالكامل عبر HarfBuzz وهوامش الطباعة، نزّل قائمة نطاق العمل المحلية لتحديد عدد الصفحات والحقول.'
                : 'For fixed-scope bilingual AcroForm setup (invoices, HR letters, certificates) verified against HarfBuzz ink-bounds and 5 mm safe zones, download the local Scope Checklist to list your pages and fields.'}
            </p>
            {customUrl || email ? (
              <p className="pricing-configured-dest">
                {customUrl && <><span className="quiet">{arabic ? 'رابط التواصل: ' : 'Contact URL: '}</span><code dir="ltr">{customUrl}</code></>}
                {email && <><span className="quiet">{arabic ? ' البريد: ' : ' Email: '}</span><code dir="ltr">{email}</code></>}
              </p>
            ) : (
              <p className="quiet">
                {arabic
                  ? 'رابط التواصل أو البريد الإلكتروني غير مُعدّين في هذا الإصدار المحلي (لا توجد نماذج ترسل بيانات لخوادم خارجية).'
                  : 'Direct inquiry URL and contact email are unset in this self-contained build (zero outbound forms or hidden trackers).'}
              </p>
            )}
          </div>
        )}
      </div>

      <footer className="pricing-dialog-actions">
        <button type="button" className="button primary" onClick={downloadBrief} data-testid="pricing-download-checklist">
          {arabic ? 'نزّل قائمة نطاق العمل المحلية' : 'Download Offline Scope Checklist'}
        </button>
        <button
          type="button"
          className="button secondary"
          onClick={() => {
            dismiss();
            document.getElementById('files-heading')?.focus();
          }}
        >
          {arabic ? 'العودة إلى مساحة العمل' : 'Return to Workbench'}
        </button>
      </footer>
    </dialog>
  );
}
