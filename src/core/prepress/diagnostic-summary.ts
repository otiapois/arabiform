import type { RosterRow } from '../roster';
import { hashPrepressEffectiveRows } from './effective-rows';
import type { PrepressAudit, PrepressFinding } from './inspector';

const sections = ['bidi', 'print'] as const;
type Section = typeof sections[number];
type SeverityCounts = Record<PrepressFinding['severity'], number>;
type SectionCounts = {
  total: number;
  bySeverity: SeverityCounts;
  codes: { code: string; count: number }[];
};

type AuditSnapshot = {
  status: PrepressAudit['status'];
  severity: PrepressAudit['severity'];
  safeMarginMm: number;
  sources: PrepressAudit['sources'];
  inspectedPages: number;
  findings: Record<Section, SectionCounts>;
};

type CellLocation = { rowIndex: number; sourceRowNumber?: number; fieldName: string };
type SkippedLocation =
  | (CellLocation & { reason: 'missing-counterpart' | 'finding-remains' })
  | { fieldName: string; reason: 'saved-template-finding' };

type RowComparison = { status: 'not-compared'; reason: 'rows-unavailable' | 'audit-blocked' } | {
  status: 'compared';
  beforeRowCount: number;
  afterRowCount: number;
  counts: { changed: number; unaffected: number; skipped: number };
  changed: CellLocation[];
  skipped: SkippedLocation[];
};

export type PrepressDiagnosticSummary = {
  version: 1;
  kind: 'arabiform-prepress-diagnostic-summary';
  processing: { reportComputation: 'file-local'; networkObservation: 'not-measured' };
  before: AuditSnapshot;
  after: AuditSnapshot;
  comparison: RowComparison;
};

function countFindings(findings: readonly PrepressFinding[], section: Section): SectionCounts {
  const bySeverity = { RED: 0, YELLOW: 0, GREEN: 0 };
  const codes = new Map<string, number>();
  let total = 0;
  for (const finding of findings) {
    if (finding.section !== section) continue;
    bySeverity[finding.severity]++;
    codes.set(finding.code, (codes.get(finding.code) ?? 0) + 1);
    total++;
  }
  return { total, bySeverity, codes: [...codes.keys()].sort().map(code => ({ code, count: codes.get(code)! })) };
}

function snapshot(audit: PrepressAudit): AuditSnapshot {
  const { templateSha256, dataSha256, effectiveRowsSha256 } = audit.sources;
  return {
    status: audit.status, severity: audit.severity, safeMarginMm: audit.safeMarginMm,
    sources: { templateSha256, dataSha256, effectiveRowsSha256 },
    inspectedPages: audit.pages.length,
    findings: { bidi: countFindings(audit.findings, 'bidi'), print: countFindings(audit.findings, 'print') },
  };
}

function compareRows(before: readonly RosterRow[], after: readonly RosterRow[], findings: readonly PrepressFinding[]): RowComparison {
  const unresolved = new Map<number, Set<string>>();
  const saved = new Set<string>();
  for (const finding of findings) {
    if (finding.section !== 'bidi' || finding.severity === 'GREEN') continue;
    if (finding.rowIndex === undefined) saved.add(finding.fieldName);
    else {
      const fields = unresolved.get(finding.rowIndex) ?? new Set<string>();
      fields.add(finding.fieldName);
      unresolved.set(finding.rowIndex, fields);
    }
  }
  const changed: CellLocation[] = [];
  const skipped: SkippedLocation[] = [];
  let unaffected = 0;
  for (let rowIndex = 0; rowIndex < Math.max(before.length, after.length); rowIndex++) {
    const prior = before[rowIndex];
    const next = after[rowIndex];
    const cells = new Set([...Object.keys(prior?.values ?? {}), ...Object.keys(next?.values ?? {})]);
    for (const fieldName of [...cells].sort()) {
      const priorValue = prior && Object.hasOwn(prior.values, fieldName) ? prior.values[fieldName] : undefined;
      const nextValue = next && Object.hasOwn(next.values, fieldName) ? next.values[fieldName] : undefined;
      if (priorValue === undefined || nextValue === undefined || prior?.sourceRowNumber !== next?.sourceRowNumber) {
        if (priorValue !== undefined) skipped.push({ rowIndex, sourceRowNumber: prior?.sourceRowNumber, fieldName, reason: 'missing-counterpart' });
        if (nextValue !== undefined) skipped.push({ rowIndex, sourceRowNumber: next?.sourceRowNumber, fieldName, reason: 'missing-counterpart' });
      } else {
        const location = { rowIndex, sourceRowNumber: next?.sourceRowNumber, fieldName };
        if (priorValue !== nextValue) changed.push(location);
        else if (unresolved.get(rowIndex)?.has(fieldName)) skipped.push({ ...location, reason: 'finding-remains' });
        else unaffected++;
      }
    }
  }
  for (const fieldName of [...saved].sort()) skipped.push({ fieldName, reason: 'saved-template-finding' });
  return {
    status: 'compared', beforeRowCount: before.length, afterRowCount: after.length,
    counts: { changed: changed.length, unaffected, skipped: skipped.length }, changed, skipped,
  };
}

