import { bidiPreflightDemoHash, bidiPreflightPaths, workbenchPaths } from '../bidi-preflight-route';

export const bidiPreflightLandings = {
  en: {
    path: bidiPreflightPaths.en,
    lang: 'en',
    title: 'Arabic PDF BiDi and Print Preflight | ArabiForm',
    description: 'Check the direction of Arabic text mixed with English and numbers, plus PDF page boxes and print clearance. Try the browser-local synthetic stress sample.',
    heading: 'Arabic PDF BiDi and print preflight',
    summary: 'Check how Arabic text reads beside English and numbers, and inspect page margins before printing.',
    demo: 'Try the synthetic mixed-BiDi stress sample',
    guide: 'What the preflight checks',
    paragraphs: [
      'The text check flags mixed-direction patterns in the roster, including numbers next to punctuation and hidden direction marks. Review each finding in context before applying the available corrections.',
      'The print check shows the page boxes, safe margin and font information. Use the synthetic PDF and roster to see the checks and the rendered PDF in your browser.',
    ],
    faq: [
      ['Does this check Arabic spelling?', 'The text check reports direction and rendering risks. Review the spelling and intended reading order separately.'],
      ['Do I need to upload my PDF or roster?', 'The workbench reads the files you select and performs the checks in your browser. The synthetic sample opens with fictional data.'],
    ],
    guideLink: 'Fill Arabic PDF forms with a roster',
    otherLanguage: 'العربية',
  },
  ar: {
    path: bidiPreflightPaths.ar,
    lang: 'ar',
    title: 'فحص اتجاه النص العربي والطباعة في PDF | ArabiForm',
    description: 'افحص اتجاه النص العربي عند مزجه بالإنجليزية والأرقام، وراجع حدود صفحات PDF وهوامش الطباعة. جرّب العينة الاصطناعية داخل متصفحك.',
    heading: 'فحص اتجاه النص العربي والطباعة في ملفات PDF',
    summary: 'تحقّق من ترتيب النص العربي إلى جانب الإنجليزية والأرقام، وراجع هوامش الصفحات قبل الطباعة.',
    demo: 'جرّب العينة الاصطناعية لاختبار النص المختلط الاتجاه',
    guide: 'ما الذي يشمله الفحص؟',
    paragraphs: [
      'يرصد فحص النص أنماطًا قد تربك ترتيب القراءة في الجدول، مثل الأرقام المجاورة لعلامات الترقيم ومحارف الاتجاه المخفية. راجع كل ملاحظة في سياقها قبل تطبيق التصحيحات المتاحة.',
      'يعرض فحص الطباعة حدود الصفحات والهامش الآمن ومعلومات الخطوط. استخدم ملف PDF والجدول الاصطناعيين لتجربة الفحص ومعاينة الملف داخل متصفحك.',
    ],
    faq: [
      ['هل يدقّق الفحص الإملاء العربي؟', 'يعرض فحص النص مشكلات الاتجاه والعرض المحتملة. راجع الإملاء وترتيب القراءة المقصود على حدة.'],
      ['هل أحتاج إلى رفع ملف PDF أو جدول البيانات؟', 'تقرأ واجهة العمل الملفات التي تختارها وتجري الفحص داخل متصفحك. وتفتح العينة الاصطناعية ببيانات خيالية.'],
    ],
    guideLink: 'دمج بيانات الجداول في ملفات PDF',
    otherLanguage: 'English',
  },
} as const;

export function BidiPreflightLandingShell({ locale, href }: {
  locale: keyof typeof bidiPreflightLandings;
  href: (path: string) => string;
}) {
  const copy = bidiPreflightLandings[locale];
  const other = locale === 'ar' ? 'en' : 'ar';
  return (
    <main>
      <h1>{copy.heading}</h1>
      <p>{copy.summary}</p>
      <p><a href={href(workbenchPaths[locale]) + bidiPreflightDemoHash}>{copy.demo}</a></p>
      <h2>{copy.guide}</h2>
      {copy.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
      <h3>{locale === 'ar' ? 'أسئلة شائعة' : 'Frequently asked questions'}</h3>
      <dl>{copy.faq.map(([question, answer]) => <div key={question}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl>
      <ul>
        <li><a href={href(locale === 'ar' ? workbenchPaths.ar : '/arabic-pdf-form-filler')}>{copy.guideLink}</a></li>
        <li><a href={href(bidiPreflightPaths[other])} lang={other}>{copy.otherLanguage}</a></li>
      </ul>
    </main>
  );
}
