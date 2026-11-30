import { BatchWorkerProgressSlot } from './components/BatchWorkerProgressSlot';
import { fillLabel } from './labels';
import { activeFillLabels } from './active-fill-labels';
import Queue from './Queue';
import { sourceProblem } from './source-problems';

const en = {
  addMapping: 'Map at least one PDF field to check the rows.',
  addMappingForExport: 'Map at least one PDF field to export PDFs.',
  preflight: 'Checking rows',
  zip: 'Creating ZIP',
  merged: 'Merging PDFs',
  split: 'Merging PDFs by group',
  cancelBatch: 'Cancel batch',
  resumeBatch: 'Resume batch',
  pausedBatch: 'Batch canceled. Your files and edits are ready to check again.',
  sourceWarningCount: '{count} rows have source warnings. Review those values before using the PDFs.',
};

const ar: typeof en = {
  addMapping: 'اربط حقل PDF واحدًا على الأقل لفحص الصفوف.',
  addMappingForExport: 'اربط حقل PDF واحدًا على الأقل لتصدير الملفات.',
  preflight: 'فحص الصفوف',
  zip: 'إنشاء أرشيف ZIP',
  merged: 'دمج ملفات PDF',
  split: 'دمج ملفات PDF حسب المجموعة',
  cancelBatch: 'أوقف الدفعة',
  resumeBatch: 'استأنف الدفعة',
  pausedBatch: 'توقّفت الدفعة. يمكنك إعادة الفحص بالملفات والتعديلات الحالية.',
  sourceWarningCount: 'صفوف بها تنبيهات: {count}. راجع هذه القيم قبل استخدام ملفات PDF.',
};

export default function ActiveQueue(props: Parameters<typeof Queue>[0]) {
  const { desk, language: { arabic, zh } } = props;
  const { progress, warningRows } = desk;
  const labels = zh?.queue ?? (arabic ? ar : en);

  return (
    <>
      {warningRows > 0 && <p className="alert warning">{fillLabel(labels.sourceWarningCount, { count: warningRows })}</p>}
      {desk.preflightError && <p role="alert" className="alert">{sourceProblem(desk.preflightError, arabic) ?? zh?.queue.pdfError ?? activeFillLabels(arabic).pdfError}</p>}
      <BatchWorkerProgressSlot labels={labels} progress={progress} paused={desk.paused}
        cancel={desk.cancel} resume={desk.resume} resumeDisabled={(!desk.hasMapping && !desk.schemaRules.length) || desk.fontBlocked} />
      {desk.template && !desk.hasMapping && <p className="queue-note">{desk.schemaRules.length ? labels.addMappingForExport : labels.addMapping}</p>}
      <Queue {...props} />
    </>
  );
}
