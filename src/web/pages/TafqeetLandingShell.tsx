import { workbenchPaths } from '../bidi-preflight-route';
import { menaStarterHash } from '../mena-routes';
import { MenaDocLandingShell } from './MenaDocLandingShell';
import type { TAFQEET_CURRENCIES } from '../../core/tafqeet/engine';

const currencyOptions = {
  SAR: { name: 'ريال سعودي', decimals: 2 },
  AED: { name: 'درهم إماراتي', decimals: 2 },
  EGP: { name: 'جنيه مصري', decimals: 2 },
  KWD: { name: 'دينار كويتي', decimals: 3 },
  QAR: { name: 'ريال قطري', decimals: 2 },
  BHD: { name: 'دينار بحريني', decimals: 3 },
  OMR: { name: 'ريال عماني', decimals: 3 },
  USD: { name: 'دولار أمريكي', decimals: 2 },
} satisfies Record<typeof TAFQEET_CURRENCIES[number], { name: string; decimals: 2 | 3 }>;

const quickExamples = [
  { amount: '299.50', currency: 'SAR', label: 'سند قبض قياسي' },
  { amount: '12450.00', currency: 'AED', label: 'فاتورة شركات' },
  { amount: '45.750', currency: 'KWD', label: 'عملة بثلاث منازل عشرية' },
] as const;

const ltr = (value: string) => <bdi dir="ltr" className="ltr-token">{value}</bdi>;

export function TafqeetLandingShell({ href, engineUrl }: { href: (path: string) => string; engineUrl: string }) {
  return (
    <MenaDocLandingShell kind="tafqeet" href={href}>
      <div className="tafqeet-converter-grid">
        <form
          id="tafqeet-form"
          className="tafqeet-form"
          aria-labelledby="tafqeet-form-heading"
          data-tafqeet-engine={engineUrl}
          ref={form => {
            if (form && import.meta.env.DEV) void import('../tafqeet-entry');
          }}
        >
          <div className="tafqeet-form-head">
            <h2 id="tafqeet-form-heading">حوّل المبلغ إلى كتابة</h2>
            <span className="tafqeet-live-pill" role="status">
              يعمل محليًا فور الكتابة · {ltr('0 B')} رفع بيانات
            </span>
          </div>

          <div className="tafqeet-input-row">
            <p className="tafqeet-field">
              <label htmlFor="tafqeet-amount">المبلغ</label>
              <input
                id="tafqeet-amount"
                className="tafqeet-amount-input"
                type="text"
                inputMode="decimal"
                dir="ltr"
                autoComplete="off"
                placeholder="299.50"
                aria-describedby="tafqeet-hint"
                required
              />
              <span id="tafqeet-hint" className="tafqeet-hint">
                أدخل المبلغ بالأرقام العربية أو الإنجليزية، مثل {ltr('299.50')} أو {ltr('45.750')}.
              </span>
            </p>

            <p className="tafqeet-field">
              <label htmlFor="tafqeet-currency">العملة</label>
              <select id="tafqeet-currency" className="tafqeet-select" defaultValue="SAR">
                {Object.entries(currencyOptions).map(([code, { name }]) => (
                  <option key={code} value={code}>{name}</option>
                ))}
              </select>
            </p>
          </div>

          <div className="tafqeet-pills-group">
            <span className="tafqeet-pills-label">اختيار سريع للعملة (8 عملات معتمدة):</span>
            <div className="tafqeet-currency-pills" role="group" aria-label="اختيار سريع للعملة">
              {Object.entries(currencyOptions).map(([code, { name, decimals }]) => (
                <button
                  key={code}
                  type="button"
                  className="tafqeet-pill-btn"
                  data-currency-pill={code}
                  aria-pressed={code === 'SAR'}
                >
                  <span className="tafqeet-pill-code" dir="ltr">{code}</span>
                  <span>{name}</span>
                  {decimals === 3 && <span className="tafqeet-dec-badge">3 منازل</span>}
                </button>
              ))}
            </div>
          </div>

          <div className="tafqeet-controls-row">
            <label className="tafqeet-checkbox-label">
              <input id="tafqeet-framed" type="checkbox" defaultChecked />
              <span>أضف «فقط … لا غير»</span>
            </label>
            <button type="submit" className="button primary">حوّل إلى كتابة</button>
          </div>

          <div className="tafqeet-output-card" data-tafqeet-output-card>
            <div className="tafqeet-output-top">
              <span className="tafqeet-output-label">النتيجة بالحروف العربية</span>
              <button
                type="button"
                className="button secondary tafqeet-copy-btn"
                data-tafqeet-copy
                data-testid="tafqeet-copy-btn"
              >
                نسخ النص
              </button>
            </div>
            <output
              id="tafqeet-result"
              className="tafqeet-output-text"
              htmlFor="tafqeet-amount tafqeet-currency tafqeet-framed"
              aria-live="polite"
              data-placeholder="اكتب رقمًا أعلاه أو اختر أحد الأمثلة السريعة ليظهر التفقيط الفوري هنا."
            />
          </div>
        </form>

        <aside className="tafqeet-side-card" aria-labelledby="tafqeet-examples-heading">
          <div>
            <h2 id="tafqeet-examples-heading">أمثلة سريعة للتجربة الفورية</h2>
            <p className="tafqeet-hint">اضغط على أي مثال لتعبئة المبلغ والعملة فورًا:</p>
          </div>
          <div className="tafqeet-example-list">
            {quickExamples.map(ex => (
              <button
                key={ex.amount + ex.currency}
                type="button"
                className="tafqeet-example-btn"
                data-tafqeet-example-amount={ex.amount}
                data-tafqeet-example-currency={ex.currency}
              >
                <span>{ex.label}</span>
                {ltr(`${ex.amount} ${ex.currency}`)}
              </button>
            ))}
          </div>

          <div className="tafqeet-batch-box">
            <h3>تعبئة تلقائية للدفعات عبر {ltr('{{Tafqeet}}')}</h3>
            <p>
              لا حاجة لنسخ التفقيط يدويًا لكل عميل: عند دمج جدول {ltr('CSV')} أو {ltr('Excel')} في مساحة
              عمل ArabiForm، يملأ النظام حقل {ltr('{{Tafqeet}}')} تلقائيًا لكل سند قبض أو فاتورة.
            </p>
            <div className="tafqeet-cta-stack">
              <a
                href={href(workbenchPaths.ar) + menaStarterHash('receipt-voucher')}
                data-testid="launch-mena-receipt-voucher"
                className="button primary mena-primary-launch"
              >
                حمّلها مباشرة في سند قبض <bdi dir="ltr">PDF</bdi>
              </a>
              <a
                href={href(workbenchPaths.ar) + menaStarterHash('tax-invoice')}
                data-testid="launch-mena-tax-invoice"
                className="button secondary"
              >
                جرّب فاتورة ضريبية <bdi dir="ltr">PDF</bdi>
              </a>
            </div>
          </div>
        </aside>
      </div>
    </MenaDocLandingShell>
  );
}
