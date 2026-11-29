import type { ReactNode } from 'react';

type Locale = 'en' | 'ar';
type Tone = 'fail' | 'warn' | 'neutral' | 'pass';

type ProofRow = {
  tool: string;
  badge: string;
  tone: Tone;
  result: ReactNode;
  model: ReactNode;
  highlight?: boolean;
};

const ltr = (value: string) => <bdi dir="ltr" className="ltr-token">{value}</bdi>;

function getProofCopy(locale: Locale): {
  eyebrow: string;
  heading: string;
  lead: ReactNode;
  columns: readonly [string, string, string, string];
  rows: readonly ProofRow[];
  footnote: ReactNode;
} {
  if (locale === 'ar') {
    return {
      eyebrow: 'اختبار حقيقي على نفس القالب والجدول',
      heading: 'لماذا تفشل أدوات تعبئة PDF التقليدية مع النصوص العربية؟',
      lead: (
        <>
          اختبرنا نفس قالب {ltr('AcroForm PDF')} مع جدول {ltr('CSV')} عربي اصطناعي يضمّ الأسماء{' '}
          <strong>ليلى حسن</strong> و<strong>أحمد سالم</strong> ومعرّفات بأصفار بادئة{' '}
          {ltr('00123')} و{ltr('00007')}. هذه النتائج المرصودة فعليًا لكل أداة:
        </>
      ),
      columns: ['الأداة', 'النتيجة المرصودة', 'تفاصيل الاختبار الفعلي', 'النموذج والتكلفة'],
      rows: [
        {
          tool: 'FillPDFfromCSV',
          badge: '0 ملفات PDF',
          tone: 'fail',
          result: (
            <>
              توقّف بخطأ ترميز {ltr('WinAnsi cannot encode Arabic')} قبل إنشاء أي ملف، مما أنتج{' '}
              <strong>0 ملفات PDF مُصدَّرة</strong>.
            </>
          ),
          model: 'فشل كامل مع الأحرف العربية',
        },
        {
          tool: 'PDFRally',
          badge: 'قصّ الحروف العربية',
          tone: 'warn',
          result: (
            <>
              صدّر ملفّين فقط، لكنه <strong>قصّ ذيول الحروف العربية (ن / ى / ي / م)</strong> أسفل
              صندوق المظهر {ltr('y=1..19')} فاختفت نقطتا الياء ({ltr('ي')}).
            </>
          ),
          model: 'يعتمد على الرفع دون فحص حدود الحبر',
        },
        {
          tool: 'JustFill / AutoMailMerge',
          badge: 'سقف اشتراك أو Acrobat',
          tone: 'neutral',
          result: (
            <>
              يفرض {ltr('JustFill')} اشتراكًا شهريًا {ltr('$19/mo')} بسقف {ltr('25')} سجلًا لكل دفعة،
              بينما يتطلّب {ltr('AutoMailMerge')} ترخيصًا بقيمة {ltr('$149')} بالإضافة إلى{' '}
              {ltr('Adobe Acrobat')} المدفوع.
            </>
          ),
          model: (
            <>
              {ltr('$19/mo')} أو {ltr('$149')} + {ltr('Acrobat')}
            </>
          ),
        },
        {
          tool: 'ArabiForm',
          badge: '0 بكسل مقصوص',
          tone: 'pass',
          highlight: true,
          result: (
            <>
              يعمل محليًا بلا رفع ملفات ({ltr("connect-src 'none'")}) مع فحص حدود الحبر عبر{' '}
              {ltr('HarfBuzz')} (<strong>0 بكسل مقصوص</strong>)، ويحفظ الأصفار البادئة{' '}
              {ltr('00123')} و{ltr('00007')} وعلامات التشكيل العربية.
            </>
          ),
          model: (
            <>
              مجاني في المتصفح ({ltr('$0')}) · بدون {ltr('Acrobat')}
            </>
          ),
        },
      ],
      footnote: (
        <>
          النتائج مرصودة من اختبار مقارن مباشر على عينة عربية اصطناعية قابلة للتكرار؛ لا توجد تقييمات
          مصطنعة أو رفع لملفات العملاء.
        </>
      ),
    };
  }

  return {
    eyebrow: 'Real Benchmark · Same AcroForm PDF & Synthetic Arabic CSV',
    heading: 'Why standard PDF form fillers break on Arabic rosters',
    lead: (
      <>
        We ran the same fillable {ltr('AcroForm PDF')} and synthetic Arabic {ltr('CSV')} (
        <span lang="ar" dir="rtl">ليلى حسن</span>, <span lang="ar" dir="rtl">أحمد سالم</span>,{' '}
        {ltr('00123')}, {ltr('00007')}) through competing tools. Here is what actually happened:
      </>
    ),
    columns: ['Tool', 'Observed Outcome', 'Actual Test Finding', 'Model / Lock-In'],
    rows: [
      {
        tool: 'FillPDFfromCSV',
        badge: '0 PDFs exported',
        tone: 'fail',
        result: (
          <>
            Crashed immediately with {ltr('WinAnsi cannot encode Arabic')} and produced{' '}
            <strong>0 exported PDFs</strong>.
          </>
        ),
        model: 'Fails on Arabic Unicode',
      },
      {
        tool: 'PDFRally',
        badge: 'Clipped Arabic descenders',
        tone: 'warn',
        result: (
          <>
            Exported 2 PDFs, but <strong>clipped Arabic descenders</strong> (
            <span lang="ar" dir="rtl">ن / ى / ي / م</span>) below appearance box {ltr('y=1..19')}
            — cutting off the dots beneath <span lang="ar" dir="rtl">ي</span>.
          </>
        ),
        model: 'No HarfBuzz ink-bounds check',
      },
      {
        tool: 'JustFill / AutoMailMerge',
        badge: 'Batch cap / Acrobat required',
        tone: 'neutral',
        result: (
          <>
            {ltr('JustFill')} charges {ltr('$19/mo')} with a 25-record batch cap;{' '}
            {ltr('AutoMailMerge')} costs {ltr('$149')} and requires a separate paid{' '}
            {ltr('Adobe Acrobat')} desktop license.
          </>
        ),
        model: (
          <>
            {ltr('$19/mo')} or {ltr('$149')} + {ltr('Acrobat')}
          </>
        ),
      },
      {
        tool: 'ArabiForm',
        badge: '0 clipped pixels',
        tone: 'pass',
        highlight: true,
        result: (
          <>
            Browser-local zero-upload ({ltr("connect-src 'none'")}) with {ltr('HarfBuzz')}{' '}
            ink-bounds pre-flight (<strong>0 clipped pixels</strong>), preserving leading zeros (
            {ltr('00123')}, {ltr('00007')}) and Arabic Tashkeel diacritics.
          </>
        ),
        model: (
          <>
            Free local workbench ({ltr('$0')}) · Zero {ltr('Acrobat')}
          </>
        ),
      },
    ],
    footnote: (
      <>
        Observed directly against our reproducible synthetic Arabic AcroForm fixture—zero
        fabricated testimonials or server uploads.
      </>
    ),
  };
}

