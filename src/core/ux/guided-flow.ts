type Bilingual = Readonly<{ en: string; ar: string }>;

type QuickStartGoal = Readonly<{
  mode: 'fill' | 'create' | 'design' | 'packet' | 'compare-batches' | 'extract';
  alternateMode?: 'verify';
  title: Bilingual;
  description: Bilingual;
}>;

export const QUICK_START_GOALS: readonly QuickStartGoal[] = [
  {
    mode: 'fill',
    title: { en: 'Fill a form from CSV/Excel', ar: 'تعبئة نموذج من جدول بيانات' },
    description: { en: 'Make one filled copy of your form for each row in your list.', ar: 'أنشئ نسخة معبّأة من نموذجك لكل صف في قائمتك.' },
  },
  {
    mode: 'create',
    title: { en: 'Create a new bilingual form', ar: 'إنشاء نموذج جديد ثنائي اللغة' },
    description: { en: 'Start with a ready-to-edit form in Arabic and English.', ar: 'ابدأ بنموذج جاهز للتعديل بالعربية والإنجليزية.' },
  },
  {
    mode: 'design',
    title: { en: 'Add fields to a flat PDF', ar: 'إضافة حقول إلى ملف غير قابل للتعبئة' },
    description: { en: 'Add spaces to type or tick boxes on a PDF that has none.', ar: 'أضف أماكن للكتابة أو مربعات للاختيار إلى ملف لا يحتوي عليها.' },
  },
  {
    mode: 'packet',
    title: { en: 'Combine multi-form packets', ar: 'جمع عدة نماذج في ملف واحد' },
    description: { en: 'Fill several forms and combine them into one file per person.', ar: 'عبّئ عدة نماذج واجمعها في ملف واحد لكل شخص.' },
  },
  {
    mode: 'compare-batches',
    title: { en: 'Reprint only changed PDFs', ar: 'إعادة طباعة الملفات التي تغيّرت فقط' },
    description: { en: 'Compare two batches and print just the new or changed files.', ar: 'قارن دفعتين واطبع الملفات الجديدة أو التي تغيّرت فقط.' },
  },
  {
    mode: 'extract',
    alternateMode: 'verify',
    title: { en: 'Extract data or check a receipt', ar: 'استخراج البيانات أو التحقق من إيصال' },
    description: { en: 'Copy answers into a spreadsheet or check that files match a receipt.', ar: 'انسخ الإجابات إلى جدول بيانات أو تحقّق من مطابقة الملفات للإيصال.' },
  },
];

export type GuidedFlowInput = Readonly<{
  hasTemplate: boolean;
  hasRoster: boolean;
  checking?: boolean;
  processingBlocked?: boolean;
  lookupHeld?: boolean;
  flaggedRows?: number;
  emptySubset?: boolean;
  canDownloadZip?: boolean;
  canDownloadPdf?: boolean;
  redacted?: boolean;
}>;

type GuidedStep = Readonly<(
  | { step: 1; status: 'idle' | 'needs-roster' | 'needs-template' }
  | { step: 2; status: 'blocked' | 'ready-with-flags' }
  | { step: 3; status: 'ready-clean' }
) & { nextAction: Bilingual }>;

