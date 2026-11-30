import type { MenaStarterId } from '../core/templates/mena-starters';

export const menaPaths = {
  tafqeet: '/ar/tafqeet-numbers-to-arabic-words',
  receipt: '/ar/arabic-receipt-voucher-pdf',
  invoice: '/ar/arabic-tax-invoice-quote-pdf',
  hr: '/ar/arabic-hr-attendance-leave-pdf',
} as const;

export const companionPaths = {
  eosb: '/ar/saudi-end-of-service-calculator-pdf',
  hijri: '/ar/hijri-gregorian-date-converter-pdf',
} as const;

export const eosbEstimateId = 'eosb-settlement-estimate';
export const deliveryDateId = 'delivery-note-date';
export type CalculatorStarterId = typeof eosbEstimateId | typeof deliveryDateId;
export type MenaStarterLaunch = MenaStarterId | CalculatorStarterId;
const starterIds = ['receipt-voucher', 'tax-invoice', 'quotation', 'hr-certificate', 'attendance-sheet', 'leave-request', 'eosb-settlement', 'delivery-note'] as const satisfies readonly MenaStarterId[];
const starterHash = '#mena-starter=';

export function isMenaStarter(id: string): id is MenaStarterId {
  return starterIds.some(starter => starter === id);
}

export function menaStarterFromHash(hash: string) {
  if (!hash.startsWith(starterHash)) return;
  const id = hash.slice(starterHash.length);
  return id === eosbEstimateId || id === deliveryDateId || isMenaStarter(id) ? id : undefined;
}

export function menaStarterHash(id: MenaStarterLaunch) {
  return starterHash + id;
}