export async function createPrepressDiagnosticSummary(
  before: PrepressAudit,
  after: PrepressAudit,
  rows?: { before: readonly RosterRow[]; after: readonly RosterRow[] },
): Promise<PrepressDiagnosticSummary> {
  const beforeSnapshot = snapshot(before);
  const afterSnapshot = snapshot(after);
  let comparison: RowComparison;
  if (before.status !== 'complete' || after.status !== 'complete') comparison = { status: 'not-compared', reason: 'audit-blocked' };
  else if (!rows) comparison = { status: 'not-compared', reason: 'rows-unavailable' };
  else {
    comparison = compareRows(rows.before, rows.after, after.findings);
    const [beforeHash, afterHash] = await Promise.all([hashPrepressEffectiveRows(rows.before), hashPrepressEffectiveRows(rows.after)]);
    if (beforeHash !== beforeSnapshot.sources.effectiveRowsSha256 || afterHash !== afterSnapshot.sources.effectiveRowsSha256) {
      throw new Error('prepress-summary-row-snapshots-do-not-match-audits');
    }
  }
  return {
    version: 1, kind: 'arabiform-prepress-diagnostic-summary',
    processing: { reportComputation: 'file-local', networkObservation: 'not-measured' },
    before: beforeSnapshot, after: afterSnapshot, comparison,
  };
}

const invisibleControls = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu;
const escapeCodePoint = (value: string) => '\\u' + value.charCodeAt(0).toString(16).padStart(4, '0');

export function serializePrepressDiagnosticSummary(summary: PrepressDiagnosticSummary): string {
  return JSON.stringify(summary, null, 2).replace(/"(?:[^"\\]|\\[\s\S])*"/gu, (quoted) =>
    quoted.replace(/[<>&:/\u2028\u2029]/gu, escapeCodePoint).replace(invisibleControls, escapeCodePoint)) + '\n';
}

function escapeHtml(value: string | number): string {
  return String(value).replace(invisibleControls, escapeCodePoint).replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
    .replaceAll(':', '&#58;').replaceAll('/', '&#47;');
}

function auditColumn(audit: AuditSnapshot, section: Section): string {
  const { total, bySeverity, codes } = audit.findings[section];
  return `<td>${total} (${bySeverity.RED} red, ${bySeverity.YELLOW} yellow, ${bySeverity.GREEN} green)${
    codes.length ? `<ul>${codes.map(({ code, count }) => `<li><bdi>${escapeHtml(code)}</bdi> · ${count}</li>`).join('')}</ul>` : ''
  }</td>`;
}

function auditSources(label: string, audit: AuditSnapshot): string {
  const { templateSha256, dataSha256, effectiveRowsSha256 } = audit.sources;
  const items = [['Template', templateSha256], ['Original data', dataSha256], ['Effective rows', effectiveRowsSha256]];
  return `<h3>${label}</h3><dl>${items.map(([source, hash]) => `<dt>${source}</dt><dd><code>${escapeHtml(hash ?? 'Unavailable')}</code></dd>`).join('')}</dl>`;
}

function locationLine(location: CellLocation | SkippedLocation): string {
  const reason = 'reason' in location ? ` · ${escapeHtml(location.reason)}` : '';
  const row = 'rowIndex' in location ? `Row ${location.rowIndex + 1}${location.sourceRowNumber === undefined ? '' : ` (source row ${location.sourceRowNumber})`} · ` : '';
  return `<li>${row}<bdi>${escapeHtml(location.fieldName)}</bdi>${reason}</li>`;
}

export function renderPrepressDiagnosticSummaryHtml({ before, after, comparison }: PrepressDiagnosticSummary): string {
  const heading = 'Before / After BiDi & Print Diagnostic Summary';
  const auditRow = (name: string, beforeValue: string | number, afterValue: string | number) =>
    `<tr><th scope="row">${name}</th><td>${escapeHtml(beforeValue)}</td><td>${escapeHtml(afterValue)}</td></tr>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'none'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">
<title>${escapeHtml(heading)}</title></head><body>
<main><h1>${escapeHtml(heading)}</h1>
<p>Generated locally from the supplied preflight audits. Network activity was unmeasured.</p>
<table><thead><tr><th scope="col">Check</th><th scope="col">Before</th><th scope="col">After</th></tr></thead><tbody>
${auditRow('Audit status', before.status, after.status)}
${auditRow('Severity', before.severity, after.severity)}
${auditRow('Safe margin (mm)', before.safeMarginMm, after.safeMarginMm)}
${auditRow('Pages inspected', before.inspectedPages, after.inspectedPages)}
<tr><th scope="row">BiDi findings</th>${auditColumn(before, 'bidi')}${auditColumn(after, 'bidi')}</tr>
<tr><th scope="row">Print findings</th>${auditColumn(before, 'print')}${auditColumn(after, 'print')}</tr>
</tbody></table>
<h2>Source fingerprints (SHA-256)</h2>${auditSources('Before', before)}${auditSources('After', after)}
<h2>Effective row comparison</h2>
${comparison.status === 'compared'
  ? `<p>Before rows ${comparison.beforeRowCount} · After rows ${comparison.afterRowCount}</p>
<p>Changed ${comparison.counts.changed} · Unaffected ${comparison.counts.unaffected} · Skipped ${comparison.counts.skipped}</p>
${comparison.changed.length ? `<h3>Changed cells</h3><ul>${comparison.changed.map(locationLine).join('')}</ul>` : ''}
${comparison.skipped.length ? `<h3>Skipped locations</h3><ul>${comparison.skipped.map(locationLine).join('')}</ul>` : ''}`
  : `<p>Row comparison unavailable. ${comparison.reason === 'audit-blocked' ? 'A preflight audit was blocked.' : 'Effective row snapshots were unavailable.'}</p>`}
</main></body></html>\n`;
}
