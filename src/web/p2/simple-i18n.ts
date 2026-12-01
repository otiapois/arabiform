import type { CommercialErrorCode } from '../../core/commercial/decimal';

export const payrollNotices = {
  en: {
    gosi: 'Independent estimate using fixed legacy rates, unaffiliated with GOSI. Actual rates depend on coverage and enrollment date, including phased rates for eligible new participants.',
    wps: 'Local preflight for WPS field format and net pay, unaffiliated with Mudad. Bank and WPS acceptance require separate confirmation.',
  },
  ar: {
    gosi: 'تقدير مستقل بنسب ثابتة من النظام السابق، دون ارتباط بالمؤسسة العامة للتأمينات الاجتماعية. تتوقف النسب الفعلية على التغطية وتاريخ الاشتراك، وتشمل زيادات تدريجية للمشتركين الجدد المشمولين بها.',
    wps: 'فحص محلي لصيغة حقول حماية الأجور وصافي الراتب، دون ارتباط بمنصة مُدد. يتطلب القبول لدى البنك وبرنامج حماية الأجور تأكيدًا منفصلًا.',
  },
  'zh-CN': {
    gosi: '本工具与 GOSI 无隶属关系，采用固定的旧制费率独立估算。实际费率取决于参保范围和参保日期，符合条件的新参保人员适用分阶段费率。',
    wps: '本工具与 Mudad 无隶属关系，在本地校验 WPS 字段格式和实发工资。银行和工资保护系统是否受理需另行确认。',
  },
} as const;

export type SimpleLocale = 'en' | 'ar' | 'zh-CN';
export type DocLanguage = 'ar' | 'en' | 'zh';

export const SIMPLE_LOCALE_ORDER: readonly SimpleLocale[] = ['ar', 'en', 'zh-CN'];
export const SIMPLE_LOCALE_NAMES: Readonly<Record<SimpleLocale, string>> = {
  ar: 'العربية',
  en: 'English',
  'zh-CN': '简体中文',
};

export interface SimpleUiStrings {
  payrollUseEnteredGosi: string;
  payrollSaudi: string;
  payrollNonSaudi: string;
  payrollBatchColumns: string;
  payrollSheetCell: string;
  payrollBatchLimit: string;
  pageTitle: string;
  headerTitle: string;
  headerSubtitle: string;
  advBtn: string;
  langAria: string;
  skipToMain: string;
  heroTitle: string;
  heroSub: string;
  tabSingle: string;
  tabBatch: string;
  step1Title: string;
  step2Title: string;
  docLangLabel: string;
  docLangEn: string;
  docLangBi: string;
  docLangZh: string;
  customCardTitle: string;
  customCardDesc: string;
  allTemplatesBtn: string;
  allTemplatesTitle: string;
  allTemplatesIntro: string;
  allTemplatesOpen: string;
  requiredBadge: string;
  requiredError: string;
  requiredBanner: string;
  invalidNumberError: string;
  invalidSummaryBanner: string;
  optNote: string;
  layer2Title: string;
  layer2Count: string;
  previewLabel: string;
  downloadPdf: string;
  downloadingPdf: string;
  downloadedPdf: string;
  downloadError: string;
  printPreviewBtn: string;
  localNote: string;
  // EOSB & calculators
  eosbResultLabel: string;
  payslipResultLabel: string;
  receiptResultLabel: string;
  quoteResultLabel: string;
  invoiceResultLabel: string;
  amountInWordsAr: string;
  amountInWordsEn: string;
  amountInWordsZh: string;
  eosbDisclaimer: string;
  eosbFiveYearNotice: string;
  eosbReasonTermination: string;
  eosbReasonResignation: string;
  eosbYearsSummary: string;
  // Stamp card
  stampTitle: string;
  stampBlank: string;
  stampImg: string;
  stampNone: string;
  stampBlankDesc: string;
  stampImgDesc: string;
  stampNoneDesc: string;
  stampDefaultSuffix: string;
  stampUploadBtn: string;
  stampSampleOk: string;
  stampSampleLow: string;
  stampStatusNone: string;
  stampStatusOk: string;
  stampStatusLow: string;
  stampRemoveBg: string;
  stampRemoveBgDesc: string;
  stampSizeLabel: string;
  stampSizeLock: string;
  stampMultiply: string;
  stampMultiplyDesc: string;
  stampLegal: string;
  stampBadType: string;
  stampProcessing: string;
  stampImageRequired: string;
  stampSlotLabelAr: string;
  stampSlotSubAr: string;
  stampSlotLabelEn: string;
  stampSlotLabelZh: string;
  // Custom template modal
  customTitle: string;
  customSub: string;
  customClose: string;
  customPathATitle: string;
  customPathADesc: string;
  customPathBTitle: string;
  customPathBDesc: string;
  customDropTitle: string;
  customDropFmts: string;
  customHow1: string;
  customHow2: string;
  customDemoLabel: string;
  customDemoFillable: string;
  customDemoScan: string;
  customDetFillable: string;
  customDetFlat: string;
  customDetImage: string;
  customToolHeading: string;
  customToolText: string;
  customToolAmt: string;
  customToolDate: string;
  customToolStamp: string;
  customPlaced: string;
  customClearBoxes: string;
  customAddBoxBtn: string;
  customBoxLabel: string;
  customBoxX: string;
  customBoxY: string;
  customBoxW: string;
  customBoxH: string;
  customBoxDelete: string;
  customPdfLoading: string;
  customPdfError: string;
  customFieldPlaceholder: string;
  customTemplateNameLabel: string;
  customTemplateDefaultName: string;
  customSaveBtn: string;
  customBackBtn: string;
  customOpenDesignerLink: string;
  customBlankSecHeader: string;
  customBlankSecParty: string;
  customBlankSecItems: string;
  customBlankSecTotals: string;
  customBlankSecStamp: string;
  customBlankGenBtn: string;
  customNeedBox: string;
  customNeedSection: string;
  customBadFile: string;
  customSavedToast: string;
  customBlankSavedToast: string;
  customInspecting: string;
  customSavedBadge: string;
  // Batch tab
  batchPdfTitle: string;
  batchPdfHint: string;
  batchSheetTitle: string;
  batchSheetHint: string;
  batchSampleBtn: string;
  batchStep1: string;
  batchStep2: string;
  batchStep3: string;
  batchStep4: string;
  batchReadyHeading: string;
  batchSummaryMeta: string;
  batchThRow: string;
  batchThName: string;
  batchThDetail: string;
  batchThStatus: string;
  batchStatusReady: string;
  batchStatusSkipped: string;
  batchMoreRows: string;
  batchFmtZip: string;
  batchFmtMerged: string;
  batchSkipNote: string;
  batchRestart: string;
  batchDownloadZip: string;
  batchDownloadMerged: string;
  batchDownloading: string;
  batchDownloadedToast: string;
  batchRowsUnit: string;
  batchBadPdf: string;
  batchBadSheet: string;
  batchLegacyXlsError: string;
  batchMappingTitle: string;
  batchMappingConfirm: string;
  batchMappingConfirmed: string;
  batchMappingNeedsConfirm: string;
  batchMappingUnmappedOpt: string;
  batchUnmappedNotice: string;
  batchCannotClear: string;
  batchSheetWarning: string;
  batchCertificateRoster: string;
  batchCertificateColumns: string;
  batchCertificateLimit: string;
  // Advanced settings
  advHeading: string;
  advNote: string;
  advOpenFullBtn: string;
  advCardRulesTitle: string;
  advCardRulesDesc: string;
  advCardRulesBtn: string;
  advCardLookupTitle: string;
  advCardLookupDesc: string;
  advCardLookupBtn: string;
  advCardPresetTitle: string;
  advCardPresetDesc: string;
  advCardPresetBtn: string;
  advCardCliTitle: string;
  advCardCliDesc: string;
  advCardCliBtn: string;
  // FAQ & Footer
  faqHeading: string;
  faq: readonly { question: string; answer: string }[];
  footerBrand: string;
  footerLinkArabicGuide: string;
  footerLinkArabicApp: string;
  footerLinkLeadingZeros: string;
  footerLinkPrivacy: string;
  footerAdvancedLink: string;
  // Common field labels
  certificatePresentedTo: string;
  fields: Readonly<Record<string, string>>;
  certTypeEmployment: string;
  certTypeDeparture: string;
  taxOptionNone: string;
  taxOption15: string;
  taxOption5: string;
  taxOption6: string;
  taxOption13: string;
}

