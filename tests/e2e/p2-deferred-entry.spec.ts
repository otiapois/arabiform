import { readFile } from 'node:fs/promises';
import { normalizeBasePath } from '../../src/core/ux/base-path.mjs';
import { expect, golden, test } from './browser';

const base = normalizeBasePath(process.env.VITE_BASE);
const routes = [
  base + 'arabic-pdf-form-filler' + (base === '/' ? '' : '/'),
  base + 'ar/pdf-mail-merge' + (base === '/' ? '' : '/'),
];

for (const route of routes) {
  test('P2 retains native controls and ordered actions during the first workbench import on ' + route, async ({ page }) => {
    const scripts: string[] = [];
    page.on('request', request => {
      const path = new URL(request.url()).pathname;
      if (/\.m?js$/.test(path)) scripts.push(path);
    });
    let unblock!: () => void;
    const gate = new Promise<void>(resolve => { unblock = resolve; });
    let importing = false;
    await page.route(/\/assets\/WorkbenchApp-[\w-]+\.js$/, async request => {
      importing = true;
      await gate;
      await request.continue();
    });

    try {
      await page.goto(route + '?mode=advanced', { waitUntil: 'networkidle' });
      const idle = scripts.slice();
      expect(idle).toEqual([expect.stringMatching(/\/assets\/index-[\w-]+\.js$/)]);
      await expect(page.getByTestId('mode-fill')).toHaveAttribute('aria-pressed', 'true');
      const selectors = ['#pdf-upload', '#roster-upload', '.pattern-input', '[data-testid="preset-upload"]', '.guided-progress'];
      const stable = await page.evaluateHandle(selectors => ({
        controls: selectors.map(selector => document.querySelector(selector)),
        details: [...document.querySelectorAll('#root details')],
      }), selectors);
      const assertIdentity = (includeProgress: boolean) => expect(stable.evaluate(({ controls, details }, { selectors, includeProgress }) =>
        controls.every((node, index) => (!includeProgress && index === controls.length - 1)
          || (node?.isConnected && node === document.querySelector(selectors[index]!)))
        && details.every(node => node.isConnected && node.closest('#root') !== null),
      { selectors, includeProgress })).resolves.toBe(true);

      const glossary = page.locator('.source-glossary');
      const archive = page.getByTestId('archive-path-studio');
      const print = page.locator('.settings-panel .print-options').first();
      await glossary.locator('summary').press('Enter');
      await expect(glossary).toHaveJSProperty('open', true);
      expect(scripts).toEqual(idle);

      const tools = page.getByTestId('more-tools-toggle');
      await tools.press('Space');
      await expect.poll(() => importing).toBe(true);
      await print.locator('summary').click();
      await archive.locator('summary').press('Enter');
      const pdf = page.getByTestId('pdf-upload');
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), pdf.locator('xpath=..').click()]);
      await chooser.setFiles(golden('template.pdf'));
      const data = await page.evaluateHandle(base64 => {
        const contents = Uint8Array.from(atob(base64), character => character.charCodeAt(0));
        const transfer = new DataTransfer();
        transfer.items.add(new File([contents], 'dropped.pdf', { type: 'application/pdf' }));
        return transfer;
      }, (await readFile(golden('template.pdf'))).toString('base64'));
      await page.locator('[data-fill-pdf] .file-box').dispatchEvent('drop', { dataTransfer: data });
      const roster = page.getByTestId('roster-upload');
      await roster.setInputFiles(golden('roster.csv'));
      const preset = page.getByTestId('preset-upload');
      await preset.setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
      const pattern = page.locator('.pattern-input');
      await pattern.fill('{{ID}}-p2.pdf');
      await expect(pattern).toBeFocused();
      for (const picker of [pdf, roster, preset]) await expect(picker).toHaveJSProperty('value', '');
      for (const drawer of [print, archive]) await expect(drawer).toHaveJSProperty('open', true);
      await expect(tools).toHaveAttribute('aria-expanded', 'true');
      await expect(page.getByTestId('total-count')).toHaveText('0');
      await assertIdentity(true);

      unblock();
      await expect(tools).toHaveAttribute('aria-expanded', 'false');
      await expect(page.locator('.loaded-filename')).toHaveText(['dropped.pdf', 'roster.csv']);
      await expect(page.getByTestId('total-count')).toHaveText(/[1-9]\d*/);
      await expect(page.getByTestId('preset-error')).toBeVisible();
      await expect(pattern).toHaveValue('{{ID}}-p2.pdf');
      await expect(pattern).toBeFocused();
      for (const drawer of [glossary, print, archive]) await expect(drawer).toHaveJSProperty('open', true);
      await assertIdentity(false);
    } finally {
      unblock();
    }
  });
}
