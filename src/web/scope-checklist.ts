import { saveDownload } from './resources';

const scopeChecklist = {
  en: [
    'ArabiForm — PDF mail merge scope checklist',
    '',
    '[ ] Confirm the input is an unsigned, unencrypted PDF with editable AcroForm text fields, checkboxes, dropdowns, or radio buttons.',
    '[ ] Identify the master PDF version and list required, optional and unchanged fields.',
    '[ ] Confirm spreadsheet columns and which IDs must remain text with leading zeros.',
    '[ ] Include representative longest values, diacritics, mixed scripts and multiline text.',
    '[ ] Confirm the minimum readable font size and review each flagged row.',
    '[ ] Confirm filename pattern, ZIP or merged output, and who signs off before distribution.',
    '[ ] Store input files, generated PDFs and audits only where your data policy permits.',
  ].join('\n'),
  ar: [
    'أرابي فورم — قائمة التحقق لدمج بيانات نماذج PDF',
    '',
    '[ ] تأكّد من أن ملف PDF غير موقّع وغير مشفّر ويحتوي على حقول نصية أو مربعات اختيار أو قوائم منسدلة أو أزرار اختيار قابلة للتعديل في AcroForm.',
    '[ ] حدّد إصدار القالب والحقول الإلزامية والاختيارية والحقول التي ستبقى دون تغيير.',
    '[ ] راجع أعمدة الجدول وحدّد الأرقام التي يجب حفظها كنص مع الأصفار في بدايتها.',
    '[ ] أدرج أمثلة على القيم الطويلة والتشكيل والكتابة المختلطة والحقول متعددة الأسطر.',
    '[ ] حدّد أصغر حجم خط يمكن قراءته وراجع كل صف يحتوي على تنبيه.',
    '[ ] حدّد نمط أسماء الملفات وصيغة الإخراج والمسؤول عن اعتماد الدفعة.',
    '[ ] احفظ الملفات والتقارير في المواقع التي تسمح بها سياسة البيانات لديك.',
  ].join('\n'),
};

export function downloadScopeChecklist(arabic: boolean) {
  saveDownload(scopeChecklist[arabic ? 'ar' : 'en'], 'arabiform-scope-checklist.txt', 'text/plain;charset=utf-8');
}
