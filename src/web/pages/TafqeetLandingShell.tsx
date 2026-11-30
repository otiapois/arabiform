import { MenaDocLandingShell } from './MenaDocLandingShell';
import type { TAFQEET_CURRENCIES } from '../../core/tafqeet/engine';

const currencyOptions = {
  SAR: 'ريال سعودي',
  AED: 'درهم إماراتي',
  EGP: 'جنيه مصري',
  KWD: 'دينار كويتي',
  QAR: 'ريال قطري',
  BHD: 'دينار بحريني',
  OMR: 'ريال عماني',
  USD: 'دولار أمريكي',
} satisfies Record<typeof TAFQEET_CURRENCIES[number], string>;

export function TafqeetLandingShell({ href, engineUrl }: { href: (path: string) => string; engineUrl: string }) {
  return (
    <MenaDocLandingShell kind="tafqeet" href={href}>
      <form id="tafqeet-form" aria-labelledby="tafqeet-form-heading" data-tafqeet-engine={engineUrl} ref={form => {
        if (form && import.meta.env.DEV) void import('../tafqeet-entry');
      }}>
        <h2 id="tafqeet-form-heading">حوّل المبلغ إلى كتابة</h2>
        <p>
          <label htmlFor="tafqeet-amount">المبلغ</label>{' '}
          <input id="tafqeet-amount" type="text" inputMode="decimal" dir="ltr"
            autoComplete="off" placeholder="299.50" aria-describedby="tafqeet-hint" required />
        </p>
        <p id="tafqeet-hint">أدخل المبلغ بالأرقام، مثل <bdi dir="ltr">299.50</bdi>.</p>
        <p>
          <label htmlFor="tafqeet-currency">العملة</label>{' '}
          <select id="tafqeet-currency" defaultValue="SAR">
            {Object.entries(currencyOptions).map(([code, name]) => (
              <option key={code} value={code}>{name}</option>
            ))}
          </select>
        </p>
        <p>
          <label><input id="tafqeet-framed" type="checkbox" defaultChecked /> أضف «فقط … لا غير»</label>
        </p>
        <button type="submit">حوّل إلى كتابة</button>
        <p><output id="tafqeet-result" htmlFor="tafqeet-amount tafqeet-currency tafqeet-framed" aria-live="polite" /></p>
      </form>
    </MenaDocLandingShell>
  );
}
