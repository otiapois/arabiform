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

function severityClass(severity: PrepressAudit['severity']): string {
  return severity === 'RED' ? 'sev-red' : severity === 'YELLOW' ? 'sev-yellow' : 'sev-green';
}

function auditColumn(audit: AuditSnapshot, section: Section): string {
  const { total, bySeverity, codes } = audit.findings[section];
  return `<td><div class="finding-summary"><strong>${total}</strong> <span class="muted">(${bySeverity.RED} red, ${bySeverity.YELLOW} yellow, ${bySeverity.GREEN} green)</span></div>${
    codes.length ? `<ul class="code-list">${codes.map(({ code, count }) => `<li><bdi>${escapeHtml(code)}</bdi> <span class="code-count">${count}</span></li>`).join('')}</ul>` : ''
  }</td>`;
}

function auditSources(label: string, audit: AuditSnapshot): string {
  const { templateSha256, dataSha256, effectiveRowsSha256 } = audit.sources;
  const items = [['Template', templateSha256], ['Original data', dataSha256], ['Effective rows', effectiveRowsSha256]];
  return `<section class="card"><h3>${label}</h3><dl class="digest-list">${items.map(([source, hash]) => `<div class="digest-row"><dt>${source}</dt><dd><code>${escapeHtml(hash ?? 'Unavailable')}</code></dd></div>`).join('')}</dl></section>`;
}

function locationLine(location: CellLocation | SkippedLocation): string {
  const reason = 'reason' in location ? ` <span class="reason-tag">${escapeHtml(location.reason)}</span>` : '';
  const row = 'rowIndex' in location ? `<span class="row-ref">Row ${location.rowIndex + 1}${location.sourceRowNumber === undefined ? '' : ` (source row ${location.sourceRowNumber})`}</span> ` : '';
  return `<li>${row}<bdi class="field-ref">${escapeHtml(location.fieldName)}</bdi>${reason}</li>`;
}

const diagnosticReportCss = `
:root{color-scheme:light;--paper:#f6f5ee;--surface:#fffef9;--ink:#202a24;--muted:#526157;--line:#d5dcd1;--forest:#204b39;--green-soft:#e6efe6;--amber:#78480e;--amber-soft:#fbefdc;--red:#9a2e24;--red-soft:#fff0eb}
*{box-sizing:border-box}
body{margin:0;padding:24px 16px;background:var(--paper);color:var(--ink);font:15px/1.55 system-ui,-apple-system,Segoe UI,sans-serif}
main{max-width:960px;margin:0 auto;display:grid;gap:20px}
.report-head{background:var(--surface);border:1px solid var(--line);border-top:4px solid var(--forest);border-radius:10px;padding:20px 22px}
.eyebrow{margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--forest)}
h1{margin:0 0 6px;font:600 24px/1.2 Georgia,Times,serif;color:var(--ink)}
h2{margin:0 0 10px;font:600 18px/1.25 Georgia,Times,serif;color:var(--ink)}
h3{margin:0 0 8px;font-size:15px;color:var(--forest)}
p{margin:0}
.lead{color:var(--muted);font-size:14px}
.kpi-strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}
.kpi{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:12px 14px;display:grid;gap:4px}
.kpi-label{font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.03em}
.kpi-value{font-size:18px;font-weight:700;color:var(--ink)}
.card{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:16px 18px;break-inside:avoid}
table{width:100%;border-collapse:collapse;text-align:left;background:var(--surface);border:1px solid var(--line);border-radius:10px;overflow:hidden}
thead th{padding:10px 14px;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);background:#eff2ea;border-bottom:1px solid var(--line)}
tbody th,tbody td{padding:11px 14px;vertical-align:top;border-bottom:1px solid var(--line);font-size:14px}
tbody tr:last-child th,tbody tr:last-child td{border-bottom:0}
tbody th{width:24%;font-weight:650;color:var(--ink);background:#fafaf5}
.pill{display:inline-block;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:700;border:1px solid transparent}
.sev-red{color:var(--red);background:var(--red-soft);border-color:#e5bfb5}
.sev-yellow{color:var(--amber);background:var(--amber-soft);border-color:#e3caa0}
.sev-green{color:var(--forest);background:var(--green-soft);border-color:#b8d0be}
.muted{color:var(--muted);font-size:13px}
.finding-summary{margin-bottom:4px}
.code-list{margin:6px 0 0;padding-left:16px;display:grid;gap:3px;font-size:13px}
.code-count{font-family:ui-monospace,Consolas,monospace;font-weight:700;color:var(--forest)}
.digest-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px}
.digest-list{margin:0;display:grid;gap:8px}
.digest-row{display:grid;gap:2px}
.digest-row dt{font-size:12px;font-weight:700;color:var(--muted)}
.digest-row dd{margin:0}
code{display:block;font:12px/1.45 ui-monospace,Consolas,monospace;background:var(--paper);border:1px solid var(--line);border-radius:5px;padding:4px 7px;word-break:break-all;color:var(--ink)}
.location-list{margin:6px 0 0;padding-left:18px;display:grid;gap:5px;font-size:13px}
.row-ref{font-weight:650;color:var(--ink)}
.field-ref{font-family:ui-monospace,Consolas,monospace;background:#eef2eb;padding:1px 5px;border-radius:4px}
.reason-tag{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;background:var(--amber-soft);color:var(--amber);font-size:12px;font-weight:650}
.summary-meta{display:flex;flex-wrap:wrap;gap:8px 18px;font-size:14px;margin-bottom:10px}
@media print{
  body{background:#fff;padding:0;font-size:12px}
  main{gap:12px}
  .report-head,.card,.kpi,table{border-color:#9aa39b;box-shadow:none}
  .card,tr{break-inside:avoid}
}
`.trim();