const en: SimpleUiStrings = {
  payrollUseEnteredGosi: 'Use the entered employee deduction',
  payrollSaudi: 'Estimate for a Saudi employee',
  payrollNonSaudi: 'Estimate for a non-Saudi employee',
  payrollBatchColumns: 'Upload a CSV or .xlsx roster with EmployeeName and Basic. Add Nationality (saudi or non-saudi) for an estimate, or EmployeeID, NationalID, IBAN and NetPay for WPS preflight.',
  payrollSheetCell: 'Correct the spreadsheet cell. Store employee and identity numbers as text to preserve leading zeros.',
  payrollBatchLimit: 'Download up to 100 ready payslips per batch. Split the roster and try again.',
  pageTitle: 'Auto-Fill PDF Forms | ArabiForm',
  headerTitle: 'Auto-Fill PDF Forms',
  headerSubtitle: 'Processed locally in your browser',
  advBtn: 'Advanced settings',
  langAria: 'Interface language',
  skipToMain: 'Skip to main form',
  heroTitle: 'Auto-fill PDF forms, ready in one click.',
  heroSub: 'Pick a clean business template or upload your own PDF and spreadsheet. Everything stays on this device.',
  tabSingle: 'One PDF, fast',
  tabBatch: 'Batch from a sheet',
  step1Title: 'Choose a template',
  step2Title: 'Key details',
  docLangLabel: 'Document language',
  docLangEn: 'English',
  docLangBi: 'Bilingual EN + AR',
  docLangZh: '简体中文',
  customCardTitle: 'Custom template',
  customCardDesc: 'Any PDF, scan or image works. No original? Start from blank.',
  allTemplatesBtn: 'View all 10 bilingual MENA templates',
  allTemplatesTitle: 'All 10 bilingual MENA templates',
  allTemplatesIntro: 'Open any bilingual A4 template locally in your browser.',
  allTemplatesOpen: 'Open template',
  requiredBadge: 'Required',
  requiredError: 'Please fill in this required field.',
  requiredBanner: 'Please fill in the highlighted required fields before downloading.',
  invalidNumberError: 'Enter a valid nonnegative number within the allowed range.',
  invalidSummaryBanner: 'Fix the highlighted numeric fields; totals pause until values are valid.',
  optNote: 'Only fields marked “Required” are needed. Leave any other field blank and its whole row disappears from the document, with no empty lines or N/A.',
  layer2Title: 'Add real-document fields',
  layer2Count: '{n} optional fields',
  previewLabel: 'Live A4 preview',
  downloadPdf: 'Download PDF',
  downloadingPdf: 'Generating PDF…',
  downloadedPdf: 'Downloaded {filename}',
  downloadError: 'Could not generate this PDF. Check the highlighted fields and try again.',
  printPreviewBtn: 'Print preview',
  localNote: 'Processed on this device. Nothing is uploaded.',
  eosbResultLabel: 'Estimated end-of-service benefit',
  payslipResultLabel: 'Net pay',
  receiptResultLabel: 'Amount received',
  quoteResultLabel: 'Quoted total',
  invoiceResultLabel: 'Invoice total',
  amountInWordsAr: 'Amount in Arabic words:',
  amountInWordsEn: 'Amount in words:',
  amountInWordsZh: 'Amount in Chinese capitals:',
  eosbDisclaimer: 'Estimation aid based on Saudi Labor Law Articles 84–85. Confirm the official payout via HRSD / Qiwa.',
  eosbFiveYearNotice: 'At exactly 5 years of service upon resignation, Saudi Labor Law Article 85 grants 1/3 of the base award (2/3 applies strictly after 5 years). Confirm via HRSD / Qiwa.',
  eosbReasonTermination: 'Contract expiry / employer termination (Art. 84)',
  eosbReasonResignation: 'Employee resignation (Art. 85)',
  eosbYearsSummary: '{years} yr {days} d service',
  stampTitle: 'Stamp & signature',
  stampBlank: 'Stamp by hand',
  stampImg: 'Upload image',
  stampNone: 'Hide',
  stampBlankDesc: 'Leaves a clean dashed “Company stamp” area to stamp after printing. Nothing is faked.',
  stampImgDesc: 'Place your own stamp or signature image (PNG / JPG) on the document, then adjust background, size and ink effect below.',
  stampNoneDesc: 'No stamp area at all, not even an empty circle.',
  stampDefaultSuffix: ' (Default for this document type.)',
  stampUploadBtn: 'Choose PNG / JPG',
  stampSampleOk: 'Try a sample stamp',
  stampSampleLow: 'Sample: blurry screenshot',
  stampStatusNone: 'No image yet. Upload one or try the sample.',
  stampStatusOk: 'Sharp enough: {w} px wide',
  stampStatusLow: 'Only {w} px wide (under 300 px). It may print blurry; use a sharper image.',
  stampRemoveBg: 'Remove white background',
  stampRemoveBgDesc: 'Makes the white of a photo or screenshot transparent, so no white box covers the text.',
  stampSizeLabel: 'Stamp size',
  stampSizeLock: 'Safe range 32–45 mm, aspect ratio locked, never stretched.',
  stampMultiply: 'Light see-through ink',
  stampMultiplyDesc: 'Multiply blend, like real stamp ink over the signature; the text stays readable.',
  stampLegal: 'This only places your own image on the page for printing. It is not a certified (CA) legal e-signature.',
  stampBadType: 'Please choose a PNG or JPG image.',
  stampProcessing: 'Processing stamp image…',
  stampImageRequired: 'Choose a valid stamp image, or switch to “Stamp by hand” or “Hide” before downloading.',
  stampSlotLabelAr: 'موضع الختم',
  stampSlotSubAr: 'Stamp',
  stampSlotLabelEn: 'Company stamp',
  stampSlotLabelZh: '公司盖章处',
  customTitle: 'New custom template',
  customSub: 'Whatever file you have, turn it into a template you can fill again and again.',
  customClose: 'Close',
  customPathATitle: 'Upload any PDF or image',
  customPathADesc: 'Fillable PDFs, plain PDFs exported from Word, scans, even a PNG / JPG background',
  customPathBTitle: 'No original? Start from blank',
  customPathBDesc: 'Tick the sections you need and get a clean A4 template',
  customDropTitle: 'Drop a file, or click to choose',
  customDropFmts: 'PDF · PNG · JPG, read on this device only, never uploaded',
  customHow1: 'PDF with input boxes: every field is outlined for you, just give it a name',
  customHow2: 'Plain or scanned PDF, or an image: switches to point-and-place, click where each box goes',
  customDemoLabel: 'No file? See an example:',
  customDemoFillable: 'PDF with input boxes',
  customDemoScan: 'Scanned PDF',
  customDetFillable: 'Found {n} fillable boxes and outlined them. Name each one, then save.',
  customDetFlat: 'This file has no fillable boxes, so we switched to point-and-place: pick a box type, then click the page.',
  customDetImage: 'Image converted to an A4 template base. Pick a box type, then click the page to place fields.',
  customToolHeading: 'Pick a box type, then click the page:',
  customToolText: 'Text',
  customToolAmt: 'Amount',
  customToolDate: 'Date',
  customToolStamp: 'Stamp area',
  customPlaced: '{n} boxes placed · select a box to edit or remove',
  customClearBoxes: 'Clear all',
  customAddBoxBtn: 'Add field box',
  customBoxLabel: 'Field label',
  customBoxX: 'X (%)',
  customBoxY: 'Y (%)',
  customBoxW: 'Width (%)',
  customBoxH: 'Height (%)',
  customBoxDelete: 'Remove box',
  customPdfLoading: 'Rendering page 1 of your PDF…',
  customPdfError: 'Could not render page preview, but you can still place field boxes.',
  customFieldPlaceholder: 'Field {n}',
  customTemplateNameLabel: 'Template name',
  customTemplateDefaultName: 'My template',
  customSaveBtn: 'Save as my template',
  customBackBtn: 'Use another file',
  customOpenDesignerLink: 'Need zoom or multi-page grids? Open full field designer',
  customBlankSecHeader: 'Company header',
  customBlankSecParty: 'Client / employee details',
  customBlankSecItems: 'Line items',
  customBlankSecTotals: 'Total & amount in words',
  customBlankSecStamp: 'Stamp & signature',
  customBlankGenBtn: 'Create blank A4 template',
  customNeedBox: 'Place at least 1 box on the page first.',
  customNeedSection: 'Tick at least 1 section.',
  customBadFile: 'Choose a PDF, PNG, or JPG file.',
  customSavedToast: 'Saved “{name}” ({n} fields). Ready to fill now.',
  customBlankSavedToast: 'Created “{name}” ({n} sections). Ready to fill now.',
  customInspecting: 'Inspecting file locally…',
  customSavedBadge: 'Custom',
  batchPdfTitle: 'PDF template',
  batchPdfHint: 'Fillable PDF form (.pdf)',
  batchSheetTitle: 'Spreadsheet roster',
  batchSheetHint: 'Excel (.xlsx) · CSV · TSV — one PDF per row',
  batchSampleBtn: 'Try a sample batch',
  batchStep1: 'Read template fields',
  batchStep2: 'Match spreadsheet columns',
  batchStep3: 'Check every row',
  batchStep4: 'Prepare output files',
  batchReadyHeading: '{ready} PDFs ready to download',
  batchSummaryMeta: '{total} rows checked locally · {skipped} skipped',
  batchThRow: '#',
  batchThName: 'Recipient',
  batchThDetail: 'Reference / Amount',
  batchThStatus: 'Status',
  batchStatusReady: 'Ready',
  batchStatusSkipped: 'Missing required detail',
  batchMoreRows: 'Showing first {shown} of {total} rows.',
  batchFmtZip: 'ZIP (one PDF per row)',
  batchFmtMerged: 'Single merged PDF',
  batchSkipNote: 'Rows with missing required details are skipped automatically so no blank PDF slips into your batch.',
  batchRestart: 'Start over',
  batchDownloadZip: 'Download ZIP ({n} PDFs)',
  batchDownloadMerged: 'Download merged PDF ({n} pages)',
  batchDownloading: 'Building files…',
  batchDownloadedToast: 'Downloaded {filename}',
  batchRowsUnit: 'rows',
  batchBadPdf: 'Choose a valid .pdf template.',
  batchBadSheet: 'Choose an Excel (.xlsx), CSV, or TSV file.',
  batchLegacyXlsError: 'Legacy .xls files are not supported. Save the spreadsheet as .xlsx or .csv and upload it again.',
  batchMappingTitle: 'Column matching review',
  batchMappingConfirm: 'Confirm column mapping',
  batchMappingConfirmed: 'Column mapping confirmed',
  batchMappingNeedsConfirm: 'Review the suggested column matches and click “Confirm column mapping” before downloading.',
  batchMappingUnmappedOpt: '— Unmapped —',
  batchUnmappedNotice: 'Unmapped fields keep any existing value in the PDF: {fields}',
  batchCannotClear: 'Blank cell cannot clear a required, read-only, or non-text field',
  batchSheetWarning: 'Spreadsheet cell warning — check formatting or leading zeros',
  batchCertificateRoster: 'Add an Excel (.xlsx) or CSV roster to fill this certificate. A separate PDF is optional.',
  batchCertificateColumns: 'Include one column each for Recipient, Issuer, Reason, and Date (YYYY-MM-DD). Optional columns are Hours, Serial, and Signatory title.',
  batchCertificateLimit: 'Download up to 100 ready certificates per batch. Split the roster and try again.',
  advHeading: 'Advanced settings',
  advNote: 'All optional — you don’t need any of these to download your PDF.',
  advOpenFullBtn: 'Open full advanced workbench',
  advCardRulesTitle: 'Conditional display rules',
  advCardRulesDesc: 'For example, show a manager sign-off line only when the amount exceeds 5,000.',
  advCardRulesBtn: 'Set rules',
  advCardLookupTitle: 'Fill extra info from a second sheet',
  advCardLookupDesc: 'Pull department or bank details automatically by employee ID without copy-pasting.',
  advCardLookupBtn: 'Choose second sheet',
  advCardPresetTitle: 'Save column matching rule',
  advCardPresetDesc: 'Reuse the same column mapping next time you batch-fill this template.',
  advCardPresetBtn: 'Manage saved rules',
  advCardCliTitle: 'Offline batch script',
  advCardCliDesc: 'For technical staff running thousands of documents on a local schedule.',
  advCardCliBtn: 'View command',
  faqHeading: 'Frequently asked questions',
  faq: [
    {
      question: 'Can I try the tool without my own files?',
      answer: 'Yes. Every template comes pre-filled with sample values so you can edit and download a real A4 PDF immediately, or switch to “Batch from a sheet” and click “Try a sample batch”.',
    },
    {
      question: 'What type of PDF template can I use?',
      answer: 'Click “+ Custom template” to upload either a fillable AcroForm PDF or a plain / scanned PDF or image. Editable PDFs outline their fields automatically, and flat files switch to point-and-place box placement. Encrypted or XFA files are not supported.',
    },
    {
      question: 'Do my files or stamp images ever leave my computer?',
      answer: 'Never. All form filling, Arabic & Chinese font shaping, white-background stamp cleanup, and PDF/ZIP creation happen strictly inside your browser with connect-src none.',
    },
  ],
  footerBrand: 'ArabiForm · Local PDF form filler · MIT Open Source',
  footerLinkArabicGuide: 'Arabic PDF form filler',
  footerLinkArabicApp: 'النسخة العربية الكاملة',
  footerLinkLeadingZeros: 'Preserve leading zeros',
  footerLinkPrivacy: 'Privacy & proof',
  footerAdvancedLink: 'Full advanced workbench',
  certificatePresentedTo: 'Presented to',
  fields: {
    certificateRecipient: 'Recipient name',
    certificateIssuer: 'Issuer or organization',
    certificateReason: 'Reason or course name',
    certificateDate: 'Issue date',
    certificateHours: 'Training hours',
    certificateSerial: 'Certificate number',
    certificateSignatory: 'Signatory title',
    companyName: 'Company name',
    taxId: 'Tax ID / CR',
    docNo: 'Document number',
    date: 'Issue date',
    dueDate: 'Due date',
    validUntil: 'Valid until',
    clientOrEmployee: 'Customer',
    payer: 'Payer name',
    employeeName: 'Employee name',
    employeeId: 'Employee ID',
    iqama: 'Iqama / National ID',
    department: 'Department',
    position: 'Job title',
    address: 'Address',
    paymentTerms: 'Payment terms',
    paymentMethod: 'Payment method',
    description: 'Description / Purpose',
    itemDescription: 'Item description',
    quantity: 'Quantity',
    unitPrice: 'Unit price',
    amount: 'Amount',
    monthlyWage: 'Monthly wage (SAR)',
    baseSalary: 'Base salary',
    housing: 'Housing allowance',
    transport: 'Transport allowance',
    allowance: 'Allowance',
    gosi: 'GOSI deduction',
    payrollNationality: 'GOSI method',
    payrollNationalId: 'Saudi national ID / Iqama',
    payrollIban: 'Saudi IBAN (24 characters)',
    payrollNetPay: 'Expected net pay (WPS)',
    deductions: 'Other deductions',
    taxRatePct: 'Tax / VAT rate (%)',
    currency: 'Currency',
    payPeriod: 'Pay period',
    startDate: 'Start date',
    endDate: 'End date',
    settlementReason: 'Reason for leaving',
    certificateType: 'Certificate type',
    notes: 'Notes',
    signerLeft: 'Counterparty signature',
    signerRight: 'Authorized signatory',
  },
  certTypeEmployment: 'Employment certificate',
  certTypeDeparture: 'Departure / resignation certificate',
  taxOptionNone: 'No tax (hide row)',
  taxOption15: '15% VAT',
  taxOption5: '5% tax',
  taxOption6: '6% VAT',
  taxOption13: '13% VAT',
};

