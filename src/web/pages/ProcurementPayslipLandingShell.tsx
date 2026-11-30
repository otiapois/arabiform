import { workbenchPaths } from '../bidi-preflight-route';
import { companionPaths, menaStarterHash } from '../mena-routes';

export const procurementPayrollLanding = {
  path: companionPaths.procurementPayroll,
  lang: 'ar',
  title: 'قالب أمر شراء وكشف راتب عربي PDF | ArabiForm',
  description: 'افتح قالب أمر شراء أو كشف راتب ثنائي اللغة مع بيانات CSV اصطناعية. عاين التفقيط والتاريخ الهجري، وصدّر ملفات PDF داخل المتصفح.',
  heading: 'قوالب أمر شراء وكشف راتب بصيغة PDF',
  faq: [
    ['هل يظل رقم أمر الشراء كما كتبته؟', 'نعم، عند حفظ الرقم كنص في الجدول، يبقى مثل PO-00123 عند التعبئة.'],
    ['كيف تُعرض مبالغ كشف الراتب والتاريخ؟', 'يشمل المثال الراتب الأساسي وبدلي السكن والنقل والتأمينات والاستقطاعات. يُفَقَّط صافي الراتب من عمود المبلغ والعملة، ويُشتق التاريخ الهجري الحسابي من التاريخ الميلادي. راجع الصافي والتاريخ قبل اعتماد الكشف.'],
    ['هل تُرفع بيانات الرواتب أو المشتريات؟', 'يمكن تشغيل القالب بعينة اصطناعية أو استخدام جدولك. يقرأ المتصفح الملفات ويُنشئ ملفات PDF محليًا.'],
  ],
} as const;

export function ProcurementPayslipLandingShell({ href }: { href: (path: string) => string }) {
  const workbench = href(workbenchPaths.ar);
  return (
    <main>
      <h1>{procurementPayrollLanding.heading}</h1>
      <p>{procurementPayrollLanding.description}</p>
      <section aria-labelledby="purchase-order-heading">
        <h2 id="purchase-order-heading">أمر شراء ثنائي اللغة</h2>
        <p>بيانات المورد وجدول البنود والكميات وتفقيط الإجمالي، مع حفظ رقم الأمر مثل <bdi dir="ltr">PO-00123</bdi>.</p>
        <a href={workbench + menaStarterHash('purchase-order')}>افتح أمر الشراء مع عينة اصطناعية</a>
      </section>
      <section aria-labelledby="salary-payslip-heading">
        <h2 id="salary-payslip-heading">كشف راتب ثنائي اللغة</h2>
        <p>مفردات مرتب تشمل البدلات والتأمينات والاستقطاعات والصافي، مع تفقيط الصافي وحساب التاريخ الهجري لكل صف.</p>
        <a href={workbench + menaStarterHash('salary-payslip')}>افتح كشف الراتب مع عينة اصطناعية</a>
      </section>
      <section aria-labelledby="procurement-payroll-faq">
        <h2 id="procurement-payroll-faq">أسئلة شائعة</h2>
        <dl>{procurementPayrollLanding.faq.map(([question, answer]) => <div key={question}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl>
      </section>
      <nav aria-label="أدوات ArabiForm">
        <ul>
          <li><a href={workbench}>مساحة عمل تعبئة ملفات PDF</a></li>
          <li><a href={href(companionPaths.nitaqat)}>حاسبة نسبة التوطين التقديرية</a></li>
        </ul>
      </nav>
    </main>
  );
}