export function renderPrepressDiagnosticSummaryHtml({ before, after, comparison }: PrepressDiagnosticSummary): string {
  const heading = 'Before / After BiDi & Print Diagnostic Summary';
  const auditRow = (name: string, beforeValue: string | number, afterValue: string | number) =>
    `<tr><th scope="row">${name}</th><td>${escapeHtml(beforeValue)}</td><td>${escapeHtml(afterValue)}</td></tr>`;
  const severityRow = `<tr><th scope="row">Severity</th><td><span class="pill ${severityClass(before.severity)}">${escapeHtml(before.severity)}</span></td><td><span class="pill ${severityClass(after.severity)}">${escapeHtml(after.severity)}</span></td></tr>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; connect-src 'none'; img-src 'none'; font-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">
<title>${escapeHtml(heading)}</title><style>${diagnosticReportCss}</style></head><body>
<main>
<header class="report-head">
<p class="eyebrow">ArabiForm · Offline Browser-Local Diagnostic Sheet</p>
<h1>${escapeHtml(heading)}</h1>
<p class="lead">Generated locally from the supplied preflight audits. Network activity was unmeasured.</p>
</header>
<section class="kpi-strip" aria-label="Audit overview">
<div class="kpi"><span class="kpi-label">Before Severity</span><span class="kpi-value"><span class="pill ${severityClass(before.severity)}">${escapeHtml(before.severity)}</span></span></div>
<div class="kpi"><span class="kpi-label">After Severity</span><span class="kpi-value"><span class="pill ${severityClass(after.severity)}">${escapeHtml(after.severity)}</span></span></div>
<div class="kpi"><span class="kpi-label">BiDi Findings</span><span class="kpi-value">${before.findings.bidi.total} &rarr; ${after.findings.bidi.total}</span></div>
<div class="kpi"><span class="kpi-label">Print Findings</span><span class="kpi-value">${before.findings.print.total} &rarr; ${after.findings.print.total}</span></div>
</section>
<table><thead><tr><th scope="col">Check</th><th scope="col">Before</th><th scope="col">After</th></tr></thead><tbody>
${auditRow('Audit status', before.status, after.status)}
${severityRow}
${auditRow('Safe margin (mm)', before.safeMarginMm, after.safeMarginMm)}
${auditRow('Pages inspected', before.inspectedPages, after.inspectedPages)}
<tr><th scope="row">BiDi findings</th>${auditColumn(before, 'bidi')}${auditColumn(after, 'bidi')}</tr>
<tr><th scope="row">Print findings</th>${auditColumn(before, 'print')}${auditColumn(after, 'print')}</tr>
</tbody></table>
<section aria-labelledby="fingerprints-heading"><h2 id="fingerprints-heading">Source fingerprints (SHA-256)</h2><div class="digest-grid">${auditSources('Before', before)}${auditSources('After', after)}</div></section>
<section class="card" aria-labelledby="comparison-heading"><h2 id="comparison-heading">Effective row comparison</h2>
${comparison.status === 'compared'
  ? `<div class="summary-meta"><p>Before rows ${comparison.beforeRowCount} · After rows ${comparison.afterRowCount}</p>
<p>Changed ${comparison.counts.changed} · Unaffected ${comparison.counts.unaffected} · Skipped ${comparison.counts.skipped}</p></div>
${comparison.changed.length ? `<h3>Changed cells</h3><ul class="location-list">${comparison.changed.map(locationLine).join('')}</ul>` : ''}
${comparison.skipped.length ? `<h3>Skipped locations</h3><ul class="location-list">${comparison.skipped.map(locationLine).join('')}</ul>` : ''}`
  : `<p class="lead">Row comparison unavailable. ${comparison.reason === 'audit-blocked' ? 'A preflight audit was blocked.' : 'Effective row snapshots were unavailable.'}</p>`}
</section>
</main></body></html>\n`;
}