const ar: SimpleUiStrings = {
  payrollUseEnteredGosi: 'استخدم قيمة خصم الموظف المدخلة',
  payrollSaudi: 'تقدير لموظف سعودي',
  payrollNonSaudi: 'تقدير لموظف غير سعودي',
  payrollBatchColumns: 'ارفع جدول CSV أو .xlsx يتضمّن EmployeeName وBasic. أضف Nationality بقيمة saudi أو non-saudi للتقدير، أو EmployeeID وNationalID وIBAN وNetPay لفحص حماية الأجور.',
  payrollSheetCell: 'صحّح الخلية في الجدول. احفظ الرقم الوظيفي ورقم الهوية كنص للإبقاء على الأصفار في البداية.',
  payrollBatchLimit: 'يمكن تنزيل 100 كشف راتب جاهز كحد أقصى لكل دفعة. قسّم الجدول ثم أعد المحاولة.',
  pageTitle: 'تعبئة وإنشاء نماذج PDF | ArabiForm',
  headerTitle: 'تعبئة وإنشاء نماذج PDF',
  headerSubtitle: 'تتم المعالجة محليًا داخل متصفحك',
  advBtn: 'إعدادات متقدمة',
  langAria: 'لغة الواجهة',
  skipToMain: 'انتقل إلى النموذج الرئيسي',
  heroTitle: 'عبّئ نماذج PDF وأنشئها بنقرة واحدة.',
  heroSub: 'اختر قالبًا جاهزًا أو ارفع ملف PDF وجدول البيانات. تبقى جميع ملفاتك على جهازك.',
  tabSingle: 'ملف واحد بسرعة',
  tabBatch: 'دفعة من جدول',
  step1Title: 'اختر قالبًا',
  step2Title: 'البيانات الأساسية',
  docLangLabel: 'لغة المستند',
  docLangEn: 'English',
  docLangBi: 'ثنائي العربية والإنجليزية',
  docLangZh: '简体中文',
  customCardTitle: 'قالب مخصص',
  customCardDesc: 'أي ملف PDF أو مسح ضوئي أو صورة. لا يوجد أصل؟ ابدأ من قالب فارغ.',
  allTemplatesBtn: 'عرض كل القوالب العربية الـ 10',
  allTemplatesTitle: 'جميع القوالب العربية الثنائية الـ 10',
  allTemplatesIntro: 'افتح أي قالب A4 عربي-إنجليزي محليًا داخل متصفحك.',
  allTemplatesOpen: 'فتح القالب',
  requiredBadge: 'مطلوب',
  requiredError: 'يرجى تعبئة هذا الحقل المطلوب.',
  requiredBanner: 'يرجى تعبئة الحقول المطلوبة المميّزة بالأحمر قبل التنزيل.',
  invalidNumberError: 'أدخل رقمًا صالحًا غير سالب ضمن النطاق المدعوم.',
  invalidSummaryBanner: 'راجع القيم الرقمية المميّزة بالأحمر؛ يتوقّف الحساب حتى تصحيحها.',
  optNote: 'الحقول المعلَّمة «مطلوب» فقط إلزامية. اترك أي حقل آخر فارغًا فيختفي سطره كاملًا من المستند، دون أسطر فارغة أو علامة N/A.',
  layer2Title: 'إضافة حقول المستند الرسمية',
  layer2Count: '{n} حقول اختيارية',
  previewLabel: 'معاينة A4 فورية',
  downloadPdf: 'تنزيل PDF',
  downloadingPdf: 'جاري إنشاء PDF…',
  downloadedPdf: 'تم تنزيل {filename}',
  downloadError: 'تعذّر إنشاء ملف PDF. راجع الحقول المميّزة وحاول مرة أخرى.',
  printPreviewBtn: 'طباعة المعاينة',
  localNote: 'يُعالج على هذا الجهاز فقط دون أي رفع.',
  eosbResultLabel: 'مكافأة نهاية الخدمة التقديرية',
  payslipResultLabel: 'صافي الراتب المستحق',
  receiptResultLabel: 'المبلغ المستلم',
  quoteResultLabel: 'إجمالي عرض السعر',
  invoiceResultLabel: 'إجمالي الفاتورة',
  amountInWordsAr: 'المبلغ كتابةً:',
  amountInWordsEn: 'المبلغ كتابةً بالإنجليزية:',
  amountInWordsZh: 'المبلغ كتابةً بالصينية:',
  eosbDisclaimer: 'أداة تقديرية تستند إلى المادتين 84 و85 من نظام العمل السعودي. تحقّق من المبلغ الرسمي عبر وزارة الموارد البشرية (HRSD) أو منصة قوى.',
  eosbFiveYearNotice: 'عند الاستقالة بعد إتمام 5 سنوات بالضبط، تنص المادة 85 من نظام العمل السعودي على استحقاق ثلث المكافأة الأساسية (ويُطبّق الثلثان بعد تجاوز 5 سنوات). تحقّق عبر منصة قوى.',
  eosbReasonTermination: 'انتهاء العقد أو إنهاء من صاحب العمل (المادة 84)',
  eosbReasonResignation: 'استقالة الموظف (المادة 85)',
  eosbYearsSummary: 'مدة الخدمة: {years} سنة و{days} يوم',
  stampTitle: 'الختم والتوقيع',
  stampBlank: 'ختم يدوي',
  stampImg: 'رفع صورة',
  stampNone: 'إخفاء',
  stampBlankDesc: 'نترك خانة منقطة نظيفة «موضع الختم» لتختم بعد الطباعة، دون أي ختم مزيف.',
  stampImgDesc: 'ضع صورة ختمك أو توقيعك (PNG / JPG) في المستند، ثم اضبط الخلفية والحجم وأثر الحبر أدناه.',
  stampNoneDesc: 'بلا خانة ختم، ولا دائرة فارغة.',
  stampDefaultSuffix: ' (الإعداد الافتراضي لهذا النوع من المستندات.)',
  stampUploadBtn: 'اختر PNG / JPG',
  stampSampleOk: 'جرّب ختمًا نموذجيًا',
  stampSampleLow: 'نموذج: لقطة شاشة باهتة',
  stampStatusNone: 'لم تُختر صورة بعد. ارفع صورة أو جرّب النموذج.',
  stampStatusOk: 'الدقة كافية: العرض {w} بكسل',
  stampStatusLow: 'العرض {w} بكسل فقط (أقل من 300). قد تظهر الطباعة باهتة، استخدم صورة أوضح.',
  stampRemoveBg: 'إزالة الخلفية البيضاء تلقائيًا',
  stampRemoveBgDesc: 'تجعل بياض الصورة أو لقطة الشاشة شفافًا، فلا يغطي مربع أبيض النص.',
  stampSizeLabel: 'حجم الختم',
  stampSizeLock: 'النطاق الآمن 32–45 مم، والنسبة مثبتة دون تمدد.',
  stampMultiply: 'حبر شفاف خفيف',
  stampMultiplyDesc: 'دمج بنمط مضاعفة كأن حبر الختم فوق التوقيع، ويبقى النص مقروءًا.',
  stampLegal: 'نضع صورتك فقط في الصفحة للطباعة، وليست توقيعًا إلكترونيًا معتمدًا قانونيًا (CA).',
  stampBadType: 'اختر صورة بصيغة PNG أو JPG.',
  stampProcessing: 'جاري تجهيز صورة الختم…',
  stampImageRequired: 'ارفع صورة ختم صالحة أو اختر «ختم يدوي» أو «إخفاء» قبل التنزيل.',
  stampSlotLabelAr: 'موضع الختم',
  stampSlotSubAr: 'ختم المنشأة',
  stampSlotLabelEn: 'Company stamp',
  stampSlotLabelZh: '公司盖章处',
  customTitle: 'قالب مخصص جديد',
  customSub: 'أيًّا كان ملفك، حوّله إلى قالب تعبّئه مرة بعد مرة.',
  customClose: 'إغلاق',
  customPathATitle: 'ارفع أي ملف PDF أو صورة',
  customPathADesc: 'PDF قابل للتعبئة، أو PDF عادي، أو مسح ضوئي، أو صورة PNG / JPG',
  customPathBTitle: 'لا يوجد أصل؟ أنشئ قالبًا فارغًا بسرعة',
  customPathBDesc: 'اختر الأقسام التي تحتاجها واحصل على قالب A4 نظيف',
  customDropTitle: 'أسقط ملفًا أو انقر للاختيار',
  customDropFmts: 'PDF · PNG · JPG، يُقرأ على جهازك فقط دون رفع',
  customHow1: 'PDF فيه خانات إدخال: نحدد كل حقل تلقائيًا، وما عليك إلا تسميته',
  customHow2: 'PDF عادي أو ممسوح أو صورة: ننتقل تلقائيًا إلى وضع النقر والوضع، انقر حيث تريد كل خانة',
  customDemoLabel: 'لا يوجد ملف؟ شاهد مثالًا:',
  customDemoFillable: 'PDF بخانات إدخال',
  customDemoScan: 'PDF ممسوح ضوئيًا',
  customDetFillable: 'وجدنا {n} خانات قابلة للتعبئة وحددناها. سمِّ كل خانة ثم احفظ.',
  customDetFlat: 'لا توجد في هذا الملف خانات قابلة للتعبئة، فانتقلنا إلى وضع النقر والوضع: اختر نوع الخانة ثم انقر على الصفحة.',
  customDetImage: 'تم تحويل الصورة إلى صفحة A4. اختر نوع الخانة ثم انقر على الصفحة لوضع الحقول.',
  customToolHeading: 'اختر نوع الخانة ثم انقر على الصفحة:',
  customToolText: 'نص',
  customToolAmt: 'مبلغ',
  customToolDate: 'تاريخ',
  customToolStamp: 'موضع الختم',
  customPlaced: 'الخانات الموضوعة: {n} · انقر على خانة لتعديلها أو حذفها',
  customClearBoxes: 'مسح الكل',
  customAddBoxBtn: 'إضافة خانة',
  customBoxLabel: 'اسم الخانة',
  customBoxX: 'س (%)',
  customBoxY: 'ص (%)',
  customBoxW: 'العرض (%)',
  customBoxH: 'الارتفاع (%)',
  customBoxDelete: 'حذف الخانة',
  customPdfLoading: 'جاري عرض الصفحة الأولى من PDF…',
  customPdfError: 'تعذّر عرض معاينة الصفحة، لكن يمكنك الاستمرار في وضع الخانات.',
  customFieldPlaceholder: 'حقل {n}',
  customTemplateNameLabel: 'اسم القالب',
  customTemplateDefaultName: 'قالبي المخصص',
  customSaveBtn: 'حفظ كقالب خاص بي',
  customBackBtn: 'ملف آخر',
  customOpenDesignerLink: 'تحتاج تكبيرًا أو عدة صفحات؟ افتح مصمم الحقول الكامل',
  customBlankSecHeader: 'ترويسة المنشأة',
  customBlankSecParty: 'بيانات العميل / الموظف',
  customBlankSecItems: 'بنود التفاصيل',
  customBlankSecTotals: 'الإجمالي والمبلغ كتابةً',
  customBlankSecStamp: 'الختم والتوقيع',
  customBlankGenBtn: 'إنشاء قالب A4 فارغ',
  customNeedBox: 'ضع خانة واحدة على الأقل في الصفحة أولًا.',
  customNeedSection: 'اختر قسمًا واحدًا على الأقل.',
  customBadFile: 'اختر ملف PDF أو PNG أو JPG.',
  customSavedToast: 'حُفظ «{name}» ({n} حقول). جاهز للتعبئة الآن.',
  customBlankSavedToast: 'أُنشئ «{name}» ({n} أقسام). جاهز للتعبئة الآن.',
  customInspecting: 'جاري فحص الملف محليًا…',
  customSavedBadge: 'مخصص',
  batchPdfTitle: 'قالب PDF',
  batchPdfHint: 'نموذج PDF قابل للتعبئة (.pdf)',
  batchSheetTitle: 'جدول الأسماء والبيانات',
  batchSheetHint: 'Excel (.xlsx) · CSV · TSV — ملف PDF لكل صف',
  batchSampleBtn: 'جرّب دفعة نموذجية',
  batchStep1: 'قراءة حقول القالب',
  batchStep2: 'مطابقة أعمدة الجدول',
  batchStep3: 'فحص كل صف',
  batchStep4: 'تجهيز الملفات',
  batchReadyHeading: '{ready} ملفات PDF جاهزة للتنزيل',
  batchSummaryMeta: 'تم فحص {total} صفوف محليًا · تم تخطي {skipped}',
  batchThRow: '#',
  batchThName: 'الاسم',
  batchThDetail: 'المرجع / المبلغ',
  batchThStatus: 'الحالة',
  batchStatusReady: 'جاهز',
  batchStatusSkipped: 'بيانات مطلوبة ناقصة',
  batchMoreRows: 'عرض أول {shown} من أصل {total} صف.',
  batchFmtZip: 'ملف ZIP (ملف لكل صف)',
  batchFmtMerged: 'ملف PDF واحد مدمج',
  batchSkipNote: 'تُتخطى الصفوف الناقصة تلقائيًا حتى لا يتسلل أي ملف فارغ إلى دفعتك.',
  batchRestart: 'البدء من جديد',
  batchDownloadZip: 'تنزيل ZIP ({n} ملفات PDF)',
  batchDownloadMerged: 'تنزيل PDF مدمج ({n} صفحات)',
  batchDownloading: 'جاري تجهيز الملفات…',
  batchDownloadedToast: 'تم تنزيل {filename}',
  batchRowsUnit: 'صفوف',
  batchBadPdf: 'اختر ملف PDF صالحًا.',
  batchBadSheet: 'اختر ملف Excel (.xlsx) أو CSV أو TSV.',
  batchLegacyXlsError: 'ملفات .xls القديمة غير مدعومة. احفظ الجدول بصيغة .xlsx أو .csv ثم أعد رفعه.',
  batchMappingTitle: 'مطابقة أعمدة الجدول بحقول القالب',
  batchMappingConfirm: 'تأكيد المطابقة',
  batchMappingConfirmed: 'تم تأكيد مطابقة الأعمدة',
  batchMappingNeedsConfirm: 'راجع المطابقة المقترحة ثم اضغط «تأكيد المطابقة» قبل التنزيل.',
  batchMappingUnmappedOpt: '— غير مربوط —',
  batchUnmappedNotice: 'حقول غير مربوطة ستحتفظ بقيمها الحالية في القالب: {fields}',
  batchCannotClear: 'لا يمكن مسح قيمة حقل غير نصي أو مطلوب عندما تكون الخلية فارغة',
  batchSheetWarning: 'تحذير في خلية الجدول — راجع التنسيق والأصفار البادئة',
  batchCertificateRoster: 'أضف جدول Excel (.xlsx) أو CSV لتعبئة هذه الشهادة. يمكنك أيضًا اختيار قالب PDF آخر.',
  batchCertificateColumns: 'أضف عمودًا لكل من اسم المستلم والجهة المانحة وسبب التقدير أو اسم الدورة وتاريخ الإصدار. الساعات ورقم الشهادة وصفة الموقّع اختيارية.',
  batchCertificateLimit: 'يمكن تنزيل 100 شهادة جاهزة كحد أقصى لكل دفعة. قسّم الجدول ثم أعد المحاولة.',
  advHeading: 'إعدادات متقدمة',
  advNote: 'كلها خيارات إضافية — لا تحتاج فتحها لتنزيل ملف PDF.',
  advOpenFullBtn: 'فتح مساحة العمل المتقدمة الكاملة',
  advCardRulesTitle: 'قواعد الإظهار الشرطي',
  advCardRulesDesc: 'مثلًا: إظهار خانة توقيع المدير تلقائيًا عندما يتجاوز المبلغ 5,000.',
  advCardRulesBtn: 'إعداد القواعد',
  advCardLookupTitle: 'جلب بيانات إضافية من جدول ثانٍ',
  advCardLookupDesc: 'إدراج القسم أو الحساب البنكي تلقائيًا حسب الرقم الوظيفي دون نسخ يدوي.',
  advCardLookupBtn: 'اختر جدولًا ثانيًا',
  advCardPresetTitle: 'حفظ قاعدة ربط الأعمدة',
  advCardPresetDesc: 'أعد استخدام نفس ربط الأعمدة تلقائيًا في الدفعة القادمة لهذا القالب.',
  advCardPresetBtn: 'إدارة القواعد المحفوظة',
  advCardCliTitle: 'أمر التشغيل الجماعي المحلي',
  advCardCliDesc: 'للفريق التقني لتشغيل آلاف المستندات محليًا دون اتصال.',
  advCardCliBtn: 'عرض الأمر',
  faqHeading: 'الأسئلة الشائعة',
  faq: [
    {
      question: 'هل يمكنني تجربة الأداة دون ملفاتي الخاصة؟',
      answer: 'نعم. يأتي كل قالب مملوءًا بقيم نموذجية يمكنك تعديلها وتنزيل ملف PDF حقيقي فورًا، أو انتقل إلى «دفعة من جدول» واضغط «جرّب دفعة نموذجية».',
    },
    {
      question: 'ما أنواع قوالب PDF المدعومة؟',
      answer: 'اضغط «+ قالب مخصص» لرفع ملف PDF قابل للتعبئة أو ملف ممسوح ضوئيًا أو صورة. يحدد البرنامج الحقول التفاعلية تلقائيًا، ويتحول للوضع اليدوي بالنقر لوضع الخانات في الملفات المسطحة.',
    },
    {
      question: 'هل تغادر ملفاتي أو صورة الختم جهازي؟',
      answer: 'أبدًا. تتم تعبئة الحقول وتشكيل الخطوط العربية وتنظيف خلفية الختم وإنشاء ملفات PDF وZIP بالكامل داخل متصفحك دون أي اتصال خارجي.',
    },
  ],
  footerBrand: 'ArabiForm · تعبئة نماذج PDF محليًا · مفتوح المصدر MIT',
  footerLinkArabicGuide: 'دليل نماذج PDF العربية',
  footerLinkArabicApp: 'مساحة العمل العربية الكاملة',
  footerLinkLeadingZeros: 'حفظ الأصفار البادئة في PDF',
  footerLinkPrivacy: 'الخصوصية والتحقق المحلي',
  footerAdvancedLink: 'مساحة العمل المتقدمة الكاملة',
  certificatePresentedTo: 'تُمنح إلى',
  fields: {
    certificateRecipient: 'اسم المستلم',
    certificateIssuer: 'الجهة المانحة',
    certificateReason: 'سبب التقدير أو اسم الدورة',
    certificateDate: 'تاريخ الإصدار',
    certificateHours: 'ساعات التدريب',
    certificateSerial: 'رقم الشهادة',
    certificateSignatory: 'صفة الموقّع',
    companyName: 'اسم المنشأة',
    taxId: 'الرقم الضريبي / السجل التجاري (CR)',
    docNo: 'رقم المستند',
    date: 'تاريخ الإصدار',
    dueDate: 'تاريخ الاستحقاق',
    validUntil: 'صالح حتى',
    clientOrEmployee: 'اسم العميل',
    payer: 'اسم الدافع',
    employeeName: 'اسم الموظف',
    employeeId: 'الرقم الوظيفي',
    iqama: 'رقم الإقامة / الهوية',
    department: 'القسم',
    position: 'المسمى الوظيفي',
    address: 'العنوان',
    paymentTerms: 'شروط الدفع',
    paymentMethod: 'طريقة الدفع',
    description: 'البيان / الغرض',
    itemDescription: 'وصف البند',
    quantity: 'الكمية',
    unitPrice: 'سعر الوحدة',
    amount: 'المبلغ',
    monthlyWage: 'الأجر الشهري (SAR)',
    baseSalary: 'الراتب الأساسي',
    housing: 'بدل السكن',
    transport: 'بدل النقل',
    allowance: 'البدلات',
    gosi: 'خصم التأمينات (GOSI)',
    payrollNationality: 'طريقة حساب اشتراك التأمينات',
    payrollNationalId: 'رقم الهوية الوطنية أو الإقامة',
    payrollIban: 'الآيبان السعودي (٢٤ خانة)',
    payrollNetPay: 'صافي الراتب المتوقع لحماية الأجور',
    deductions: 'خصومات أخرى',
    taxRatePct: 'نسبة الضريبة (VAT %)',
    currency: 'العملة',
    payPeriod: 'فترة الراتب',
    startDate: 'تاريخ الالتحاق',
    endDate: 'تاريخ انتهاء الخدمة',
    settlementReason: 'سبب انتهاء الخدمة',
    certificateType: 'نوع الشهادة',
    notes: 'ملاحظات',
    signerLeft: 'توقيع الطرف الآخر',
    signerRight: 'المفوّض بالتوقيع',
  },
  certTypeEmployment: 'شهادة تعريف بالعمل',
  certTypeDeparture: 'شهادة إنهاء خدمة',
  taxOptionNone: 'بدون ضريبة (إخفاء السطر)',
  taxOption15: 'ضريبة 15% (VAT)',
  taxOption5: 'ضريبة 5%',
  taxOption6: 'ضريبة 6%',
  taxOption13: 'ضريبة 13%',
};