export function CompetitorProofCard({ locale, headingId = 'competitor-proof-heading' }: {
  locale: Locale;
  headingId?: string;
}) {
  const copy = getProofCopy(locale);
  const [colTool, colStatus, colFinding, colModel] = copy.columns;
  return (
    <section
      className="proof-card"
      aria-labelledby={headingId}
      data-testid="competitor-proof-card"
    >
      <div className="proof-card-head">
        <p className="editorial-eyebrow">{copy.eyebrow}</p>
        <h2 id={headingId}>{copy.heading}</h2>
        <p className="proof-card-lead">{copy.lead}</p>
      </div>
      <div className="proof-table-wrap">
        <table className="proof-table">
          <thead>
            <tr>
              <th scope="col">{colTool}</th>
              <th scope="col">{colStatus}</th>
              <th scope="col">{colFinding}</th>
              <th scope="col">{colModel}</th>
            </tr>
          </thead>
          <tbody>
            {copy.rows.map((row) => (
              <tr key={row.tool} data-highlight={row.highlight ? 'true' : undefined}>
                <th scope="row" data-label={colTool}>
                  <bdi dir="ltr" className="proof-tool-name">{row.tool}</bdi>
                </th>
                <td data-label={colStatus}>
                  <span className={`proof-badge proof-badge-${row.tone}`}>{row.badge}</span>
                </td>
                <td data-label={colFinding} className="proof-finding">{row.result}</td>
                <td data-label={colModel} className="proof-model">{row.model}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="proof-footnote">{copy.footnote}</p>
    </section>
  );
}
