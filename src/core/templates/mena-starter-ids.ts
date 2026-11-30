export const MENA_STARTER_IDS = ['receipt-voucher', 'tax-invoice', 'quotation', 'hr-certificate',
  'attendance-sheet', 'leave-request', 'eosb-settlement', 'delivery-note', 'purchase-order', 'salary-payslip'] as const;
export type MenaStarterId = typeof MENA_STARTER_IDS[number];
