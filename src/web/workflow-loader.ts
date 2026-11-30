import { decodeBase64, loadFonts } from './bundled-assets';
import { loadRosterSource, rosterViews } from './roster-source';
import { HIJRI_DATE_FIELD } from '../core/calculators/hijri-fields';
import type { ConditionalFieldRule } from '../core/rules/conditional-fields';
import type { FillSample } from './useWorkbench';
import type { SampleWorkflow } from './workbench-defaults';
import { inspectFillTemplate, type FillTemplate } from './fill-template-source';
import type { restorePresetSettings } from './presets';
import type { RosterSource } from './roster-source';
import type { LookupAttachment } from './lookup-source';
import type { WorkbenchLocale } from './labels';
import { deliveryDateId, eosbEstimateId, isMenaStarter, menaStarterHash, nitaqatEstimateId, type CalculatorStarterId } from './mena-routes';

// The sample-* chunks contain individual fixture bytes; this module only selects one of them.
const samples = {
  workshop: { load: () => import('virtual:arabiform/sample'), pdf: 'synthetic-acroform.pdf', roster: 'synthetic-roster.csv' },
  clinic: { load: () => import('virtual:arabiform/sample-clinic'), pdf: 'clinic-consent-mixed.pdf', roster: 'clinic-consent-roster.csv' },
  hr: { load: () => import('virtual:arabiform/sample-hr'), pdf: 'multi-page-hr-choices.pdf', roster: 'multi-page-hr-choices.csv' },
  badge: { load: () => import('virtual:arabiform/sample-badge'), pdf: 'landscape-badge.pdf', roster: 'badge-roster.csv' },
} satisfies Record<SampleWorkflow, { load: () => Promise<{ template: string; roster: string }>; pdf: string; roster: string }>;

const vipRules: ConditionalFieldRule[] = [
  { field: 'Name', column: 'Role', operator: 'equals', operand: 'VIP', action: { type: 'set-text', value: 'كبار الشخصيات / VIP' } },
  { field: 'Consent', column: 'Role', operator: 'equals', operand: 'VIP', action: { type: 'set-checkbox', checked: true } },
];
const vipRoster = 'Name,ID,Consent,Role,Clinic\nVIP Guest,00123,false,VIP,North clinic\nStandard Guest,00007,false,Standard,South clinic\n';

export type CalculatorPrefillNotice = Readonly<Record<WorkbenchLocale, string>>;
export type SamplePresentation = { prefilled?: false; notice?: string } | { prefilled: true; notice?: CalculatorPrefillNotice };

const calculatorPrefillNotices = {
  [deliveryDateId]: {
    en: 'The converted date is ready. Use the row editor to enter the delivery number, item code, and other delivery details.',
    ar: 'أُضيف التاريخ المحوّل. استخدم محرّر الصف لإدخال رقم سند التسليم ورمز الصنف وبقية بيانات التسليم.',
    'zh-CN': '已填入转换后的日期。请在行编辑器中补填送货单编号、物品代码和其他交付信息。',
  },
  [eosbEstimateId]: {
    en: 'The benefit estimate is ready. Use the row editor to enter the employee name and ID.',
    ar: 'أُضيف مبلغ المكافأة التقديرية. استخدم محرّر الصف لإدخال اسم الموظف ورقمه الوظيفي.',
    'zh-CN': '已填入预计的离职补偿金额。请在行编辑器中补填员工姓名和工号。',
  },
} satisfies Record<typeof deliveryDateId | typeof eosbEstimateId, CalculatorPrefillNotice>;

type LoadedSample = SamplePresentation & {
  template: FillTemplate;
  roster: RosterSource;
  lookup?: LookupAttachment;
  rules?: ConditionalFieldRule[];
  restoredSettings?: ReturnType<typeof restorePresetSettings>;
};

function takeCalculatorCsv(id: CalculatorStarterId) {
  try {
    const key = menaStarterHash(id);
    const stored = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    if (stored && stored.length <= 8192) {
      const value: unknown = JSON.parse(stored);
      const now = Date.now();
      if (value && typeof value === 'object' && 'expires' in value && typeof value.expires === 'number'
        && value.expires > now && value.expires <= now + 60_000
        && 'csv' in value && typeof value.csv === 'string' && value.csv) return value.csv;
    }
  } catch {
    // A disabled store or malformed transfer has the same recovery path.
  }
  throw new Error('calculator-handoff-unavailable');
}

