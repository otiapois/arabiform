import type { WorkbenchLanguage } from './labels';

const terms = ['AcroForm', 'DeviceGray', '4-Up Cut-and-Stack', 'Lookup Table', 'Custody SHA-256'];

export function SourceGlossary({ language }: { language: WorkbenchLanguage }) {
  const { terms: meanings, help } = language.labels.guided;
  return <details className="source-glossary">
    <summary>{help}</summary>
    <dl>{terms.map((term, index) => <div key={term}>
      <dt><bdi lang="en" dir="ltr">{term}</bdi></dt><dd>{meanings[index]}</dd>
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
