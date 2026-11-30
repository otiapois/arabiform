import type { ReactNode } from 'react';
import { fillLabel, type translator } from './labels';

export function ExportPanelContent({ language, counts, warning, scope, printDownloads, custody, feedback, download,
  zipEnabled, pdfEnabled, auditEnabled, showAll = true, exportCount = 0 }: {
  language: ReturnType<typeof translator>;
  counts?: ReactNode;
  warning?: ReactNode;
  scope?: ReactNode;
  printDownloads?: ReactNode;
  custody?: (label: ReactNode, pending: ReactNode) => ReactNode;
  feedback?: ReactNode;
  download?: (format: 'zip' | 'merged' | 'csv' | 'json') => void;
  zipEnabled?: boolean;
  pdfEnabled?: boolean;
  auditEnabled?: boolean;
  showAll?: boolean;
  exportCount?: number;
}) {
  const { arabic, labels, zh } = language;
  const custodyLabel = arabic
    ? <>نزّل بيان سلسلة الحيازة <bdi dir="ltr">(.json)</bdi></>
    : (zh?.custody ?? 'Download Custody Manifest (.json)');
  const custodyPending = <button type="button" className="button secondary" data-testid="custody-download" disabled>{custodyLabel}</button>;

  return <>
    <header>
      <h2 id="export-heading">{labels.export}</h2>
      {counts ?? <p data-testid="export-counts">{labels.exportWait}</p>}
    </header>
    <div className="panel-body export-actions">
      {warning}
      {showAll && <p role="status" className="tag tag-pass" data-testid="export-scope">{fillLabel(labels.exportAll, { count: exportCount })}</p>}
      {scope}
      <div className="actions">
        <button type="button" className="button primary" data-testid="download-zip" disabled={!zipEnabled}
          onClick={() => download?.('zip')}>{arabic ? <span>{labels.zip} <bdi dir="ltr">(ZIP)</bdi></span> : labels.zip}</button>
        <button type="button" className="button secondary" disabled={!pdfEnabled}
          onClick={() => download?.('merged')}>{labels.merged}</button>
        {printDownloads}
      </div>
      <div className="actions audit-actions" role="group" aria-label={labels.audit}>
        <button type="button" className="button secondary" disabled={!auditEnabled}
          onClick={() => download?.('csv')}>{arabic ? <span>{labels.auditCsv} <bdi dir="ltr">(CSV)</bdi></span> : labels.auditCsv}</button>
        <button type="button" className="button secondary" disabled={!auditEnabled}
          onClick={() => download?.('json')}>{arabic ? <span>{labels.auditJson} <bdi dir="ltr">(JSON)</bdi></span> : labels.auditJson}</button>
      </div>
      <div className="custody-controls">
        {custody?.(custodyLabel, custodyPending) ?? custodyPending}
      </div>
      {feedback}
    </div>
  </>;
}

export default ExportPanelContent;
