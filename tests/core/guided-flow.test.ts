import { describe, expect, it } from 'vitest';
import { readRoster } from '../../src/core/roster';
import { deriveGuidedStepState, generateQuickStarterCsv, QUICK_START_GOALS } from '../../src/core/ux/guided-flow';

const bothFiles = { hasTemplate: true, hasRoster: true };
const bothOutputs = { canDownloadZip: true, canDownloadPdf: true };

describe('guided fill workflow', () => {
  it('covers six bilingual goals and exposes both extraction and receipt checking', () => {
    expect(QUICK_START_GOALS.map(({ title, mode, alternateMode }) => [title.en, mode, alternateMode])).toEqual([
      ['Fill a form from CSV/Excel', 'fill', undefined],
      ['Create a new bilingual form', 'create', undefined],
      ['Add fields to a flat PDF', 'design', undefined],
      ['Combine multi-form packets', 'packet', undefined],
      ['Reprint only changed PDFs', 'compare-batches', undefined],
      ['Extract data or check a receipt', 'extract', 'verify'],
    ]);
    for (const { title, description } of QUICK_START_GOALS) {
      expect(title.ar).toMatch(/\p{Script=Arabic}/u);
      expect(description.ar).toMatch(/\p{Script=Arabic}/u);
      expect(description.en).toMatch(/\.$/);
    }
  });

  it.each([
    [{ hasTemplate: false, hasRoster: false }, 'idle'],
    [{ hasTemplate: true, hasRoster: false }, 'needs-roster'],
    [{ hasTemplate: false, hasRoster: true }, 'needs-template'],
  ])('keeps incomplete sources at step one: %j', (sources, status) => {
    expect(deriveGuidedStepState({ ...sources, ...bothOutputs, flaggedRows: 2 })).toMatchObject({ step: 1, status });
  });

  it.each([
    [{ lookupHeld: true, checking: true }, 'lookup table'],
    [{ checking: true }, 'checks to finish'],
    [{ processingBlocked: true }, 'resolve the issues'],
    [{ emptySubset: true }, 'Select ready rows'],
  ])('holds step two in the presence of stale download flags: %j', (blocker, hint) => {
    const result = deriveGuidedStepState({ ...bothFiles, ...bothOutputs, ...blocker });
    expect(result).toMatchObject({ step: 2, status: 'blocked' });
    expect(result.nextAction.en).toContain(hint);
    expect(result.nextAction.ar).toMatch(/\p{Script=Arabic}/u);
  });

  it('asks the user to fix red rows even when a clean subset is downloadable', () => {
    const result = deriveGuidedStepState({ ...bothFiles, ...bothOutputs, flaggedRows: 1, redacted: true });
    expect(result).toMatchObject({ step: 2, status: 'ready-with-flags' });
    expect(result.nextAction.en).toContain('selected values hidden');
    expect(result.nextAction.en).toContain('rows marked in red');
  });

  it('requires an enabled PDF output and describes only the available download formats', () => {
    expect(deriveGuidedStepState(bothFiles)).toMatchObject({ step: 2, status: 'blocked' });
    const pdf = deriveGuidedStepState({ ...bothFiles, canDownloadPdf: true, redacted: true });
    expect(pdf).toMatchObject({ step: 3, status: 'ready-clean' });
    expect(pdf.nextAction.en).toBe('Download the printable PDF with the selected values hidden.');
    expect(deriveGuidedStepState({ ...bothFiles, canDownloadZip: true }).nextAction.en).toBe('Download the ZIP of separate files.');
    expect(deriveGuidedStepState({ ...bothFiles, ...bothOutputs }).nextAction.en).toContain('or one printable PDF');
  });

  it('roundtrips the RFC 4180 synthetic starter with exact leading zeros, marks and quoted text', async () => {
    const csv = generateQuickStarterCsv();
    expect(Array.from(csv.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(csv)).toMatch(/Notes\r\n[^\r\n]+\r\n[^\r\n]+\r\n$/);
    const sheet = (await readRoster(csv, 'synthetic-starter.csv')).sheets[0]!;
    expect(sheet.headers).toEqual(['Name', 'ID', 'Title', 'Notes']);
    expect(sheet.rows.map(({ values }) => values)).toEqual([
      { Name: 'مُحَمَّد سَالِم', ID: '00123', Title: 'Participant', Notes: 'Synthetic Sample, workshop "A"' },
      { Name: 'لَيْلَى حَسَن', ID: '00007', Title: 'Participant', Notes: 'Synthetic Sample' },
    ]);
  });
});
