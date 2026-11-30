import { workbenchPaths } from '../bidi-preflight-route';
import { menaPaths, menaStarterHash } from '../mena-routes';

const samples = [
  ['attendance-sheet', 'سجل الحضور والانصراف الشهري'],
  ['leave-request', 'نموذج طلب إجازة'],
] as const;

export const hrLanding = {
  path: menaPaths.hr,
  lang: 'ar',
  title: 'نموذج حضور وانصراف الموظفين وطلب إجازة PDF | ArabiForm',
  description: 'جرّب سجل الحضور والانصراف الشهري ونموذج طلب إجازة PDF. املأ النموذج ثنائي اللغة من جدول CSV أو Excel داخل المتصفح.',
  heading: 'نموذج حضور وانصراف الموظفين ونموذج طلب إجازة PDF',
  faq: [
    ['ما الذي تتضمنه العينة؟', 'لكل قالب نموذج PDF قابل للتعبئة وجدول CSV اصطناعي بأسماء وأرقام خيالية.'],
    ['هل تبقى الأصفار في أول رقم الموظف؟', 'نعم. يخزّن النموذج رقم الموظف كنص، مثل 00123. إذا سبق أن حذفت الأصفار في Excel، راجع الرقم وأعد إدخاله كنص.'],
  ],
} as const;

export function HrLandingShell({ href }: { href: (path: string) => string }) {
  return (
    <main className="shell" data-mena-landing="hr">
      <h1>{hrLanding.heading}</h1>
      <p>قالبان قابلان للتعبئة بالعربية والإنجليزية. راجع كل صف داخل المتصفح ثم نزّل ملفات <bdi dir="ltr">PDF</bdi> الجاهزة.</p>
      <ul>
        {samples.map(([id, name]) => (
          <li key={id}>
            <a href={href(workbenchPaths.ar) + menaStarterHash(id)} data-testid={'launch-mena-' + id}>
              جرّب {name} (عينة اصطناعية)
            </a>
          </li>
        ))}
      </ul>
      <section aria-labelledby="hr-faq">
        <h2 id="hr-faq">أسئلة شائعة</h2>
        <dl>{hrLanding.faq.map(([question, answer]) => (
          <div key={question}><dt>{question}</dt><dd>{answer}</dd></div>
        ))}</dl>
      </section>
      <nav aria-label="روابط ArabiForm">
        <a href={href(workbenchPaths.ar)}>افتح مساحة العمل بالعربية</a>
      </nav>
    </main>
  );
}
