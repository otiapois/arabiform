import type { WorkbenchLanguage } from '../labels';
import type { MenaStarterId } from '../../core/templates/mena-starters';

export const starterCopy = {
  'receipt-voucher': { en: 'Cash receipt or payment voucher', ar: 'سند قبض أو صرف' },
  'tax-invoice': { en: 'Tax invoice', ar: 'فاتورة ضريبية' },
  quotation: { en: 'Price quotation', ar: 'عرض سعر' },
  'hr-certificate': { en: 'HR experience and salary certificate', ar: 'شهادة خبرة وتعريف بالراتب' },
  'attendance-sheet': { en: 'Monthly attendance sheet', ar: 'سجل الحضور والانصراف الشهري' },
  'leave-request': { en: 'Leave request form', ar: 'نموذج طلب إجازة' },
} satisfies Record<MenaStarterId, { en: string; ar: string }>;

const starterMeta: Partial<Record<MenaStarterId, {
  code: string;
  titleAr: string;
  titleEn: string;
  descEn: string;
  descAr: string;
  chips: readonly { label: string; amber?: boolean; ltr?: boolean }[];
  iconPath: string;
}>> = {
  'receipt-voucher': {
    code: 'RC-001',
    titleAr: 'سند قبض أو صرف',
    titleEn: 'Cash Receipt Voucher',
    descEn: 'Bilingual A4 receipt/payment voucher with automatic Arabic amount-in-words.',
    descAr: 'سند قبض أو صرف A4 ثنائي اللغة مع تفقيط تلقائي للمبلغ بالريال أو الدينار.',
    chips: [{ label: '{{Tafqeet}}', ltr: true }, { label: 'SAR · KWD', ltr: true }],
    iconPath: 'M5 4h14v16H5zM8 8h8M8 12h5M8 16h8',
  },
  'tax-invoice': {
    code: 'INV-001',
    titleAr: 'فاتورة ضريبية',
    titleEn: 'Tax Invoice Template',
    descEn: 'Bilingual 15% sample VAT layout with auto-recalculated totals & Tafqeet.',
    descAr: 'نموذج فاتورة ثنائية اللغة بحساب ضريبة 15% وتفقيط تلقائي للإجمالي.',
    chips: [
      { label: '{{Tafqeet}}', ltr: true },
      { label: 'Non-ZATCA Phase 2', amber: true },
    ],
    iconPath: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6M9 15h4',
  },
  quotation: {
    code: 'QT-001',
    titleAr: 'عرض سعر',
    titleEn: 'Bilingual Quotation',
    descEn: 'Client-ready Arabic/English price proposal supporting 2- and 3-decimal GCC currencies.',
    descAr: 'عرض سعر احترافي بالعربية والإنجليزية يدعم عملات الخليج بمنزلتين وثلاث منازل.',
    chips: [{ label: '{{Tafqeet}}', ltr: true }, { label: 'OMR · AED', ltr: true }],
    iconPath: 'M4 5h16v14H4zM8 9h8M8 13h6M14 16h2',
  },
  'hr-certificate': {
    code: '00123',
    titleAr: 'شهادة خبرة وتعريف بالراتب',
    titleEn: 'HR Experience & Salary',
    descEn: 'Official HR letter preserving leading-zero Employee IDs & Iqama numbers.',
    descAr: 'خطاب موارد بشرية يحفظ الأصفار البادئة لرقم الموظف ورقم الإقامة بدقة.',
    chips: [{ label: '00123', ltr: true }, { label: '0001234567', ltr: true }],
    iconPath: 'M12 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM6 19a6 6 0 0 1 12 0M5 3h14v18H5z',
  },
};

export default function StarterGallerySlot({ language, active, busy, onSelect }: {
  language: WorkbenchLanguage;
  active?: string;
  busy?: boolean;
  onSelect: (id: MenaStarterId) => void;
}) {
  const { arabic, zh } = language;
  return (
    <div className="mena-starter-wrap">
      <div className="mena-starter-intro">
        <p>
          {zh?.starter.intro ?? (arabic
            ? 'اختر قالبًا جاهزًا لتحميل ملف PDF تفاعلي وجدول CSV اصطناعي داخل متصفحك.'
            : 'Load a fillable bilingual A4 PDF template and its synthetic CSV in your browser.')}
        </p>
      </div>
      <ul className="mena-starter-grid" data-testid="mena-starter-gallery">
        {(Object.keys(starterCopy) as MenaStarterId[]).map(id => {
          const meta = starterMeta[id];
          const sampleLabel = zh?.starter.open ?? (arabic ? 'حمِّل القالب + عينة اصطناعية' : 'Load Template + Synthetic Sample');
          const loadedLabel = zh?.starter.loaded ?? (arabic ? 'مُحمَّل الآن · عينة اصطناعية' : 'Loaded · Synthetic Sample');
          if (!meta) {
            return (
              <li key={id}>
                <button type="button" data-testid={'mena-starter-' + id} disabled={busy}
                  aria-current={active === id || undefined} onClick={() => onSelect(id)}>
                  {zh?.starter.names[id] ?? starterCopy[id][arabic ? 'ar' : 'en']} · {active === id ? loadedLabel : sampleLabel}
                </button>
              </li>
            );
          }
          const primaryTitle = zh?.starter.names[id] ?? (arabic ? meta.titleAr : meta.titleEn);
          const secondaryTitle = arabic ? meta.titleEn : meta.titleAr;
          return (
            <li key={id} className="mena-starter-card">
              <button
                type="button"
                className="mena-starter-btn"
                data-testid={'mena-starter-' + id}
                disabled={busy}
                aria-current={active === id || undefined}
                onClick={() => onSelect(id)}
              >
                <span className="mena-doc-thumb" aria-hidden="true">
                  <span className="mena-doc-thumb-top">
                    <span className="mena-doc-icon">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                        <path d={meta.iconPath} />
                      </svg>
                    </span>
                    <span className="mena-doc-code" dir="ltr">{meta.code}</span>
                  </span>
                  <span className="mena-doc-lines">
                    <span className="mena-doc-line mena-doc-line-accent" />
                    <span className="mena-doc-line" />
                    <span className="mena-doc-line mena-doc-line-short" />
                  </span>
                </span>
                <span className="mena-card-body">
                  <span className="mena-card-title">{primaryTitle}</span>
                  <span className="mena-card-sub">
                    <bdi lang={arabic ? 'en' : 'ar'} dir={arabic ? 'ltr' : 'rtl'}>{secondaryTitle}</bdi>
                  </span>
                  <span className="mena-card-sub">{arabic ? meta.descAr : meta.descEn}</span>
                  <span className="mena-card-chips">
                    {meta.chips.map(chip => (
                      <span
                        key={chip.label}
                        className={chip.amber ? 'mena-chip mena-chip-amber' : 'mena-chip'}
                      >
                        {chip.ltr ? (
                          <bdi dir="ltr">{chip.label}</bdi>
                        ) : (
                          arabic && chip.amber ? 'قالب فقط · ليس ZATCA م2' : chip.label
                        )}
                      </span>
                    ))}
                  </span>
                </span>
                <span className="mena-card-cta">
                  {active === id ? loadedLabel : sampleLabel}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
