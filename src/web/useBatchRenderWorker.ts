import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { ArchivePathPlan } from '../core/archive/path-planner';
import type { CustodyManifest, CustodySources } from '../core/audit/custody';
import type { GroupingPlan } from '../core/export/grouping';
import type { AlignOverride } from '../core/pdf/alignment';
import type { ApprovalSealSettings } from '../core/pdf/approval-seal-settings';
import type { Imposition } from '../core/pdf/exports';
import type { FourUpOptions } from '../core/pdf/imposition-settings';
import type { FieldTypographyMap } from '../core/pdf/field-typography';
import type { ColorMode } from '../core/pdf/monochrome';
import type { QrStampSettings } from '../core/pdf/qr-settings';
import type { WatermarkSettings } from '../core/pdf/watermark-settings';
import type { BoundaryRowSpotlight } from '../core/preflight/spotlight';
import type { FilenamePlan, RosterRow } from '../core/roster';
import type { resolveVirtualMapping, VirtualColumnMapping } from '../core/roster/virtual-columns';
import type { MaskPolicy } from '../core/shaping/redaction';
import type { BatchInput, BatchProgress, BatchRowResult, MergeCoverSheet } from '../core/worker/protocol';
import type { createBatchWorker } from './worker/client';
import type { MergedPrintCache } from './batch-exports';
import { resolveRowSelection, type RowSelection } from '../core/worker/row-selection';
import type { FontMode } from './presets';
import { loadFonts } from './bundled-assets';
import { errorCode, saveDownload } from './resources';
import { useRecordPreview, type RenderRecord } from './useRecordPreview';

export type BatchWorker = ReturnType<typeof createBatchWorker>;
export type ExportKind = 'zip' | 'merged' | 'split' | 'certificate' | 'csv' | 'json';
export type CustodyOutputs = Pick<CustodyManifest, 'entries' | 'mergedPdfSha256' | 'groupByColumn' | 'groups' | 'qrRecords'
  | 'redactedFields' | 'monochromeProof' | 'colorSpace' | 'contrastRatios' | 'plannedArchivePaths' | 'pathSanitizations'>;

export type OutputSettings = {
  filenamePlans: readonly FilenamePlan[];
  rowSelection: RowSelection;
  grouping?: GroupingPlan;
  groupingBlocked: boolean;
  archivePaths?: ArchivePathPlan;
  archivePathBlocked?: boolean;
  flattenZip: boolean;
  colorMode?: ColorMode;
  cover?: Omit<MergeCoverSheet, 'filenames'>;
  watermark?: WatermarkSettings;
  qrStamp?: Exclude<QrStampSettings, { placement: 'none' }>;
  approvalSeal?: ApprovalSealSettings;
  imposition?: Imposition;
  fourUp?: FourUpOptions;
};

export type BatchSettings = {
  template: Uint8Array;
  templateName: string;
  roster: Uint8Array;
  rosterName: string;
  sheetName?: string;
  lookup?: BatchInput['lookup'];
  lookupTableName?: string;
  rows: readonly RosterRow[];
  hasHijri?: boolean;
  mapping: Record<string, string>;
  virtualMappings: Record<string, VirtualColumnMapping>;
  localDate: string;
  resolveVirtualMapping: typeof resolveVirtualMapping;
  alignOverrides: Record<string, AlignOverride>;
  fieldTypography: FieldTypographyMap;
  maskPolicies?: Record<string, MaskPolicy>;
  archiveProtectedColumns?: BatchInput['archiveProtectedColumns'];
  minFontSize: number;
  font: FontMode;
  customFont?: Uint8Array;
  conditional?: Omit<NonNullable<BatchInput['conditional']>, 'rows'>;
  schema?: Omit<NonNullable<BatchInput['schema']>, 'rows'>;
};

