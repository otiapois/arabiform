import { commercialConfig } from './commercial-config';
import { CompetitorProofCard } from './components/CompetitorProofCard';
import { PricingComparisonSlot } from './components/PricingComparisonSlot';
import type { WorkbenchLocale } from './labels';

function mountedHref(base: string, path: string): string {
  if (path === '/') return base;
  return base === '/' ? path : `${base}${path.slice(1)}/`;
}

export default function AdvancedRouteDetails({
  locale,
  base,
}: {
  locale: WorkbenchLocale;
  base: string;
}) {
  if (locale === 'zh-CN') return null;
  const arabic = locale === 'ar';
  return (
    <>
      <PricingComparisonSlot config={commercialConfig} locale={arabic ? 'ar' : 'en'} />
      <CompetitorProofCard locale={arabic ? 'ar' : 'en'} />
      <div className="route-prose">
        <h2>{arabic ? 'سير عمل دمج نماذج PDF' : 'The PDF mail merge workflow'}</h2>
        <ul>
          <li><a href={mountedHref(base, '/arabic-pdf-form-filler')}>{arabic ? 'دليل تعبئة PDF العربي' : 'Fill an Arabic PDF form'}</a></li>
          <li><a href={mountedHref(base, '/ar/pdf-mail-merge')} lang="ar">{arabic ? 'دمج بيانات الجداول في ملفات PDF' : 'دمج بيانات الجداول في ملفات PDF'}</a></li>
          <li><a href={mountedHref(base, '/preserve-leading-zeros-pdf')}>{arabic ? 'حفظ الأصفار البادئة في PDF' : 'Preserve leading zeros in PDF fields'}</a></li>
          <li><a href={mountedHref(base, '/privacy-and-proof')}>{arabic ? 'التحقق من الخصوصية والنماذج المدعومة' : 'Check privacy and supported templates'}</a></li>
        </ul>
      </div>
    </>
  );
}
