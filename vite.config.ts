import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';
import { normalizeBasePath } from './src/core/ux/base-path.mjs';

const assets = {
  fonts: {
    arabic: 'public/fonts/NotoNaskhArabic-Regular.ttf',
    latin: 'public/fonts/NotoSans-Regular.ttf',
  },
  'fonts-cjk': {
    cjk: 'public/fonts/NotoSansSC-Subset-Regular.ttf',
  },
  sample: {
    template: 'fixtures/golden/template.pdf',
    roster: 'fixtures/golden/roster.csv',
  },
  'sample-clinic': {
    template: 'fixtures/m3/clinic-consent-mixed.pdf',
    roster: 'fixtures/m3/clinic-consent-roster.csv',
  },
  'sample-hr': {
    template: 'fixtures/m4/multi-page-hr-choices.pdf',
    roster: 'fixtures/m4/multi-page-hr-choices.csv',
  },
  'sample-badge': {
    template: 'fixtures/m2/landscape-badge.pdf',
    roster: 'fixtures/m2/badge-roster.csv',
  },
  'batch-diff-demo': {
    previous: 'fixtures/m27/previous-batch.zip',
    next: 'fixtures/m27/next-batch.zip',
  },
};

function bundledAssets(): Plugin {
  const prefix = 'virtual:arabiform/';
  return {
    name: 'arabiform-bundled-assets',
    resolveId(id) {
      if (id.startsWith(prefix)) return '\0' + id;
    },
    async load(id) {
      const group = id.slice(prefix.length + 1);
      if (!id.startsWith('\0' + prefix) || !Object.hasOwn(assets, group)) return;
      const exports = await Promise.all(Object.entries(assets[group as keyof typeof assets]).map(async ([name, relativePath]) => {
        const path = new URL(relativePath, import.meta.url);
        this.addWatchFile(fileURLToPath(path));
        const bytes = await readFile(path);
        return `export const ${name} = ${JSON.stringify(bytes.toString('base64'))};`;
      }));
      return exports.join('\n');
    },
  };
}

function chunkSources(): Plugin {
  const root = fileURLToPath(new URL('./', import.meta.url)).replaceAll('\\', '/');
  return {
    name: 'arabiform-chunk-sources',
    apply: 'build',
    generateBundle(_options, bundle) {
      // Vite's manifest identifies chunks, but omits sources merged into an entry.
      const sources = Object.fromEntries(Object.values(bundle).flatMap((output) => output.type !== 'chunk' ? [] : [[
        output.fileName,
        Object.keys(output.modules).flatMap((moduleId) => {
          const id = moduleId.replace(/^\0/, '').replaceAll('\\', '/');
          if (id.startsWith(root + 'src/')) return [id.slice(root.length)];
          if (id === 'virtual:arabiform/fonts' || id === 'virtual:arabiform/fonts-cjk') return [id];
          // Linked worktrees may resolve runtime packages from the main worktree.
          const runtime = /\/(node_modules\/(?:react|react-dom|scheduler)\/.+)/.exec(id);
          return runtime ? [runtime[1]!] : [];
        }).sort(),
      ]]));
      this.emitFile({ type: 'asset', fileName: '.vite/chunk-sources.json', source: JSON.stringify(sources) });
    },
  };
}

export default defineConfig({
  base: normalizeBasePath(process.env.VITE_BASE),
  plugins: [react(), tailwindcss(), bundledAssets(), chunkSources()],
  worker: {
    format: 'es',
    rollupOptions: {
      output: {
        entryFileNames: ({ name }) => name === 'batch-render-worker' ? 'assets/batch.worker-[hash].js' : 'assets/[name]-[hash].js',
      },
    },
  },
  build: {
    manifest: true,
    modulePreload: {
      polyfill: false,
      resolveDependencies(_filename, dependencies, { hostType }) {
        if (hostType === 'html') return dependencies;
        return dependencies.filter((name) => name.endsWith('.css'));
      },
    },
    rollupOptions: {
      preserveEntrySignatures: 'exports-only',
      input: {
        index: fileURLToPath(new URL('./index.html', import.meta.url)),
        WorkbenchApp: fileURLToPath(new URL('./src/web/WorkbenchApp.tsx', import.meta.url)),
        SimpleHomeApp: fileURLToPath(new URL('./src/web/SimpleHomeApp.tsx', import.meta.url)),
        tafqeet: fileURLToPath(new URL('./src/web/tafqeet-entry.ts', import.meta.url)),
        'tafqeet-engine': fileURLToPath(new URL('./src/core/tafqeet/engine.ts', import.meta.url)),
        calculator: fileURLToPath(new URL('./src/web/calculator-entry.ts', import.meta.url)),
        'saudi-eosb-engine': fileURLToPath(new URL('./src/core/calculators/saudi-eosb.ts', import.meta.url)),
        'hijri-date-engine': fileURLToPath(new URL('./src/core/calculators/hijri-converter.ts', import.meta.url)),
        'saudi-nitaqat-engine': fileURLToPath(new URL('./src/core/calculators/saudi-nitaqat.ts', import.meta.url)),
        commercial: fileURLToPath(new URL('./src/web/commercial.ts', import.meta.url)),
      },
      output: {
        // Keep the local PDF intake engine identifiable when workbench features share its chunk.
        chunkFileNames(chunk) {
          if (chunk.moduleIds.some((id) => id.endsWith('/src/core/pdf/template.ts'))) return 'assets/pdf-[hash].js';
          return 'assets/[name]-[hash].js';
        },
      },
    },
  },
});
