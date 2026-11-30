import type { WorkbenchLanguage } from '../labels';
import type { MenaStarterId } from '../../core/templates/mena-starters';

export const starterCopy = {
  'receipt-voucher': { en: 'Cash receipt or payment voucher', ar: 'سند قبض أو صرف' },
  'tax-invoice': { en: 'Tax invoice', ar: 'فاتورة ضريبية' },
  quotation: { en: 'Price quotation', ar: 'عرض سعر' },
  'hr-certificate': { en: 'HR experience and salary certificate', ar: 'شهادة خبرة وتعريف بالراتب' },
  'attendance-sheet': { en: 'Monthly attendance sheet', ar: 'سجل الحضور والانصراف الشهري' },
  'leave-request': { en: 'Leave request form', ar: 'نموذج طلب إجازة' },
  'eosb-settlement': { en: 'Final Settlement Voucher', ar: 'مخالصة نهاية خدمة' },
  'delivery-note': { en: 'Warehouse Delivery Note', ar: 'سند تسليم مخازن' },
  'purchase-order': { en: 'Purchase Order', ar: 'أمر شراء' },
  'salary-payslip': { en: 'Salary Payslip', ar: 'كشف راتب' },
} satisfies Record<MenaStarterId, { en: string; ar: string }>;

const starterMeta: Record<MenaStarterId, {
  code: string;
  group: 'finance' | 'hr' | 'ops';
  titleAr: string;
  titleEn: string;
  descEn: string;
  descAr: string;
  descZh: string;
  chips: readonly { label: string; labelAr?: string; labelZh?: string; amber?: boolean; ltr?: boolean }[];
  iconPath: string;
  previewKind?: 'calendar' | 'leave' | 'settlement' | 'delivery';
}> = {
  'receipt-voucher': {
    code: 'RC-001',
    group: 'finance',
    titleAr: 'سند قبض أو صرف',
    titleEn: 'Cash Receipt Voucher',
    descEn: 'Bilingual A4 receipt/payment voucher with automatic Arabic amount-in-words.',
    descAr: 'سند قبض أو صرف A4 ثنائي اللغة مع تفقيط تلقائي للمبلغ بالريال أو الدينار.',
    descZh: '双语 A4 收付款凭单，自动生成阿拉伯语大写金额并支持海湾多币种。',
    chips: [{ label: '{{Tafqeet}}', ltr: true }, { label: 'SAR · KWD', ltr: true }],
    iconPath: 'M5 4h14v16H5zM8 8h8M8 12h5M8 16h8',
  },
  'tax-invoice': {
    code: 'INV-001',
    group: 'finance',
    titleAr: 'فاتورة ضريبية',
    titleEn: 'Tax Invoice Template',
    descEn: 'Bilingual 15% sample VAT layout with auto-recalculated totals & Tafqeet.',
    descAr: 'نموذج فاتورة ثنائية اللغة بحساب ضريبة 15% وتفقيط تلقائي للإجمالي.',
    descZh: '双语 15% 税额排版模板，自动重算含税总额及阿拉伯语大写金额。',
    chips: [
      { label: '{{Tafqeet}}', ltr: true },
      { label: 'Non-ZATCA Phase 2', labelAr: 'قالب فقط · ليس ZATCA م2', labelZh: '仅排版 · 非 ZATCA 二期', amber: true },
    ],
    iconPath: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6M9 15h4',
  },
  quotation: {
    code: 'QT-001',
    group: 'finance',
    titleAr: 'عرض سعر',
    titleEn: 'Bilingual Quotation',
    descEn: 'Client-ready Arabic/English price proposal supporting 2- and 3-decimal GCC currencies.',
    descAr: 'عرض سعر احترافي بالعربية والإنجليزية يدعم عملات الخليج بمنزلتين وثلاث منازل.',
    descZh: '阿英双语客户报价单，支持 2 位及 3 位小数的海湾国家货币格式。',
    chips: [{ label: '{{Tafqeet}}', ltr: true }, { label: 'OMR · AED', ltr: true }],
    iconPath: 'M4 5h16v14H4zM8 9h8M8 13h6M14 16h2',
  },
  'hr-certificate': {
    code: '00123',
    group: 'hr',
    titleAr: 'شهادة خبرة وتعريف بالراتب',
    titleEn: 'HR Experience & Salary',
    descEn: 'Official HR letter preserving leading-zero Employee IDs & Iqama numbers.',
    descAr: 'خطاب موارد بشرية يحفظ الأصفار البادئة لرقم الموظف ورقم الإقامة بدقة.',
    descZh: '正式双语在职与薪资证明，完整保留员工号与居留证号前导零。',
    chips: [{ label: '00123', ltr: true }, { label: '0001234567', ltr: true }],
    iconPath: 'M12 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM6 19a6 6 0 0 1 12 0M5 3h14v18H5z',
  },
  'attendance-sheet': {
    code: 'ATT-31',
    group: 'hr',
    titleAr: 'سجل الحضور والانصراف الشهري',
    titleEn: 'Employee Attendance Sheet',
    descEn: '31-day bilingual monthly check-in/out grid preserving leading-zero IDs.',
    descAr: 'جدول حضور وانصراف شهري لـ 31 يومًا مع حفظ الأصفار البادئة لرقم الموظف والإقامة.',
    descZh: '31 天双语月度考勤打卡表，精准保留员工编号与居留证号前导零。',
    chips: [{ label: '31 Days', ltr: true }, { label: '00123', ltr: true }],
    iconPath: 'M4 6h16v14H4zM4 10h16M9 4v4M15 4v4M9 14h2M13 14h2M9 17h2',
    previewKind: 'calendar',
  },
  'leave-request': {
    code: 'LV-001',
    group: 'hr',
    titleAr: 'نموذج طلب إجازة',
    titleEn: 'Official Leave Request',
    descEn: 'Bilingual HR leave dates, reason & approval form with intact Iqama IDs.',
    descAr: 'نموذج طلب إجازة ثنائي اللغة بالتواريخ والسبب والموافقة وحفظ رقم الإقامة.',
    descZh: '双语员工请假日期、事由与审批表，完整保留居留证及工号前导零。',
    chips: [{ label: '0001234567', ltr: true }, { label: 'A4 · HR', ltr: true }],
    iconPath: 'M5 4h14v16H5zM8 9h8M8 13h5M13 16l2 2 4-4',
    previewKind: 'leave',
  },
  'eosb-settlement': {
    code: 'EOSB-01',
    group: 'hr',
    titleAr: starterCopy['eosb-settlement'].ar,
    titleEn: starterCopy['eosb-settlement'].en,
    descEn: 'Bilingual voucher for estimated Saudi end-of-service benefits with Arabic amount-in-words.',
    descAr: 'مخالصة ثنائية اللغة للمبلغ التقديري لمكافأة نهاية الخدمة مع التفقيط.',
    descZh: '双语离职结算凭单，支持沙特离职补偿估算及阿拉伯语大写金额。',
    chips: [{ label: '{{Tafqeet}}', ltr: true }, { label: 'SAR', ltr: true }],
    iconPath: 'M5 4h14v16H5zM8 8h8M8 12h5M14 16h2M8 16h3',
    previewKind: 'settlement',
  },
  'delivery-note': {
    code: 'DN-001',
    group: 'ops',
    titleAr: starterCopy['delivery-note'].ar,
    titleEn: starterCopy['delivery-note'].en,
    descEn: 'Bilingual delivery note that derives the Hijri date from the Gregorian date in each row.',
    descAr: 'سند تسليم ثنائي اللغة يحسب التاريخ الهجري من التاريخ الميلادي في كل صف.',
    descZh: '双语仓库交付单，根据每行的公历日期计算伊斯兰历日期。',
    chips: [{ label: '{{HijriDate}}', ltr: true }, { label: '00123', ltr: true }],
    iconPath: 'M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-.1M17 19a2 2 0 1 0 0-.1',
    previewKind: 'delivery',
  },
  'purchase-order': {
    code: 'PO-00123',
    group: 'finance',
    titleAr: starterCopy['purchase-order'].ar,
    titleEn: starterCopy['purchase-order'].en,
    descEn: 'Bilingual purchase order with supplier, items, quantities and Arabic amount-in-words.',
    descAr: 'أمر شراء ثنائي اللغة ببيانات المورد والبنود والكميات وتفقيط الإجمالي.',
    descZh: '双语采购订单，包含供应商、采购项、数量和阿拉伯语大写金额。',
    chips: [{ label: '{{Tafqeet}}', ltr: true }, { label: 'SAR · KWD', ltr: true }],
    iconPath: 'M5 4h14v16H5zM8 8h8M8 12h5M8 16h8',
    previewKind: 'delivery',
  },
  'salary-payslip': {
    code: 'PS-00123',
    group: 'hr',
    titleAr: starterCopy['salary-payslip'].ar,
    titleEn: starterCopy['salary-payslip'].en,
    descEn: 'Bilingual payslip with earnings, deductions, net pay and a calculated Hijri date.',
    descAr: 'كشف راتب ثنائي اللغة يشمل البدلات والاستقطاعات والصافي والتاريخ الهجري الحسابي.',
    descZh: '双语工资单，含收入、扣款、实发额和换算后的伊斯兰教历日期。',
    chips: [{ label: '{{Tafqeet}}', ltr: true }, { label: '{{HijriDate}}', ltr: true }],
    iconPath: 'M5 4h14v16H5zM8 8h8M8 12h5M8 16h8',
    previewKind: 'settlement',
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
          const primaryTitle = zh?.starter.names[id] ?? (arabic ? meta.titleAr : meta.titleEn);
          const secondaryTitle = arabic ? meta.titleEn : meta.titleAr;
          const description = zh ? meta.descZh : arabic ? meta.descAr : meta.descEn;
          return (
            <li key={id} className="mena-starter-card" data-group={meta.group}>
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
                    <bdi className="mena-doc-code" dir="ltr">{meta.code}</bdi>
                  </span>
                  {meta.previewKind === 'calendar' ? (
                    <span className="mena-doc-calendar">
                      <span className="mena-cal-cell mena-cal-on" />
                      <span className="mena-cal-cell mena-cal-on" />
                      <span className="mena-cal-cell mena-cal-on" />
                      <span className="mena-cal-cell" />
                      <span className="mena-cal-cell mena-cal-on" />
                      <span className="mena-cal-cell mena-cal-on" />
                      <span className="mena-cal-cell" />
                      <span className="mena-cal-cell mena-cal-on" />
                      <span className="mena-cal-cell mena-cal-on" />
                      <span className="mena-cal-cell mena-cal-on" />
                      <span className="mena-cal-cell mena-cal-on" />
                      <span className="mena-cal-cell" />
                      <span className="mena-cal-cell mena-cal-on" />
                      <span className="mena-cal-cell mena-cal-on" />
                    </span>
                  ) : meta.previewKind === 'settlement' ? (
                    <span className="mena-doc-lines">
                      <span className="mena-doc-amount">
                        <span className="mena-doc-amount-figure" />
                        <span className="mena-doc-stamp" />
                      </span>
                      <span className="mena-doc-line mena-doc-line-accent" />
                      <span className="mena-doc-line mena-doc-line-short" />
                    </span>
                  ) : meta.previewKind === 'delivery' ? (
                    <span className="mena-doc-table">
                      <span className="mena-doc-th" /><span className="mena-doc-th" /><span className="mena-doc-th" />
                      <span /><span /><span />
                      <span /><span /><span />
                    </span>
                  ) : meta.previewKind === 'leave' ? (
                    <span className="mena-doc-lines">
                      <span className="mena-doc-leave-bar">
                        <span className="mena-doc-line mena-doc-line-accent" />
                        <span className="mena-doc-stamp" />
                      </span>
                      <span className="mena-doc-line mena-doc-line-short" />
                    </span>
                  ) : (
                    <span className="mena-doc-lines">
                      <span className="mena-doc-line mena-doc-line-accent" />
                      <span className="mena-doc-line" />
                      <span className="mena-doc-line mena-doc-line-short" />
                    </span>
                  )}
                </span>
                <span className="mena-card-body">
                  <span className="mena-card-title">{primaryTitle}</span>
                  <span className="mena-card-sub mena-card-alt-title">
                    <bdi lang={arabic ? 'en' : 'ar'} dir={arabic ? 'ltr' : 'rtl'}>{secondaryTitle}</bdi>
                  </span>
                  <span className="mena-card-sub mena-card-desc">{description}</span>
                  <span className="mena-card-chips">
                    {meta.chips.map(chip => (
                      <span
                        key={chip.label}
                        className={chip.amber ? 'mena-chip mena-chip-amber' : 'mena-chip'}
                      >
                        {chip.ltr ? (
                          <bdi dir="ltr">{chip.label}</bdi>
                        ) : (
                          zh && chip.labelZh ? chip.labelZh : arabic && chip.labelAr ? chip.labelAr : chip.label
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
