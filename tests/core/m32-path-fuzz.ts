import assert from 'node:assert/strict';
import fc from 'fast-check';
import { zipSync } from 'fflate';
import { planArchivePaths } from '../../src/core/archive/path-planner';
import { readBatchZip } from '../../src/core/diff/zip';

const fragment = fc.constantFrom('مُحَمَّد', 'Équipe', 'E\u0301quipe', '🙂', '漢', 'ꭰ', 'مـ', '\uD800', 'LPT³',
  'CON', 'NUL.txt', 'aux.pdf', 'COM⁰ data', '../', '\\', '/', '：', '＂', '／', '∕', '．．', '…', ' \u200f\u202e ',
  '\u061c', '\u2068', '\r\n', '\u0000', 'x', '.', '  ', '00123');

export const archivePathProperty = fc.asyncProperty(
  fc.array(fragment, { minLength: 1, maxLength: 23 }).map((parts) => parts.join('')),
  fc.constantFrom('preserve-arabic', 'ascii-safe'),
  fc.integer({ min: 0, max: 4 }),
  fc.integer({ min: 1, max: 31 }),
  async (sample, filenameMode, depth, repetitions) => {
    const folderPattern = ['{{Team}}', '{{ID}}-{{Batch}}', '{{Region}}', '{{Copy}}'].slice(0, depth).join('/');
    const id = '00123';
    const common = { ID: id, Team: sample, Batch: sample.slice(0, 6), Region: 'COM¹', Copy: 'إدارة/الطباعة' };
    const rows = [
      { ...common, Name: 'Dup-' + sample.repeat(repetitions) },
      { ...common, Name: 'DUP-' + sample.repeat(repetitions) },
      { ...common, Name: 'Dup-' + sample.repeat(repetitions) },
      { ...common, Team: sample.toLowerCase(), Name: 'Dup-' + sample.repeat(repetitions) },
      { ...common, Team: 'CON.txt', Name: '00123' },
    ];
    const plan = planArchivePaths(rows, '{{ID}}_{{Name}}.pdf', { filenameMode, folderPattern });
    assert.deepEqual(plan, planArchivePaths(rows, '{{ID}}_{{Name}}.pdf', { filenameMode, folderPattern }));
    const aliases = new Set<string>();
    const pdf = Uint8Array.of(32);
    const zipMembers: Record<string, Uint8Array> = Object.create(null);
    for (const { zipPath, filename } of plan.rows) {
      assert(zipPath.length <= 180 && zipPath === zipPath.normalize('NFC'));
      assert(filename.startsWith(id + '_') && filename.endsWith('.pdf'));
      assert.equal(zipPath.split('/').length, depth + 1);
      if (filenameMode === 'ascii-safe') assert(/^[\x20-\x7e]+$/.test(zipPath));
      for (const part of zipPath.split('/')) {
        const canonical = part.normalize('NFKC').toUpperCase().normalize('NFKC');
        assert(Buffer.byteLength(part) <= 255 && part.length > 0);
        assert(!/[\\/:*?"<>|\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(canonical));
        assert(!/^[.\s]|[.\s]$/u.test(canonical));
        assert(!/^(?:CON|PRN|AUX|NUL|COM\d|LPT\d|CONIN\$|CONOUT\$)(?:[ .]|$)/u.test(canonical));
      }
      const alias = zipPath.normalize('NFKC').toUpperCase().normalize('NFKC');
      assert(!aliases.has(alias));
      aliases.add(alias);
      zipMembers[zipPath] = pdf;
    }
    assert.equal(readBatchZip(zipSync(zipMembers), 'previous').length, rows.length);
  },
);
