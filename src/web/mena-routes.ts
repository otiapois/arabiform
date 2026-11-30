import type { MenaStarterId } from '../core/templates/mena-starters';

export const menaPaths = {
  tafqeet: '/ar/tafqeet-numbers-to-arabic-words',
  receipt: '/ar/arabic-receipt-voucher-pdf',
  invoice: '/ar/arabic-tax-invoice-quote-pdf',
  hr: '/ar/arabic-hr-attendance-leave-pdf',
} as const;

const starterIds = ['receipt-voucher', 'tax-invoice', 'quotation', 'hr-certificate', 'attendance-sheet', 'leave-request'] as const satisfies readonly MenaStarterId[];
const starterHash = '#mena-starter=';

export function isMenaStarter(id: string): id is MenaStarterId {
  return starterIds.some(starter => starter === id);
}

export function menaStarterFromHash(hash: string) {
  const id = hash.slice(starterHash.length);
  return hash.startsWith(starterHash) && isMenaStarter(id) ? id : undefined;
}

export function menaStarterHash(id: MenaStarterId) {
  return starterHash + id;
}
