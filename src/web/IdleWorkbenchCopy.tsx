import type { WorkbenchLanguage, WorkbenchLocale } from './labels';

const TERMS_BY_LOCALE: Readonly<Record<WorkbenchLocale, readonly { label: string; ltr?: boolean }[]>> = {
  en: [
    { label: 'AcroForm', ltr: true },
    { label: 'DeviceGray', ltr: true },
    { label: '4-Up Cut-and-Stack', ltr: true },
    { label: 'Lookup Table', ltr: true },
    { label: 'Custody SHA-256', ltr: true },
  ],
  ar: [
    { label: 'AcroForm', ltr: true },
    { label: 'تدرج رمادي' },
    { label: 'طباعة 4 صفحات مع ترتيب القص' },
    { label: 'جدول البحث الإضافي' },
    { label: 'بصمة التحقق SHA-256' },
  ],
  'zh-CN': [
    { label: 'AcroForm', ltr: true },
    { label: '灰度打印' },
    { label: '四合一叠切排版' },
    { label: '关联查找表' },
    { label: '交付清单 SHA-256' },
  ],
};

export function SourceGlossary({ language }: { language: WorkbenchLanguage }) {
  const { terms: meanings, help } = language.labels.guided;
  const termList = TERMS_BY_LOCALE[language.locale] ?? TERMS_BY_LOCALE.en;
  return <details className="source-glossary">
    <summary>{help}</summary>
    <dl>{termList.map((term, index) => <div key={term.label}>
      <dt>{term.ltr ? <bdi lang="en" dir="ltr">{term.label}</bdi> : term.label}</dt><dd>{meanings[index]}</dd>
    </div>)}</dl>
  </details>;
}

export function EmptyPreview({ language: { labels } }: { language: WorkbenchLanguage }) {
  return <>
    <header className="preview-heading wide-heading">
      <div><h2 id="preview-heading">{labels.preview}</h2><p>{labels.previewHelp}</p></div>
    </header>
    <div className="preview-bed empty-preview" data-testid="empty-preview">
      <div className="document-placeholder" aria-hidden="true">
        <span className="document-title" />
        <span className="document-lines" />
        <span className="document-field" />
        <span className="document-fields"><span /><span /></span>
        <span className="document-field document-notes" />
        <span className="document-signature" />
      </div>
      <p className="preview-message">{labels.previewEmpty}</p>
    </div>
  </>;
}
