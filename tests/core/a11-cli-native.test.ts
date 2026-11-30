import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { expect, it } from 'vitest';
import { buildCliRecipe } from '../../src/core/cli/recipe-builder';

const testResults = resolve('test-results');
const windows = process.platform === 'win32';
const gitBash = windows ? join(process.env.ProgramFiles ?? 'C:\\Program Files', 'Git', 'bin', 'bash.exe') : '/bin/bash';
const pwsh7 = windows ? join(process.env.ProgramFiles ?? 'C:\\Program Files', 'PowerShell', '7', 'pwsh.exe') : '/usr/bin/pwsh';
const powershell = existsSync(pwsh7) || !windows ? pwsh7
  : join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const call = (exe: string, args: string[]) => spawnSync(exe, args, { encoding: 'utf-8', timeout: 60_000, windowsHide: true });
const cli = (...args: string[]) => call(process.execPath, ['--import', 'tsx', 'scripts/arabiform-cli.ts', ...args]);
const local = (path: string) => relative(process.cwd(), path).replaceAll('\\', '/');

it('runs the real Nitaqat CLI and writes the exact inputs, estimate and bilingual summary', async () => {
  await mkdir(testResults, { recursive: true });
  const dir = await mkdtemp(join(testResults, 'a11-native-nitaqat-'));
  const nitaqat = ['--mode', 'saudi-nitaqat'];
  try {
    const valid = cli(...nitaqat, '--saudi-count', '6', '--non-saudi-count', '14', '--weighted-saudi-count', '2', '--saudi-weight-bps', '5000',
      '--target-bps', '4000', '--out-dir', local(dir));
    expect(valid.status, valid.stderr).toBe(0);
    expect(JSON.parse(valid.stdout)).toMatchObject({ status: 'clean', percentage: '33.33', saudiUnits: '70000', nonSaudiUnits: '140000',
      totalUnits: '210000', planningBand: 'below-target', disclaimer: { en: expect.stringMatching(/Independent.*HRSD or Qiwa/), ar: expect.stringContaining('قوى') } });
    const csv = await readFile(join(dir, 'saudi-nitaqat-summary.csv'), 'utf8');
    expect(csv).toContain('33.33%,40.00%');
    expect(csv).toContain('الوزارة أو عبر منصة قوى');
    const form = (await PDFDocument.load(await readFile(join(dir, 'saudi-nitaqat-summary.pdf')))).getForm();
    expect(form.getTextField('SaudizationPercentage').getText()).toBe('33.33%');
    const zeroDir = join(dir, 'zero');
    const zero = cli(...nitaqat, '--saudi-count', '0', '--non-saudi-count', '0', '--out-dir', local(zeroDir));
    expect(zero.status, zero.stderr).toBe(2);
    expect(JSON.parse(zero.stderr)).toMatchObject({ status: 'blocked', code: 'zero-weighted-workforce' });
    expect(existsSync(zeroDir)).toBe(false);
    const invalid = cli(...nitaqat, '--saudi-count', '7e2', '--non-saudi-count', '1');
    expect(invalid.status, invalid.stderr).toBe(2);
    expect(JSON.parse(invalid.stderr).code).toBe('invalid-count');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 120_000);

const shells = [
  { name: 'POSIX Bash', shell: gitBash, args: ['--noprofile', '--norc', '-c'], mode: 'posix' },
  { name: 'PowerShell', shell: powershell, args: ['-NoProfile', '-NonInteractive', '-Command'], mode: 'powershell' },
] as const;
for (const { name, shell, args, mode } of shells) {
  it.skipIf(!existsSync(shell))(`runs a ${name} command against native argv, a roster path and an actual PDF ZIP`, async () => {
    await mkdir(testResults, { recursive: true });
    const dir = await mkdtemp(join(testResults, 'a11-native-recipe-'));
    try {
      const roster = join(dir, 'دفعة الرواتب 001.csv');
      const out = join(dir, 'نتائج الدفعة 1');
      await writeFile(roster, 'PaySlipNo,EmployeeID,EmployeeName,GregorianDate,Basic,Housing,Transport,GOSI,Deductions,Currency\n'
        + 'PS-00402,00402,Alex Taylor,2024-03-11,870.00,10.20,2.01,12.15,3.01,SAR\n');
      const input = { templateId: 'salary-payslip', rosterPath: local(roster), outDir: local(out), filenamePattern: 'راتب {{PaySlipNo}}-[[@PADDED_ROW_001]].pdf' } as const;
      const runRecipe = (options: Parameters<typeof buildCliRecipe>[0]) => {
        const command = buildCliRecipe(options)[mode];
        // Windows PowerShell's -Command otherwise maps a native command's nonzero exit to 1.
        return call(shell, [...args, mode === 'powershell' ? command + '; exit $LASTEXITCODE' : command]);
      };
      const filled = runRecipe({ ...input, currency: 'SAR' });
      expect(filled.status, filled.error?.message ?? filled.stderr).toBe(0);
      expect(JSON.parse(filled.stdout)).toMatchObject({ status: 'clean', ready: 1, flagged: 0 });
      const members = unzipSync(await readFile(join(out, 'arabiform-editable.zip')));
      expect(Object.keys(members)).toEqual(['راتب PS-00402-0001.pdf']);
      const form = (await PDFDocument.load(Object.values(members)[0]!)).getForm();
      expect(form.getTextField('EmployeeID').getText()).toBe('00402');
      expect(form.getTextField('Amount').getText()).toBe('867.05');
      expect(form.getTextField('{{HijriDate}}').getText()).toBe('١ رمضان ١٤٤٥ هـ');
      expect(form.getTextField('{{Tafqeet}}').getText()).toMatch(/^فقط .+ لا غير$/u);

      const mismatchDir = join(dir, 'mismatch');
      const mismatch = runRecipe({ ...input, outDir: local(mismatchDir), currency: 'USD' });
      expect(mismatch.status, mismatch.stderr).toBe(2);
      expect(mismatch.stderr).toContain('recipe-currency-mismatch');
      expect(existsSync(mismatchDir)).toBe(false);
      const badName = runRecipe({ ...input, outDir: local(mismatchDir), filenamePattern: '{{Unknown}}.pdf' });
      expect(badName.status, badName.stderr).toBe(2);
      expect(badName.stderr).toContain('missing-filename-columns');
      expect(existsSync(mismatchDir)).toBe(false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }, 120_000);
}