const zh: SimpleUiStrings = {
  payrollUseEnteredGosi: '使用已填写的员工扣款',
  payrollSaudi: '估算沙特籍员工扣款',
  payrollNonSaudi: '估算非沙特籍员工扣款',
  payrollBatchColumns: '上传含有 EmployeeName 和 Basic 的 CSV 或 .xlsx 名单。GOSI 估算填写 Nationality（saudi 或 non-saudi），WPS 预检填写 EmployeeID、NationalID、IBAN 和 NetPay。',
  payrollSheetCell: '请修正表格单元格。员工编号和身份证件号码使用文本格式，以保留前导零。',
  payrollBatchLimit: '每批最多下载 100 份已通过预检的工资单。请拆分名单后重试。',
  pageTitle: '单据 PDF 自动填表 | ArabiForm',
  headerTitle: '单据 PDF 自动填表',
  headerSubtitle: '全程在浏览器本机处理',
  advBtn: '高级设置',
  langAria: '界面语言',
  skipToMain: '跳到主表单',
  heroTitle: '单据 PDF 自动填表，选好模板就能下载。',
  heroSub: '选一份现成商业模板，或上传自己的 PDF 与名单表。所有文件只在本机处理，绝不上传。',
  tabSingle: '单份快速生成',
  tabBatch: '表格批量生成',
  step1Title: '选择模板',
  step2Title: '填写关键信息',
  docLangLabel: '单据语言',
  docLangEn: 'English',
  docLangBi: '阿英双语',
  docLangZh: '简体中文',
  customCardTitle: '自定义模板',
  customCardDesc: '任意 PDF、扫描件或图片都能做；没有底稿也能从空白新建',
  allTemplatesBtn: '查看全部 10 个中东双语模板',
  allTemplatesTitle: '全部 10 个中东双语模板',
  allTemplatesIntro: '直接在浏览器本机打开任意阿英双语 A4 模板。',
  allTemplatesOpen: '打开模板',
  requiredBadge: '必填',
  requiredError: '请填写此必填项。',
  requiredBanner: '请先补全标红的必填项，再下载 PDF。',
  invalidNumberError: '请输入有效的非负数字，并确保在允许范围内。',
  invalidSummaryBanner: '请先修正标红的数字字段，修正后会自动更新合计。',
  optNote: '只有标「必填」的要填。其余都是选填：留空就整行从单据上消失，不会出现空行或 N/A。',
  layer2Title: '补充真实单据字段',
  layer2Count: '{n} 项选填',
  previewLabel: '实时 A4 预览',
  downloadPdf: '下载 PDF',
  downloadingPdf: '正在生成 PDF…',
  downloadedPdf: '已保存 {filename}',
  downloadError: '未能生成该 PDF，请检查标红字段后重试。',
  printPreviewBtn: '打印预览',
  localNote: '只在本机浏览器处理，不上传。',
  eosbResultLabel: '离职补偿金估算',
  payslipResultLabel: '实发净额',
  receiptResultLabel: '实收金额',
  quoteResultLabel: '报价合计',
  invoiceResultLabel: '发票合计',
  amountInWordsAr: '阿语大写金额：',
  amountInWordsEn: '英文大写金额：',
  amountInWordsZh: '人民币大写：',
  eosbDisclaimer: '基于沙特劳动法第 84–85 条的估算参考，正式金额请以沙特人资部（HRSD）或 Qiwa 平台核定为准。',
  eosbFiveYearNotice: '按沙特劳动法第 85 条，员工在满整 5 年辞职时按基数的 1/3 计发（超过 5 年不满 10 年才适用 2/3），正式结果请以 HRSD / Qiwa 为准。',
  eosbReasonTermination: '合同到期或雇主解约（第 84 条）',
  eosbReasonResignation: '员工主动辞职（第 85 条）',
  eosbYearsSummary: '在职时长：{years} 年 {days} 天',
  stampTitle: '盖章 / 签名栏',
  stampBlank: '留空手盖',
  stampImg: '上传印章图',
  stampNone: '隐藏盖章栏',
  stampBlankDesc: '签字区只留一个干净的虚线盖章位「公司盖章处」，打印后再盖，不假造印章。',
  stampImgDesc: '把你自己的印章或签名图（PNG / JPG）排进单据，下面可调去白底、大小和压字效果。',
  stampNoneDesc: '不需要盖章时彻底隐藏，不留空圈。',
  stampDefaultSuffix: '（这类单据的默认设置）',
  stampUploadBtn: '选择 PNG / JPG',
  stampSampleOk: '用示例印章试试',
  stampSampleLow: '示例：低清截图',
  stampStatusNone: '还没选图片，可以上传，或先用示例试试。',
  stampStatusOk: '清晰度够用：宽 {w} 像素',
  stampStatusLow: '图片只有 {w} 像素宽（低于 300 像素），打印容易发虚，建议换一张更清楚的。',
  stampRemoveBg: '自动去除白底',
  stampRemoveBgDesc: '把拍照或截图的白底抠成透明，不会出现白方块挡字。',
  stampSizeLabel: '印章大小',
  stampSizeLock: '安全范围 32–45 毫米，锁定等比，不会拉伸变形。',
  stampMultiply: '半透明压字',
  stampMultiplyDesc: '正片叠底效果，像真实印泥压在签名上，底层文字仍看得清。',
  stampLegal: '只把你自备的图片排进版面用于打印，不是 CA 认证的法定电子签章。',
  stampBadType: '请选择 PNG 或 JPG 格式的图片。',
  stampProcessing: '正在处理印章图片，请稍候…',
  stampImageRequired: '请先选择有效的印章图片，或切换为「留空手盖」/「隐藏盖章栏」再下载。',
  stampSlotLabelAr: 'موضع الختم',
  stampSlotSubAr: '盖章处',
  stampSlotLabelEn: 'Company stamp',
  stampSlotLabelZh: '公司盖章处',
  customTitle: '新建自定义模板',
  customSub: '不管手里是什么文件，都能做成可以反复填写的模板。',
  customClose: '关闭',
  customPathATitle: '上传任意 PDF 或图片',
  customPathADesc: '可填写 PDF、普通 PDF、扫描件，甚至一张 PNG / JPG 底图',
  customPathBTitle: '手里没底稿？快速自建空白模板',
  customPathBDesc: '勾选需要的栏目，一键生成干净的 A4 模板',
  customDropTitle: '拖入文件，或点击选择',
  customDropFmts: '支持 PDF · PNG · JPG，只在本机读取，不上传',
  customHow1: '带输入框的 PDF：自动圈出每个字段，你给它起个名字就行',
  customHow2: '普通 / 扫描 PDF 或图片：自动切到点选画框模式，点页面哪里就放在哪里',
  customDemoLabel: '没有文件？先看示例：',
  customDemoFillable: '带输入框的 PDF',
  customDemoScan: '扫描件 PDF',
  customDetFillable: '检测到 {n} 个可填写框，已自动圈出。给每个框起个名字就能保存。',
  customDetFlat: '这份文件没有可填写框，已切到点选画框模式：先选框的类型，再点页面放置。',
  customDetImage: '已将图片转为 A4 底图。先选框的类型，再点页面放置字段。',
  customToolHeading: '选一种框，再点右侧页面放置：',
  customToolText: '文字框',
  customToolAmt: '金额',
  customToolDate: '日期',
  customToolStamp: '盖章区',
  customPlaced: '已放 {n} 个框 · 点击选框可调整或删除',
  customClearBoxes: '清空重放',
  customAddBoxBtn: '添加字段框',
  customBoxLabel: '字段名称',
  customBoxX: '左距 (%)',
  customBoxY: '上距 (%)',
  customBoxW: '宽度 (%)',
  customBoxH: '高度 (%)',
  customBoxDelete: '删除此框',
  customPdfLoading: '正在渲染 PDF 第 1 页…',
  customPdfError: '页面预览加载失败，仍可继续放置字段框。',
  customFieldPlaceholder: '字段 {n}',
  customTemplateNameLabel: '模板名称',
  customTemplateDefaultName: '我的自定义模板',
  customSaveBtn: '保存为我的模板',
  customBackBtn: '换一个文件',
  customOpenDesignerLink: '需要多页或精细缩放？打开完整字段设计器',
  customBlankSecHeader: '公司抬头',
  customBlankSecParty: '客户 / 员工信息',
  customBlankSecItems: '明细行',
  customBlankSecTotals: '合计与大写金额',
  customBlankSecStamp: '盖章 / 签名栏',
  customBlankGenBtn: '生成 A4 空白模板',
  customNeedBox: '请先在页面上放至少 1 个框。',
  customNeedSection: '请至少勾选 1 个栏目。',
  customBadFile: '请选择 PDF、PNG 或 JPG 文件。',
  customSavedToast: '已保存「{name}」（{n} 个字段），现在即可直接填写。',
  customBlankSavedToast: '已生成「{name}」（{n} 个栏目），现在即可直接填写。',
  customInspecting: '正在本机识别文件结构…',
  customSavedBadge: '自定义',
  batchPdfTitle: 'PDF 模板',
  batchPdfHint: '带可填写框的 PDF 模板（.pdf）',
  batchSheetTitle: '名单表格',
  batchSheetHint: 'Excel (.xlsx) · CSV · TSV，每行生成一份',
  batchSampleBtn: '用示例批量体验',
  batchStep1: '读取模板字段',
  batchStep2: '自动对应表格列',
  batchStep3: '逐行检查数据',
  batchStep4: '准备输出文件',
  batchReadyHeading: '已就绪 {ready} 份 PDF，可直接下载',
  batchSummaryMeta: '本机已检查 {total} 行 · 自动跳过 {skipped} 行',
  batchThRow: '序号',
  batchThName: '姓名 / 对象',
  batchThDetail: '编号 / 金额',
  batchThStatus: '状态',
  batchStatusReady: '就绪',
  batchStatusSkipped: '缺少必填信息',
  batchMoreRows: '显示前 {shown} 行（共 {total} 行）。',
  batchFmtZip: 'ZIP（每人一份）',
  batchFmtMerged: '合并为一份 PDF',
  batchSkipNote: '缺少必填信息的行会自动跳过，避免空白或残缺单据混进批量结果。',
  batchRestart: '重新选择',
  batchDownloadZip: '下载 ZIP（{n} 份 PDF）',
  batchDownloadMerged: '下载合并 PDF（{n} 页）',
  batchDownloading: '正在打包生成…',
  batchDownloadedToast: '已保存 {filename}',
  batchRowsUnit: '行',
  batchBadPdf: '请选择有效的 .pdf 模板文件。',
  batchBadSheet: '请选择 Excel (.xlsx)、CSV 或 TSV 表格文件。',
  batchLegacyXlsError: '暂不支持旧版 .xls 文件，请先另存为 .xlsx 或 .csv 格式后再上传。',
  batchMappingTitle: '核对模板字段与表格列对应',
  batchMappingConfirm: '确认对应关系',
  batchMappingConfirmed: '已确认列对应关系',
  batchMappingNeedsConfirm: '以下包含自动推测或待确认的字段对应，请核对后点击「确认对应关系」再下载。',
  batchMappingUnmappedOpt: '— 暂不映射 —',
  batchUnmappedNotice: '未映射的模板字段将保留原 PDF 中的默认内容：{fields}',
  batchCannotClear: '空白单元格无法清空只读、必填或非文本字段',
  batchSheetWarning: '表格单元格存在格式告警（如前导零或数值精度），请先修正',
  batchCertificateRoster: '上传 Excel (.xlsx) 或 CSV 名单即可填写这份证书，也可另选 PDF 模板。',
  batchCertificateColumns: '请为获证人、颁发单位、表彰事由或课程名称及颁发日期各设一列。学时、证书编号和签发人职务可留空。',
  batchCertificateLimit: '每批最多下载 100 份已通过核对的证书。请拆分名单后重试。',
  advHeading: '高级设置',
  advNote: '都是可选项，不打开也不影响下载 PDF。',
  advOpenFullBtn: '打开完整高级工作台',
  advCardRulesTitle: '条件显示规则',
  advCardRulesDesc: '比如金额超过 5,000 时，自动加上经理签字栏。',
  advCardRulesBtn: '设置规则',
  advCardLookupTitle: '关联第二张表补信息',
  advCardLookupDesc: '按工号自动带出部门、银行账号，不用手动复制粘贴。',
  advCardLookupBtn: '选择第二张表',
  advCardPresetTitle: '保存列对应配置',
  advCardPresetDesc: '下次批量填写同一个模板时，自动套用字段对应关系。',
  advCardPresetBtn: '管理已存配置',
  advCardCliTitle: '离线批量脚本',
  advCardCliDesc: '给技术人员在本地命令行定时跑大批量单据使用。',
  advCardCliBtn: '查看命令',
  faqHeading: '常见问题',
  faq: [
    {
      question: '手里没有文件也能先体验吗？',
      answer: '可以。每套模板都预填了示例内容，你可以直接修改并下载真实 A4 PDF；也可以切到「表格批量生成」点击「用示例批量体验」。',
    },
    {
      question: '支持哪些类型的 PDF 模板？',
      answer: '点击「+ 自定义模板」可上传带输入框的 PDF、普通或扫描件 PDF，甚至 PNG / JPG 图片。系统会自动圈出可填字段，或切换到点选画框模式；暂不支持加密或 XFA 表单。',
    },
    {
      question: '我的单据内容和印章图片会上传服务器吗？',
      answer: '绝不会。所有填表、中文字体与阿语排版、印章去白底、以及 PDF/ZIP 打包都只在你的浏览器本机完成，零外联请求。',
    },
  ],
  footerBrand: 'ArabiForm · 本机单据 PDF 自动填表 · MIT 开源',
  footerLinkArabicGuide: '阿语 PDF 填表指南',
  footerLinkArabicApp: '完整阿语工作台',
  footerLinkLeadingZeros: '保留编号前导零指南',
  footerLinkPrivacy: '隐私与零上传验证',
  footerAdvancedLink: '打开完整高级工作台',
  certificatePresentedTo: '颁发给',
  fields: {
    certificateRecipient: '获证人姓名',
    certificateIssuer: '颁发单位',
    certificateReason: '表彰事由或课程名称',
    certificateDate: '颁发日期',
    certificateHours: '培训学时',
    certificateSerial: '证书编号',
    certificateSignatory: '签发人职务',
    companyName: '公司名称',
    taxId: '统一社会信用代码 / 税号',
    docNo: '单据编号',
    date: '开单日期',
    dueDate: '到期日',
    validUntil: '有效期至',
    clientOrEmployee: '客户名称',
    payer: '付款人',
    employeeName: '员工姓名',
    employeeId: '员工编号',
    iqama: '身份证 / 居留证号',
    department: '部门',
    position: '职位',
    address: '联系地址',
    paymentTerms: '付款条件',
    paymentMethod: '付款方式',
    description: '款项用途 / 说明',
    itemDescription: '报价项目',
    quantity: '数量',
    unitPrice: '单价',
    amount: '金额',
    monthlyWage: '月薪（SAR）',
    baseSalary: '基本工资',
    housing: '住房津贴',
    transport: '交通津贴',
    allowance: '其他津贴',
    gosi: '社保 / GOSI 扣款',
    payrollNationality: 'GOSI 扣款方式',
    payrollNationalId: '沙特国民身份证／居留证号码',
    payrollIban: '沙特 IBAN（24 字符）',
    payrollNetPay: '预期实发工资（WPS）',
    deductions: '其他扣款',
    taxRatePct: '税率（%）',
    currency: '币种',
    payPeriod: '发薪月份',
    startDate: '入职日期',
    endDate: '离职日期',
    settlementReason: '离职原因',
    certificateType: '证明类型',
    notes: '备注',
    signerLeft: '对方签字',
    signerRight: '授权签字人',
  },
  certTypeEmployment: '在职证明',
  certTypeDeparture: '离职证明',
  taxOptionNone: '不含税（隐藏税行）',
  taxOption15: '15% 增值税',
  taxOption5: '5% 税率',
  taxOption6: '6% 增值税',
  taxOption13: '13% 增值税',
};

