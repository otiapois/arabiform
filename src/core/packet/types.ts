import type { FieldDiagnostic } from '../pdf';
import type { ArchivePathReport, ArchivePathSanitization } from '../archive/path-contract';
import type { ArchivePathSettings } from '../archive/path-settings';
import type { FontBytes } from '../pdf/shaping';
import type { ColorMode, MonochromeProof } from '../pdf/monochrome';
import type { RosterWarning } from '../roster';
import type { LookupIssue, LookupJoinAudit, LookupJoinOptions, LookupRosterInput } from '../roster/lookup-join';

export interface PacketTemplate {
  bytes: Uint8Array | ArrayBuffer;
  name: string;
  title?: string;
  mapping?: Readonly<Record<string, string>>;
}

export interface PacketInput {
  templates: readonly PacketTemplate[];
  roster: LookupRosterInput;
  lookup?: LookupRosterInput & LookupJoinOptions;
  fonts: FontBytes;
  groupByColumn?: string;
  filenamePattern?: string;
  archivePathSettings?: ArchivePathSettings;
  localDate?: string;
  includeCover?: boolean;
  colorMode?: ColorMode;
}

export interface PacketRunOptions {
  signal?: AbortSignal;
  onProgress?: (progress: { phase: 'preflight' | 'assemble'; completed: number; total: number }) => void;
}

export interface PacketIssue extends Partial<Omit<FieldDiagnostic, 'field' | 'code'>> {
  code: string;
  message: string;
  templateIndex?: number;
  templateName?: string;
  fieldName?: string;
  columnName?: string;
}

export interface PacketRow {
  rowNumber: number;
  status: 'ready' | 'flagged';
  filename: string;
  path: string;
  pathSanitizations?: ArchivePathSanitization[];
  issues: PacketIssue[];
  sourceWarnings: RosterWarning[];
}

interface PacketFingerprint { bytes: number; sha256: string }

export interface PacketDocument {
  templateIndex: number;
  title: string;
  startPage: number;
  pageCount: number;
}

export interface PacketManifest extends Partial<MonochromeProof>, Partial<ArchivePathReport> {
  version: 1;
  kind: 'arabiform-packet-custody';
  sources: {
    templates: (PacketFingerprint & { templateIndex: number; name: string; title: string; pageCount: number })[];
    roster: PacketFingerprint & { name: string; sheetName?: string };
    lookupTable?: PacketFingerprint & { name: string; sheetName?: string };
  };
  outputs: (PacketFingerprint & { rowNumber: number; filename: string; path: string; pageCount: number; documents: PacketDocument[] })[];
  groupByColumn?: string;
  lookupJoin?: LookupJoinAudit;
}

export interface PacketOutput {
  zipBytes: Uint8Array;
  manifest: PacketManifest;
  manifestJson: string;
}

export type PacketPreflightResult =
  | { status: 'blocked'; issues: PacketIssue[]; lookupJoin?: LookupJoinAudit; lookupIssues?: LookupIssue[] }
  | ({ status: 'checked'; rows: PacketRow[]; ready: number; flagged: number; lookupJoin?: LookupJoinAudit; lookupIssues?: LookupIssue[];
    assemble: (options?: PacketRunOptions) => Promise<PacketOutput> } & Partial<ArchivePathReport>);
