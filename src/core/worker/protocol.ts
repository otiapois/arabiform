import type { CustodyEntry, CustodyLookupInput, CustodySources, GroupedCustodyEntry } from '../audit/custody';
import type { ArchivePathPlan, ArchivePathReport } from '../archive/path-contract';
import type { CustodyQrRecord } from '../custody/records';
import type { HijriSourceRow } from '../calculators/hijri-fields';
import type { DispatchPackResult, DispatchSettings } from '../dispatch/eml-pack';
import type { GroupingPlan } from '../export/grouping';
import type { PrintEstimateRequest, PrintJobEstimate } from '../export/print-estimator';
import type { FourUpOptions, Imposition, PreflightOptions, RowPreflightResult } from '../pdf';
import type { ApprovalSealProblem, ApprovalSealSettings } from '../pdf/approval-seal-settings';
import type { ColorMode, MonochromeProof } from '../pdf/monochrome';
import type { BatchQrPrintRequest, CoverLanguage } from '../pdf/qr-settings';
import type { WatermarkSettings } from '../pdf/watermark-settings';
import type { PrintCertificateNames } from '../pdf/print-certificate';
import type { RowSelection } from './row-selection';
import type { BoundaryRowSpotlight } from '../preflight/spotlight';
import type { LookupJoinAudit } from '../roster/lookup-join';
import type { ConditionalFieldRule } from '../rules/conditional-fields';
import type { TafqeetSourceRow } from '../tafqeet/fields';
import type { RosterSchemaDiagnostic, RosterSchemaRule } from '../validation/roster-schema';

export interface BatchInput {
  template: Uint8Array | ArrayBuffer;
  roster: Uint8Array | ArrayBuffer;
  sheetName?: string;
  lookup?: CustodyLookupInput;
  localDate?: string;
  archiveProtectedColumns?: readonly string[];
  rows: readonly Record<string, string>[];
  tafqeetRows?: readonly TafqeetSourceRow[];
  tafqeetProtectedInputs?: readonly (keyof TafqeetSourceRow)[];
  hijriRows?: readonly HijriSourceRow[];
  hijriProtectedInput?: boolean;
  conditional?: { rules: readonly ConditionalFieldRule[]; columns: readonly string[]; rows: readonly Record<string, string>[] };
  schema?: { rules: readonly RosterSchemaRule[]; columns: readonly string[]; rows: readonly Record<string, string>[] };
  options: PreflightOptions;
}

export type BatchRowResult = Omit<RowPreflightResult, 'pdfBytes'> & { schemaDiagnostics?: RosterSchemaDiagnostic[] };
export interface BatchProgress {
  phase: 'preflight' | 'zip' | 'merged' | 'split' | 'dispatch';
  completed: number;
  total: number;
}

export type { CoverLanguage } from '../pdf/qr-settings';
export type MergeCoverSheet = {
  coverLanguage?: CoverLanguage; locale: 'en' | 'ar'; templateName: string; filenames: readonly string[];
  includeCustody?: boolean; exportedAt?: string;
};
export type PreviewPrintOptions = { approvalSeal?: ApprovalSealSettings; qrStamp?: BatchQrPrintRequest; watermark?: WatermarkSettings; colorMode?: ColorMode };

type IndividualZipRequest = { filenames: readonly string[]; flattenZip?: boolean;
  rowSelection?: RowSelection; grouping?: GroupingPlan; archivePaths?: ArchivePathPlan } & PreviewPrintOptions;

export type DispatchRequest = IndividualZipRequest & {
  settings: DispatchSettings;
  rows: readonly Readonly<Record<string, string>>[];
  unsafeFilenameRows?: readonly number[];
  protectedColumns?: readonly string[];
  includePdfZip?: true;
};

export type BatchCommand =
  | { phase: 'preflight'; input: BatchInput }
  | ({ phase: 'preview'; rowIndex: number } & PreviewPrintOptions)
  | ({ phase: 'estimate' } & PrintEstimateRequest)
  | ({ phase: 'zip' } & IndividualZipRequest)
  | ({ phase: 'dispatch' } & DispatchRequest)
  | ({ phase: 'merged'; coverSheet?: MergeCoverSheet; rowSelection?: RowSelection; imposition?: Imposition; fourUp?: FourUpOptions } & PreviewPrintOptions)
  | ({ phase: 'split'; grouping: GroupingPlan; coverSheet?: MergeCoverSheet; rowSelection?: RowSelection; imposition?: Imposition; fourUp?: FourUpOptions } & PreviewPrintOptions)
  | { phase: 'certificate'; merged: Pick<BatchMergedResult, 'bytes' | 'mergedPdfSha256'>; names: PrintCertificateNames };

export type BatchRequest = BatchCommand & { id: number };
export interface BatchPreflightResult { rows: BatchRowResult[]; custody: CustodySources; spotlight: BoundaryRowSpotlight; lookupJoin?: LookupJoinAudit }
export interface BatchZipResult extends Partial<MonochromeProof>, Partial<ArchivePathReport> { bytes: Uint8Array; entries: CustodyEntry[]; groupByColumn?: string; qrRecords?: CustodyQrRecord[]; redactedFields?: string[] }
export interface BatchMergedResult extends Partial<MonochromeProof> { bytes: Uint8Array; mergedPdfSha256: string; qrRecords?: CustodyQrRecord[]; redactedFields?: string[] }
export interface BatchSplitResult extends Partial<MonochromeProof> { bytes: Uint8Array; groupByColumn: string; groups: GroupedCustodyEntry[]; qrRecords?: readonly CustodyQrRecord[]; redactedFields?: string[] }
export type BatchDispatchResult = DispatchPackResult & { pdfZip?: BatchZipResult };
export type BatchResult = BatchPreflightResult | BatchZipResult | BatchMergedResult | BatchSplitResult | BatchDispatchResult | PrintJobEstimate | Uint8Array | undefined;
export type BatchResponse = { id: number } & (
  | { kind: 'progress'; progress: BatchProgress }
  | { kind: 'result'; result: BatchResult }
  | { kind: 'error'; message: string; approvalSealProblem?: ApprovalSealProblem }
);
