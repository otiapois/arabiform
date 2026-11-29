import templateUrl from '../../fixtures/m34/prepress-stress.pdf?inline';
import csv from '../../fixtures/m34/prepress-stress.csv?raw';
import { decodeBase64 } from './bundled-assets';
import { inspectFillTemplate } from './fill-template-source';
import { loadRosterSource } from './roster-source';

export async function loadPrepressDemo(openedAt: Date, locale: 'en' | 'ar') {
  const [template, roster] = await Promise.all([
    inspectFillTemplate('prepress-stress.pdf', decodeBase64(templateUrl.split(',')[1]!)),
    loadRosterSource(new File([csv], 'prepress-stress.csv', { type: 'text/csv' }), openedAt),
  ]);
  const notice = locale === 'ar' ? 'عينة اصطناعية بصفحة مدوّرة ونصوص عربية وإنجليزية تحتاج إلى مراجعة.'
    : 'Fictional data with a rotated page and mixed Arabic-English text to review.';
  return { template: { ...template, synthetic: true }, roster, notice };
}