export const SIMPLE_STRINGS: Readonly<Record<SimpleLocale, SimpleUiStrings>> = {
  en,
  ar,
  'zh-CN': zh,
};

const payrollErrors: Readonly<Record<SimpleLocale, Partial<Record<CommercialErrorCode, string>>>> = {
  en: {
    'required-field': 'Enter the employee name and basic pay.',
    'invalid-amount': 'Use nonnegative decimal amounts at the currency’s precision (SAR: up to two decimal places).',
    'amount-out-of-range': 'The amount is outside the supported range.',
    'invalid-currency': 'Choose a supported payslip currency.',
    'negative-net-pay': 'Deductions exceed gross pay.',
    'payroll-nationality': 'Choose saudi or non-saudi for a GOSI estimate.',
    'payroll-currency': 'GOSI estimates and WPS preflight require SAR.',
    'wps-employee-id': 'Enter the employee ID as text and preserve any leading zeros.',
    'wps-national-id': 'Enter a 10-digit Saudi national ID or Iqama starting with 1 or 2. Use digits 0–9.',
    'wps-iban-format': 'Enter a 24-character Saudi IBAN with uppercase Latin letters, digits 0–9 and no spaces.',
    'wps-iban-checksum': 'Saudi IBAN check digits failed. Compare the IBAN with the original.',
    'wps-net-pay-mismatch': 'Expected net pay must equal basic pay plus allowances minus all deductions, including GOSI.',
  },
  ar: {
    'required-field': 'أدخل اسم الموظف والراتب الأساسي.',
    'invalid-amount': 'أدخل مبالغ عشرية غير سالبة بدقة العملة. يُسمح بمنزلتين عشريتين للريال السعودي.',
    'amount-out-of-range': 'المبلغ خارج النطاق المدعوم.',
    'invalid-currency': 'اختر عملة مدعومة لكشف الراتب.',
    'negative-net-pay': 'إجمالي الخصومات أكبر من إجمالي الراتب.',
    'payroll-nationality': 'اختر سعودي أو غير سعودي لتقدير اشتراك التأمينات.',
    'payroll-currency': 'يتطلب تقدير التأمينات وفحص حماية الأجور استخدام الريال السعودي.',
    'wps-employee-id': 'أدخل الرقم الوظيفي كنص واحتفظ بالأصفار في بدايته.',
    'wps-national-id': 'أدخل رقم الهوية أو الإقامة من 10 خانات يبدأ بـ 1 أو 2. استخدم الأرقام من 0 إلى 9.',
    'wps-iban-format': 'أدخل آيبانًا سعوديًا من 24 خانة بحروف لاتينية كبيرة وأرقام من 0 إلى 9 دون مسافات.',
    'wps-iban-checksum': 'لم ينجح التحقق من رقمي الآيبان. قارن الرقم بالمصدر الأصلي.',
    'wps-net-pay-mismatch': 'يجب أن يساوي الصافي المتوقع الراتب الأساسي مضافًا إليه البدلات ومطروحًا منه جميع الخصومات بما فيها التأمينات.',
  },
  'zh-CN': {
    'required-field': '请输入员工姓名和基本工资。',
    'invalid-amount': '请输入符合币种精度的非负金额。沙特里亚尔最多保留两位小数。',
    'amount-out-of-range': '金额超出支持范围。',
    'invalid-currency': '请选择工资单支持的币种。',
    'negative-net-pay': '扣款合计超过应发工资。',
    'payroll-nationality': '请选择沙特籍或非沙特籍以估算 GOSI。',
    'payroll-currency': 'GOSI 估算和 WPS 预检使用沙特里亚尔。',
    'wps-employee-id': '请以文本格式输入员工编号并保留前导零。',
    'wps-national-id': '请输入以 1 或 2 开头的十位沙特国民身份证或居留证号码。请使用 0–9。',
    'wps-iban-format': '请输入 24 字符的沙特 IBAN，使用大写拉丁字母和 0–9，且不含空格。',
    'wps-iban-checksum': '沙特 IBAN 校验失败。请与原始号码核对。',
    'wps-net-pay-mismatch': '预期实发工资应等于基本工资加津贴，减去包含 GOSI 在内的全部扣款。',
  },
};

export function payrollErrorMessage(locale: SimpleLocale, error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error) || typeof error.code !== 'string') return undefined;
  const messages = payrollErrors[locale];
  return Object.hasOwn(messages, error.code) ? messages[error.code as CommercialErrorCode] : undefined;
}

export function fmt(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match));
}