export function useBatchRenderWorker(batch: BatchSettings | null, selected: number, output: OutputSettings, sealPreviewBlocked: boolean) {
  const generation = useRef(0);
  const worker = useRef<BatchWorker | undefined>(undefined);
  const exportLock = useRef<symbol | undefined>(undefined);
  const [revision, setRevision] = useState(0);
  const [paused, setPaused] = useState(false);
  const [checked, setChecked] = useState<{
    batch: BatchSettings; results?: BatchRowResult[]; custody?: CustodySources; spotlight?: BoundaryRowSpotlight; client?: BatchWorker; error?: string;
  }>();
  const [exported, setExported] = useState<{ settings: OutputSettings; digests: CustodyOutputs }>();
  const [progress, setProgress] = useState<BatchProgress>();
  const [exporting, setExporting] = useState<ExportKind>();
  const [exportError, setExportError] = useState<{ code: string; rowNumber?: number }>();
  const current = checked?.batch === batch ? checked : undefined;
  const mergedCache = useMemo<MergedPrintCache>(() => ({}), [current?.client, output]);
  const results = current?.results;
  const exportScope = useMemo(() => resolveRowSelection(results ?? [], output.rowSelection), [results, output.rowSelection]);
  const exportCount = exportScope.selectedRowNumbers.length;
  const { approvalSeal } = output;
  const colorMode = output.colorMode === 'monochrome-print' ? output.colorMode : undefined;
  const qrStamp = approvalSeal || colorMode ? output.qrStamp : undefined;
  const watermark = colorMode ? output.watermark : undefined;
  const renderRecord = useCallback<RenderRecord>(async (client, row) => {
    if (!approvalSeal && !colorMode) return client.preview(row);
    const request = qrStamp ? await import('./batch-exports').then(({ makeQrPrintRequest }) =>
      makeQrPrintRequest(batch!, qrStamp, [row + 1])) : undefined;
    return client.preview(row, { approvalSeal, qrStamp: request, ...(colorMode && { colorMode, watermark }) });
  }, [approvalSeal, batch, colorMode, qrStamp, watermark]);
  const visibleRow = results?.[selected]?.status === 'pass' ? selected : undefined;
  const proofRow = approvalSeal && exportCount ? (visibleRow !== undefined && exportScope.selectedRowNumbers.includes(visibleRow + 1)
    ? visibleRow : exportScope.selectedRowNumbers[0]! - 1) : undefined;
  const previewClient = sealPreviewBlocked ? undefined : current?.client;
  const currentPreview = useRecordPreview(previewClient, visibleRow, renderRecord, Boolean(approvalSeal || colorMode));
  const alternateProof = useRecordPreview(previewClient, proofRow === visibleRow ? undefined : proofRow, renderRecord, true);
  const proof = proofRow === undefined ? undefined : proofRow === visibleRow ? currentPreview : alternateProof;
  const sealCheckPending = proofRow !== undefined && !proof && !sealPreviewBlocked;
  const checking = Boolean(batch && !current && !paused);
  const activeProgress = progress ?? (checking && batch
    ? { phase: 'preflight' as const, completed: 0, total: batch.rows.length } : undefined);

  function invalidate(unpause = false) {
    const next = ++generation.current;
    const client = worker.current;
    worker.current = undefined;
    client?.dispose();
    exportLock.current = undefined;
    setRevision(next);
    setChecked(undefined);
    setExported(undefined);
    setProgress(undefined);
    setExporting(undefined);
    setExportError(undefined);
    if (unpause) setPaused(false);
  }

  function trackProgress(client: BatchWorker) {
    let lastPaint = -Infinity;
    return (update: BatchProgress) => {
      // The UI already shows zero before the worker reports progress.
      if (update.completed === 0 || worker.current !== client) return;
      const now = performance.now();
      if (now - lastPaint >= 80 || update.completed === update.total) {
        const firstIntermediate = lastPaint === -Infinity && update.completed < update.total;
        lastPaint = now;
        // Commit once before a queued worker result can batch away the intermediate update.
        if (firstIntermediate) flushSync(() => setProgress(update));
        else setProgress(update);
      }
    };
  }

  useEffect(() => {
    if (!batch || paused) return;
    let active = true;
    let client: BatchWorker | undefined;
    const timer = window.setTimeout(async () => {
      try {
        const [{ createBatchWorker, makeBatchInput }, fonts] = await Promise.all([import('./batch-preflight'), loadFonts()]);
        if (!active || generation.current !== revision) return;
        client = createBatchWorker();
        worker.current = client;
        const { rows: results, custody, spotlight } = await client.preflight(makeBatchInput(batch, fonts), trackProgress(client));
        if (worker.current === client) {
          setChecked({ batch, results, custody, spotlight, client });
          setProgress(undefined);
        }
      } catch (error) {
        if (active && generation.current === revision) {
          worker.current = undefined;
          client?.dispose();
          setChecked({ batch, error: errorCode(error, 'pdfError') });
          setProgress(undefined);
        }
      }
    }, 140);

    return () => {
      active = false;
      window.clearTimeout(timer);
      if (client && worker.current === client) {
        worker.current = undefined;
        client.dispose();
      }
    };
  }, [batch, paused, revision]);

  function cancel() {
    invalidate();
    setPaused(true);
  }

  async function download(kind: ExportKind) {
    const client = worker.current;
    if (!batch || !client || !results || exportLock.current || output.archivePathBlocked) return;
    const pdf = kind !== 'csv' && kind !== 'json';
    if (!exportCount && (output.rowSelection !== 'all-ready' || pdf)) return;
    if ((output.groupingBlocked && kind !== 'merged' && kind !== 'certificate') || (kind === 'split' && !output.grouping)) return;
    const operation = Symbol();
    exportLock.current = operation;
    setExporting(kind);
    setExportError(undefined);
    const currentExport = () => exportLock.current === operation && worker.current === client;
    try {
      if (pdf) {
        setProgress({ phase: kind === 'certificate' ? 'merged' : kind, completed: 0, total: exportCount });
      }
      const { buildDownload } = await import('./batch-exports');
      if (!currentExport()) return;
      const names = kind === 'certificate' ? { templateName: batch.templateName, rosterName: batch.rosterName,
        ...(batch.lookupTableName && { lookupTableName: batch.lookupTableName }) } : undefined;
      const download = await buildDownload(kind, client, trackProgress(client), batch, results, output, exportScope, currentExport, mergedCache, names, current?.custody?.lookupJoin);
      if (download && currentExport()) {
        const { data, filename, mime, digests } = download;
        saveDownload(data, filename, mime);
        if (digests) {
          setExported((previous) => {
            const prior = previous?.settings === output ? previous.digests : undefined;
            return { settings: output, digests: { ...prior, ...digests, ...(digests.contrastRatios && {
              contrastRatios: { ...prior?.contrastRatios, ...digests.contrastRatios },
            }) } };
          });
        }
      }
    } catch (error) {
      if (exportLock.current === operation) {
        const rowNumber = error instanceof Error && 'rowNumber' in error && typeof error.rowNumber === 'number' ? error.rowNumber : undefined;
        setExportError({ code: errorCode(error, 'exportError') || 'exportError', rowNumber });
      }
    } finally {
      if (exportLock.current === operation) {
        exportLock.current = undefined;
        setExporting(undefined);
        setProgress(undefined);
      }
    }
  }

  return {
    results, checking, paused, progress: activeProgress, preflightError: current?.error,
    exportScope, exportCount, custody: current?.custody,
    checkedWorker: current?.client, spotlight: current?.spotlight,
    custodyOutputs: exported?.settings === output ? exported.digests : undefined,
    previewBytes: currentPreview?.bytes, previewError: sealPreviewBlocked || Boolean(currentPreview?.problem), renderRecord, sealPreviewBlocked,
    sealProblem: approvalSeal ? proof?.problem ?? currentPreview?.problem : undefined,
    sealCheckPending, sealPrintBlocked: sealCheckPending || Boolean(proof?.problem),
    exporting: Boolean(exporting), exportError,
    exportLocked: () => Boolean(exportLock.current),
    invalidate, clearExportError: () => setExportError(undefined), cancel,
    resume: () => invalidate(true), download,
  };
}
