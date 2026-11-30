import type { MenaStarterId } from '../../core/templates/mena-starters';

export const starterCopy = {
  'receipt-voucher': { en: 'Cash receipt or payment voucher', ar: 'سند قبض أو صرف' },
  'tax-invoice': { en: 'Tax invoice', ar: 'فاتورة ضريبية' },
  quotation: { en: 'Price quotation', ar: 'عرض سعر' },
  'hr-certificate': { en: 'HR experience and salary certificate', ar: 'شهادة خبرة وتعريف بالراتب' },
} satisfies Record<MenaStarterId, { en: string; ar: string }>;

export default function StarterGallerySlot({ arabic, active, busy, onSelect }: {
  arabic: boolean;
  active?: string;
  busy?: boolean;
  onSelect: (id: MenaStarterId) => void;
}) {
  return (
    <ul data-testid="mena-starter-gallery">
      {(Object.keys(starterCopy) as MenaStarterId[]).map(id => (
        <li key={id}>
          <button type="button" data-testid={'mena-starter-' + id} disabled={busy}
            aria-current={active === id || undefined} onClick={() => onSelect(id)}>
            {arabic ? starterCopy[id].ar + ' · عينة اصطناعية' : starterCopy[id].en + ' · Synthetic Sample'}
          </button>
        </li>
      ))}
    </ul>
  );
}