export async function loadSampleWorkflow(workflow: FillSample, openedAt: Date, locale: 'en' | 'ar'): Promise<LoadedSample> {
  if (workflow === 'prepress') {
    const { loadPrepressDemo } = await import('./prepress-demo');
    return loadPrepressDemo(openedAt, locale);
  }
  if (workflow === 'lookup') {
    const { loadLookupDemo } = await import('./lookup-demo');
    return loadLookupDemo(openedAt, locale);
  }
  if (workflow === 'payroll') {
    const { loadPayrollDemo } = await import('./payroll-demo');
    return loadPayrollDemo(openedAt, locale);
  }
  if (workflow === nitaqatEstimateId) {
    const csv = takeCalculatorCsv(workflow);
    const [{ generateNitaqatSummaryTemplate }, fonts] = await Promise.all([
      import('../core/templates/saudi-nitaqat-summary'), loadFonts(),
    ]);
    const { pdfBytes, filename } = await generateNitaqatSummaryTemplate(fonts);
    const [template, roster] = await Promise.all([
      inspectFillTemplate(filename, pdfBytes),
      loadRosterSource(new File([csv], nitaqatEstimateId + '.csv', { type: 'text/csv' }), openedAt),
    ]);
    if (roster.sheet?.rows.length !== 1) throw new Error('calculator-handoff-unavailable');
    return { template, roster, prefilled: true };
  }
  const prefilled = workflow === eosbEstimateId || workflow === deliveryDateId;
  const starter = workflow === eosbEstimateId ? 'eosb-settlement' : workflow === deliveryDateId ? 'delivery-note' : workflow;
  if (isMenaStarter(starter)) {
    const calculatorCsv = prefilled ? takeCalculatorCsv(workflow) : undefined;
    const [{ generateMenaStarterTemplate }, fonts] = await Promise.all([
      import('../core/templates/mena-starters'), loadFonts(),
    ]);
    const { pdfBytes, csv, filename, csvFilename } = await generateMenaStarterTemplate(starter, fonts);
    const [template, roster] = await Promise.all([
      inspectFillTemplate(filename, pdfBytes),
      loadRosterSource(new File([calculatorCsv ?? csv], prefilled ? starter + '-prefilled.csv' : csvFilename, { type: 'text/csv' }), openedAt),
    ]);
    const starterTemplate = { ...template, starter };
    if (prefilled) {
      if (roster.sheet?.rows.length !== 1) throw new Error('calculator-handoff-unavailable');
      if (workflow === deliveryDateId) {
        // Offer the rest of the delivery-note fields for editing while preserving the date-only source bytes.
        const headers = template.info.fields.map(({ name }) => name).filter((name) => name !== HIJRI_DATE_FIELD);
        roster.sheet = { ...roster.sheet, headers: [...new Set([...roster.sheet.headers, ...headers])] };
      }
      return { template: starterTemplate, roster, prefilled: true, notice: calculatorPrefillNotices[workflow] };
    }
    return {
      template: starterTemplate,
      roster,
      notice: locale === 'ar' ? 'عينة اصطناعية بأسماء وأرقام خيالية.' : 'Synthetic sample with fictional names and numbers.',
    };
  }
  const conditional = starter === 'conditional';
  const sample = samples[conditional ? 'clinic' : starter];
  const [assets, parser, virtual] = await Promise.all([
    sample.load(), import('../core/roster'), import('../core/roster/virtual-columns'),
  ]);
  const bytes = decodeBase64(assets.template);
  const rosterBytes = conditional ? new TextEncoder().encode(vipRoster) : decodeBase64(assets.roster);
  const rosterName = conditional ? 'synthetic-vip-standard.csv' : sample.roster;
  const [template, data] = await Promise.all([inspectFillTemplate(sample.pdf, bytes), parser.readRoster(rosterBytes, rosterName)]);
  const notice = conditional
    ? locale === 'ar' ? 'بيانات اصطناعية من صفّين. تعرض قاعدة VIP عبارة ثنائية اللغة في حقل الاسم وتحدّد مربّعي الموافقة.'
      : 'Two synthetic rows. The VIP rules set a bilingual banner in Name and check both Consent boxes.'
    : workflow === 'workshop'
    ? locale === 'ar' ? 'الأسماء والأرقام خيالية. في الصف الأخير اسم طويل يتجاوز مساحة الحقل عمدًا.'
      : 'Fictional names and IDs. The final row intentionally contains a name that exceeds its field.'
    : locale === 'ar' ? 'ملفات بأسماء وهمية. راجع الصف المُعلَّم لتجربة هذا المسار.'
      : 'Fictional files. Review the flagged row to try this workflow.';
  return {
    template,
    roster: { name: rosterName, bytes: rosterBytes, sheet: data.sheets[0], engine: parser, virtual, views: rosterViews, localDate: virtual.localVirtualDate(openedAt) },
    rules: conditional ? vipRules : undefined,
    notice,
  };
}
