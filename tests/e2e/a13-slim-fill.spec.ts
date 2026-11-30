import { writeFile } from 'node:fs/promises';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { expect, golden, test } from './browser';

const base = normalizeBasePath(process.env.VITE_BASE);
const arabicPath = base + 'ar/pdf-mail-merge' + (base === '/' ? '' : '/');
const stableSelectors = [
  '#pdf-upload', '#roster-upload', '.pattern-input', '[data-testid="preset-upload"]',
  '.source-glossary', '[data-testid="archive-path-studio"]', '.settings-panel .print-options',
  '[data-testid="cli-command-helper"]', '[data-testid="cli-command-helper"] > summary',
];

for (const route of [base, arabicPath]) {
  test('A13 keeps real fill controls and early actions during a delayed pane on ' + route, async ({ page }, info) => {
    const assets: string[] = [];
    const downloads: string[] = [];
    page.on('download', download => downloads.push(download.suggestedFilename()));
    page.on('request', request => {
      const path = new URL(request.url()).pathname;
      if (path.endsWith('.js')) assets.push(path);
    });
    let unlock!: () => void;
    const paused = new Promise<void>(resolve => { unlock = resolve; });
    let requestingPane = false;
    await page.route(/\/assets\/ActiveFillPane-[\w-]+\.js$/, async request => {
      requestingPane = true;
      await paused;
      await request.continue();
    });

    try {
      await page.goto(route, { waitUntil: 'networkidle' });
      await expect(page.getByTestId('more-tools-toggle')).toHaveAttribute('aria-expanded', 'true');
      await expect(page.getByTestId('mode-compare-batches')).toBeVisible();
      const idle = assets.slice();
      expect(idle).toEqual([expect.stringMatching(/\/assets\/index-[\w-]+\.js$/)]);

      const stable = await page.evaluateHandle(selectors => selectors.map(selector => document.querySelector(selector)), stableSelectors);
      const assertIdentity = () => expect(stable.evaluate((nodes, selectors) =>
        nodes.map((node, i) => Boolean(node?.isConnected && node === document.querySelector(selectors[i]!))), stableSelectors))
        .resolves.toEqual(stableSelectors.map(() => true));

      const helper = page.getByTestId('cli-command-helper');
      const command = page.getByTestId('cli-command-code');
      await helper.locator('summary').press('Enter');
      await expect(command).toBeVisible();
      await page.waitForLoadState('networkidle');
      expect(assets.slice(idle.length)).toEqual([expect.stringMatching(/\/assets\/LocalCliCommand-[\w-]+\.js$/)]);
      const commandNode = await command.elementHandle();

      const glossary = page.locator('.source-glossary');
      const archive = page.getByTestId('archive-path-studio');
      const print = page.locator('.settings-panel .print-options').first();
      const pattern = page.locator('.pattern-input');
      const preset = page.getByTestId('preset-upload');
      const invalidPreset = { name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{}') };
      await glossary.locator('summary').click();
      await print.locator('summary').click();
      await archive.locator('summary').click();
      await expect.poll(() => requestingPane).toBe(true);

      await Promise.all([page.waitForEvent('download'), page.getByTestId('quick-starter-csv').press('Enter')]);
      const pdf = page.getByTestId('pdf-upload');
      const roster = page.getByTestId('roster-upload');
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), pdf.locator('xpath=..').click()]);
      await chooser.setFiles(golden('template.pdf'));
      await roster.setInputFiles(golden('roster.csv'));
      await expect(pdf).toHaveJSProperty('value', '');
      await expect(roster).toHaveJSProperty('value', '');
      await roster.setInputFiles(golden('roster.csv'));
      await expect(roster).toHaveJSProperty('value', '');
      await preset.setInputFiles(invalidPreset);
      await expect(preset).toHaveJSProperty('value', '');
      await pattern.fill('{{ID}}-a13.pdf');
      await expect(pattern).toBeFocused();
      for (const details of [glossary, archive, print]) await expect(details).toHaveJSProperty('open', true);
      await expect(page.getByTestId('total-count')).toHaveText('0');
      await expect(page.getByTestId('download-zip')).toBeDisabled();
      await assertIdentity();

      unlock();
      await expect(page.getByTestId('total-count')).toHaveText(/[1-9]\d*/);
      await expect(page.locator('.loaded-filename')).toHaveText(['template.pdf', 'roster.csv']);
      await expect(page.getByTestId('preset-error')).toBeVisible();
      await expect(helper).toHaveJSProperty('open', true);
      await expect(command).toHaveValue(/--roster roster\.csv/);
      expect(await commandNode!.evaluate(node => node === document.querySelector('[data-testid="cli-command-code"]'))).toBe(true);
      await expect(pattern).toHaveValue('{{ID}}-a13.pdf');
      await expect(pattern).toBeFocused();
      for (const details of [glossary, archive, print]) await expect(details).toHaveJSProperty('open', true);
      await assertIdentity();

      await roster.setInputFiles(golden('roster.csv'));
      await expect(roster).toHaveJSProperty('value', '');
      await preset.setInputFiles(invalidPreset);
      await expect(preset).toHaveJSProperty('value', '');
      await expect(page.getByTestId('preset-error')).toBeVisible();
      await assertIdentity();
      expect(downloads).toEqual(['arabiform-synthetic-starter.csv']);
      await writeFile(info.outputPath('startup-and-fill-assets.json'), JSON.stringify({ idle, activated: assets.slice(idle.length) }, null, 2));
    } finally {
      unlock();
    }
  });
}