const messages = {
  idle: { step: 1, status: 'idle', nextAction: {
    en: 'Add a fillable PDF and a CSV or Excel list, or try the sample.',
    ar: 'أضف نموذجًا قابلًا للتعبئة وقائمة بصيغة CSV أو Excel، أو جرّب المثال.',
  } },
  roster: { step: 1, status: 'needs-roster', nextAction: {
    en: 'Add a CSV or Excel list with one row for each filled copy.',
    ar: 'أضف قائمة بصيغة CSV أو Excel، بحيث يكون لكل نسخة صفّ واحد.',
  } },
  template: { step: 1, status: 'needs-template', nextAction: {
    en: 'Add the PDF form you want to fill with this list.',
    ar: 'أضف النموذج الذي تريد تعبئته من هذه القائمة.',
  } },
  lookup: { step: 2, status: 'blocked', nextAction: {
    en: 'Choose matching columns or fix the rows with matching issues in the lookup table.',
    ar: 'اختر عمودَي المطابقة أو صحّح الصفوف التي فيها مشكلات مطابقة في الجدول الإضافي.',
  } },
  checking: { step: 2, status: 'blocked', nextAction: {
    en: 'Wait for the checks to finish, then review your preview.',
    ar: 'انتظر انتهاء الفحص ثم راجع المعاينة.',
  } },
  blocked: { step: 2, status: 'blocked', nextAction: {
    en: 'Review the preview and resolve the issues shown below to unlock downloads.',
    ar: 'راجع المعاينة وعالج المشكلات الموضّحة أدناه لإتاحة التنزيل.',
  } },
  flags: { step: 2, status: 'ready-with-flags', nextAction: {
    en: 'Check the preview and fix the rows marked in red.',
    ar: 'راجع المعاينة وصحّح الصفوف المحدّدة بالأحمر.',
  } },
  maskedFlags: { step: 2, status: 'ready-with-flags', nextAction: {
    en: 'Check the preview with selected values hidden and fix the rows marked in red.',
    ar: 'راجع المعاينة بعد إخفاء القيم المحدّدة وصحّح الصفوف المحدّدة بالأحمر.',
  } },
  emptySubset: { step: 2, status: 'blocked', nextAction: {
    en: 'Select ready rows or use all ready rows to download your files.',
    ar: 'اختر صفوفًا جاهزة أو استخدم جميع الصفوف الجاهزة لتنزيل ملفاتك.',
  } },
  both: { step: 3, status: 'ready-clean', nextAction: {
    en: 'Download the ZIP of separate files or one printable PDF.',
    ar: 'نزّل الملفات منفصلةً في ملف مضغوط أو مجمّعةً في ملف واحد للطباعة.',
  } },
  pdf: { step: 3, status: 'ready-clean', nextAction: {
    en: 'Download the printable PDF.',
    ar: 'نزّل الملف الجاهز للطباعة.',
  } },
  zip: { step: 3, status: 'ready-clean', nextAction: {
    en: 'Download the ZIP of separate files.',
    ar: 'نزّل الملفات المنفصلة في ملف مضغوط.',
  } },
  maskedBoth: { step: 3, status: 'ready-clean', nextAction: {
    en: 'Download the ZIP or the printable PDF with the selected values hidden.',
    ar: 'نزّل الملف المضغوط أو ملف الطباعة بعد إخفاء القيم المحدّدة.',
  } },
  maskedPdf: { step: 3, status: 'ready-clean', nextAction: {
    en: 'Download the printable PDF with the selected values hidden.',
    ar: 'نزّل الملف الجاهز للطباعة بعد إخفاء القيم المحدّدة.',
  } },
  maskedZip: { step: 3, status: 'ready-clean', nextAction: {
    en: 'Download the ZIP of separate files with the selected values hidden.',
    ar: 'نزّل الملفات المنفصلة في ملف مضغوط بعد إخفاء القيم المحدّدة.',
  } },
} as const satisfies Record<string, GuidedStep>;

export function deriveGuidedStepState(input: GuidedFlowInput): GuidedStep {
  if (!input.hasTemplate) return input.hasRoster ? messages.template : messages.idle;
  if (!input.hasRoster) return messages.roster;
  if (input.lookupHeld) return messages.lookup;
  if (input.checking) return messages.checking;
  if (input.processingBlocked) return messages.blocked;
  if ((input.flaggedRows ?? 0) > 0) return input.redacted ? messages.maskedFlags : messages.flags;
  if (input.emptySubset) return messages.emptySubset;
  if (input.canDownloadZip && input.canDownloadPdf) return input.redacted ? messages.maskedBoth : messages.both;
  if (input.canDownloadZip) return input.redacted ? messages.maskedZip : messages.zip;
  if (input.canDownloadPdf) return input.redacted ? messages.maskedPdf : messages.pdf;
  return messages.blocked;
}

export function generateQuickStarterCsv(): Uint8Array<ArrayBuffer> {
  // Fixed, synthetic RFC 4180 records keep the production roster parser out of the initial client bundle.
  return new TextEncoder().encode('\uFEFFName,ID,Title,Notes\r\n'
    + 'مُحَمَّد سَالِم,00123,Participant,"Synthetic Sample, workshop ""A"""\r\n'
    + 'لَيْلَى حَسَن,00007,Participant,Synthetic Sample\r\n');
}
