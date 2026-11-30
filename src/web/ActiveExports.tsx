import { Suspense } from 'react';
import DeferredFillView from './DeferredFillView';
import { ExportPanelContent } from './ExportPanel';
import type { translator } from './labels';
import type { useWorkbench } from './useWorkbench';

export default function ActiveExports({ desk, language, subset, emptySubset, exportCount, zipEligible, pdfEligible }: {
  desk: ReturnType<typeof useWorkbench>;
  language: ReturnType<typeof translator>;
  subset: boolean;
  emptySubset: boolean;
  exportCount: number;
  zipEligible: boolean;
  pdfEligible: boolean;
}) {
  const { arabic, labels } = language;
  return <ExportPanelContent
    language={language} download={desk.download}
    showAll={!subset} exportCount={exportCount}
    zipEnabled={zipEligible && !desk.exporting} pdfEnabled={pdfEligible && !desk.exporting}
    auditEnabled={Boolean(desk.results && !emptySubset && !desk.exporting && !desk.groupingBlocked && !desk.archivePathBlocked)}
    counts={desk.results ? <Suspense><DeferredFillView view="CheckedExportCounts" desk={desk} language={language} /></Suspense> : undefined}
    warning={desk.archivePathBlocked && desk.archivePathProblem !== 'loading'
      && <p className="alert" role="status">{labels.shell.archiveBlocked}</p>}
    scope={(subset || desk.checkedWorker || (desk.grouping && desk.results))
      && <Suspense><DeferredFillView view="ExportDetails" desk={desk} language={language} /></Suspense>}
    printDownloads={<>
      {desk.template && <Suspense><DeferredFillView view="PrintCertificateDownload" desk={desk} language={language} /></Suspense>}
      {desk.grouping && <Suspense><DeferredFillView view="SplitDownload" desk={desk} arabic={arabic} /></Suspense>}
    </>}
    custody={desk.custody ? (label, pending) => (
      <Suspense fallback={pending}><DeferredFillView view="CompletedCustody" desk={desk} arabic={arabic} label={label} /></Suspense>
    ) : undefined}
    feedback={(desk.exporting || desk.exportError) && (
      <Suspense><DeferredFillView view="ExportFeedback" desk={desk} language={language} /></Suspense>
    )}
  />;
}
