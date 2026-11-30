import type { ReactNode } from 'react';
import { workbenchPaths } from '../bidi-preflight-route';
import { starterCopy } from '../components/StarterGallerySlot';
import { menaPaths, menaStarterHash } from '../mena-routes';

export const menaLandings = {
  tafqeet: {
    path: menaPaths.tafqeet,
    title: 'تفقيط الأرقام بالريال السعودي وتحويل الرقم إلى كتابة | ArabiForm',
    description: 'حوّل الأرقام إلى كتابة عربية بالريال السعودي وسبع عملات أخرى. جرّب تفقيط الأرقام محليًا وافتح نموذج سند قبض أو فاتورة ببيانات اصطناعية.',
    heading: 'تفقيط الأرقام بالريال السعودي وعملات أخرى',
    summary: 'أدخل مبلغًا لتحويله إلى كلمات عربية. يظهر التفقيط في هذه الصفحة داخل متصفحك.',
    faq: [
      ['ما العملات المتاحة؟', 'الريال السعودي والدرهم الإماراتي والجنيه المصري والدينار الكويتي والريال القطري والدينار البحريني والريال العماني والدولار الأمريكي.'],
      ['كم منزلة عشرية يمكنني إدخالها؟', 'تقبل الأداة ثلاث منازل للدينار الكويتي والبحريني والريال العماني، ومنزلتين للعملات الأخرى.'],
      ['هل ينتقل المبلغ الذي كتبته إلى العينة؟', 'تستخدم نماذج سند القبض والفاتورة جدولًا ببيانات اصطناعية. يمكنك تعديل المبلغ في مساحة العمل قبل التصدير.'],
    ],
    starters: ['receipt-voucher', 'tax-invoice'],
  },
  receipt: {
    path: menaPaths.receipt,
    title: 'نموذج سند قبض وسند صرف PDF قابل للتعبئة | ArabiForm',
    description: 'جرّب نموذج سند قبض أو سند صرف PDF ثنائي اللغة. افتح عينة إيصال استلام نقدية مع جدول CSV وتفقيط المبلغ داخل المتصفح.',
    heading: 'نموذج سند قبض وسند صرف PDF',
    summary: 'افتح نموذج سند قبض أو إيصال استلام نقدية قابلًا للتعبئة مع جدول اصطناعي. استخدم الحقول لتسجيل سند قبض أو سند صرف بالعربية والإنجليزية.',
    faq: [
      ['هل يمكنني تعبئة عدة سندات؟', 'نعم. استخدم نموذج PDF وجدول CSV في مساحة العمل. يمكنك معاينة كل سجل وتنزيل ملف لكل صف جاهز.'],
      ['كيف يُكتب المبلغ بالحروف؟', 'تحسب مساحة العمل التفقيط من المبلغ والعملة لكل صف، ثم تضع النتيجة في حقل المبلغ بالحروف في النموذج.'],
    ],
    starters: ['receipt-voucher'],
  },
  invoice: {
    path: menaPaths.invoice,
    title: 'نموذج فاتورة ضريبية وعرض سعر PDF | ArabiForm',
    description: 'جرّب نموذج فاتورة ضريبية أو عرض سعر بالعربية والإنجليزية. افتح PDF قابلًا للتعبئة مع CSV اصطناعي وتفقيط المبالغ محليًا.',
    heading: 'نموذج فاتورة ضريبية وعرض سعر PDF',
    summary: 'اختر نموذج فاتورة ضريبية أو عرض سعر قابلًا للتعبئة بالعربية والإنجليزية، مع جدول اصطناعي للتجربة.',
    scope: 'يحسب نموذج الفاتورة في هذه العينة الضريبة بمعدل 15٪ لأغراض التعبئة والتنسيق. لا يدعم إصدار الفواتير الإلكترونية أو التوقيع التشفيري أو إثبات الامتثال لمتطلبات المرحلة الثانية لدى هيئة الزكاة والضريبة والجمارك (ZATCA).',
    faq: [
      ['كيف أجرّب النموذج؟', 'افتح عينة الفاتورة أو عرض السعر. تُحمَّل نسخة PDF وجدول CSV الاصطناعيان في مساحة العمل لتراجع الصفوف وتصدّر ملفاتك.'],
      ['هل يكتب النموذج المبلغ بالحروف؟', 'نعم. تحسب مساحة العمل التفقيط من المبلغ والعملة في عرض السعر، ومن الإجمالي بعد الضريبة والعملة في عينة الفاتورة.'],
    ],
    starters: ['tax-invoice', 'quotation'],
  },
} as const;

export type MenaLandingKind = keyof typeof menaLandings;

export function MenaDocLandingShell({ kind, href, children }: {
  kind: MenaLandingKind;
  href: (path: string) => string;
  children?: ReactNode;
}) {
  const copy = menaLandings[kind];
  return (
    <main data-mena-landing={kind}>
      <h1>{copy.heading}</h1>
      <p>{copy.summary}</p>
      {children}
      {'scope' in copy && <p>{copy.scope}</p>}
      <section aria-labelledby="mena-samples-heading">
        <h2 id="mena-samples-heading">جرّب قالب PDF ببيانات اصطناعية</h2>
        <ul>
          {copy.starters.map(id => (
            <li key={id}>
              <a href={href(workbenchPaths.ar) + menaStarterHash(id)} data-testid={'launch-mena-' + id}>
                جرّب {starterCopy[id].ar} <bdi dir="ltr">PDF</bdi>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="mena-faq-heading">
        <h2 id="mena-faq-heading">أسئلة شائعة</h2>
        <dl>
          {copy.faq.map(([question, answer]) => (
            <div key={question}><dt>{question}</dt><dd>{answer}</dd></div>
          ))}
        </dl>
      </section>
      <nav aria-label="روابط أدوات ArabiForm">
        <ul>
          <li><a href={href(workbenchPaths.ar)}>افتح مساحة العمل</a></li>
          {kind !== 'tafqeet' && <li><a href={href(menaPaths.tafqeet)}>تفقيط الأرقام</a></li>}
          {kind !== 'receipt' && <li><a href={href(menaPaths.receipt)}>دليل سند القبض والصرف</a></li>}
          {kind !== 'invoice' && <li><a href={href(menaPaths.invoice)}>دليل الفاتورة وعرض السعر</a></li>}
        </ul>
      </nav>
    </main>
  );
}
