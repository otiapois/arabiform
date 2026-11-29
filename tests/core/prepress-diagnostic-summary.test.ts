import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { cleanSafeBidiIssues } from '../../src/core/prepress/bidi-tokens';
import { createPrepressDiagnosticSummary, renderPrepressDiagnosticSummaryHtml, serializePrepressDiagnosticSummary } from '../../src/core/prepress/diagnostic-summary';
import { inspectPrepress } from '../../src/core/prepress/inspector';
import { readRoster, type RosterRow } from '../../src/core/roster';

const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

describe('shareable prepress diagnostic summary', () => {
  it('projects actual M34 audits and identifies effective-cell changes without writing their values', async () => {
    const [templateBytes, dataBytes] = await Promise.all([
      readFile('fixtures/m34/prepress-stress.pdf'), readFile('fixtures/m34/prepress-stress.csv'),
    ]);
    const before = (await readRoster(dataBytes, 'stress.csv')).sheets[0]!.rows;
    const after = before.map(row => ({ ...row, values: Object.fromEntries(Object.entries(row.values)
      .map(([field, value]) => [field, cleanSafeBidiIssues(value)])) }));
    const [beforeAudit, afterAudit] = await Promise.all([
      inspectPrepress({ templateBytes, dataBytes, rows: before }),
      inspectPrepress({ templateBytes, dataBytes, rows: after }),
    ]);
    const changeCount = before.flatMap(({ values }, rowIndex) =>
      Object.entries(values).filter(([name, value]) => value !== after[rowIndex]!.values[name])).length;
    const summary = await createPrepressDiagnosticSummary(beforeAudit, afterAudit, { before, after });
    expect(summary.before.sources).toMatchObject({ templateSha256: digest(templateBytes), dataSha256: digest(dataBytes) });
    expect(summary.before.sources.effectiveRowsSha256).not.toEqual(summary.after.sources.effectiveRowsSha256);
    expect(summary.before.findings.print).toEqual(summary.after.findings.print);
    expect(summary.before.findings.bidi.total).toBeGreaterThan(summary.after.findings.bidi.total);
    expect(summary.comparison).toMatchObject({ status: 'compared', counts: { changed: changeCount } });
    if (summary.comparison.status !== 'compared') throw new Error('missing row provenance');
    expect(summary.comparison.counts.unaffected).toBeGreaterThan(0);
    expect(summary.comparison.counts.skipped).toBeGreaterThan(0);
    expect(summary.comparison.changed).toContainEqual(expect.objectContaining({ sourceRowNumber: 2 }));
    const outputs = [serializePrepressDiagnosticSummary(summary), renderPrepressDiagnosticSummaryHtml(summary)];
    for (const output of outputs) {
      for (const row of before) {
        for (const value of Object.values(row.values)) {
          if (value.length > 10) expect(output).not.toContain(value);
        }
      }
    }
    expect(summary.processing).toEqual({ reportComputation: 'file-local', networkObservation: 'not-measured' });
    await expect(createPrepressDiagnosticSummary(beforeAudit, afterAudit, { before: after, after })).rejects.toThrow(/do-not-match-audits/);
  });

  it('keeps hostile strings in inert text and reports absent or blocked evidence explicitly', async () => {
    const templateBytes = await readFile('fixtures/m34/prepress-clean.pdf');
    const hostileField = '</script><img src="https://example.invalid/x" onerror="run()">&\u202e';
    const before: RosterRow[] = [{ sourceRowNumber: 9, values: { [hostileField]: '\u202eABC' }, warnings: [] }];
    const after: RosterRow[] = [{ ...before[0]!, values: { [hostileField]: 'ABC' } }];
    const [beforeAudit, afterAudit, blockedAudit] = await Promise.all([
      inspectPrepress({ templateBytes, rows: before }),
      inspectPrepress({ templateBytes, rows: after }),
      inspectPrepress({ templateBytes: new Uint8Array([0xff, 0x3c, 0x00]) }),
    ]);
    const summary = await createPrepressDiagnosticSummary(beforeAudit, afterAudit, { before, after });
    const html = renderPrepressDiagnosticSummaryHtml(summary);
    const json = serializePrepressDiagnosticSummary(summary);
    expect(html).toContain("default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; connect-src 'none'");
    expect(html).toContain('<style>');
    expect(html).toContain('@media print');
    expect(html.match(/<(?:script|iframe|img|link|form)\b|<[^>]+\b(?:on\w+|href|src|style)=/giu)).toBeNull();
    expect(html.match(/(?:@import|url\s*\()/giu)).toBeNull();
    expect(html).toContain('&lt;&#47;script&gt;&lt;img');
    expect(html).not.toContain('https://');
    expect(html).not.toContain('\u202e');
    expect(json).not.toContain('<');
    expect(json).not.toContain('https://');
    expect(json).not.toContain('\u202e');
    expect(JSON.parse(json).comparison.changed[0]).toEqual({ fieldName: hostileField, rowIndex: 0, sourceRowNumber: 9 });
    expect((await createPrepressDiagnosticSummary(beforeAudit, afterAudit)).comparison)
      .toEqual({ status: 'not-compared', reason: 'rows-unavailable' });
    expect((await createPrepressDiagnosticSummary(beforeAudit, blockedAudit, { before, after })).comparison)
      .toEqual({ status: 'not-compared', reason: 'audit-blocked' });
  });
});
