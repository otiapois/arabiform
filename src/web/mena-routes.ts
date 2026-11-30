import { MENA_STARTER_IDS, type MenaStarterId } from '../core/templates/mena-starter-ids';

export const menaPaths = {
  tafqeet: '/ar/tafqeet-numbers-to-arabic-words',
  receipt: '/ar/arabic-receipt-voucher-pdf',
  invoice: '/ar/arabic-tax-invoice-quote-pdf',
  hr: '/ar/arabic-hr-attendance-leave-pdf',
} as const;

export const companionPaths = {
  eosb: '/ar/saudi-end-of-service-calculator-pdf',
  hijri: '/ar/hijri-gregorian-date-converter-pdf',
  nitaqat: '/ar/saudi-nitaqat-calculator',
  procurementPayroll: '/ar/arabic-purchase-order-payslip-pdf',
} as const;

export const eosbEstimateId = 'eosb-settlement-estimate';
export const deliveryDateId = 'delivery-note-date';
export const nitaqatEstimateId = 'saudi-nitaqat-summary';
export type CalculatorStarterId = typeof eosbEstimateId | typeof deliveryDateId | typeof nitaqatEstimateId;
export type MenaStarterLaunch = MenaStarterId | CalculatorStarterId;
const starterIds: readonly string[] = MENA_STARTER_IDS;
const starterHash = '#mena-starter=';

export function isMenaStarter(id: string): id is MenaStarterId {
  return starterIds.includes(id);
}

export function menaStarterFromHash(hash: string) {
  if (!hash.startsWith(starterHash)) return;
  const id = hash.slice(starterHash.length);
  return id === eosbEstimateId || id === deliveryDateId || id === nitaqatEstimateId || isMenaStarter(id) ? id : undefined;
}

export function menaStarterHash(id: MenaStarterLaunch) {
  return starterHash + id;
}
