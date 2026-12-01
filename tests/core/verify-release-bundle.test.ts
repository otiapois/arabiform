import { spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, parse } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { expect, it } from 'vitest';

const project = fileURLToPath(new URL('../../', import.meta.url));

function withBundle(site: string | undefined, check: (dist: string, verify: (args?: string[], origin?: string) => SpawnSyncReturns<string>) => void, base = '/') {
  const configuredTemp = tmpdir();
  const cache = process.platform === 'win32' && parse(configuredTemp).root.toUpperCase() !== 'D:\\'
    ? 'D:\\cache\\arabiform\\tmp' : configuredTemp;
  mkdirSync(cache, { recursive: true });
  const parent = realpathSync(cache);
  const temporary = mkdtempSync(join(parent, 'release-bundle-'));
  function run(script: string, args: string[] = [], origin?: string) {
    const env = { ...process.env };
    delete env.SITE_URL;
    env.VITE_BASE = base;
    if (origin !== undefined) env.SITE_URL = origin;
    return spawnSync(process.execPath, [join(temporary, script), ...args], { encoding: 'utf8', cwd: temporary, env });
  }
  try {
    const files = [
      'scripts/prerender.mjs', 'scripts/verify-release-bundle.mjs', 'LICENSE', 'THIRD_PARTY_NOTICES.md',
      'src/web/workbench-labels.json', 'src/core/ux/base-path.mjs',
      'src/web/bidi-preflight-route.ts', 'src/web/pages/BidiPreflightLandingShell.tsx', 'package.json', 'tsconfig.json',
      'src/web/commercial-config.ts', 'src/web/components/CompetitorProofCard.tsx', 'src/web/components/PricingComparisonSlot.tsx',
      'src/web/prerender-content.ts', 'src/web/labels.ts', 'src/web/IdleWorkbenchCopy.tsx', 'src/web/QueuePanel.tsx', 'src/web/ExportPanel.tsx',
      'src/web/p2/SimpleHomeShell.tsx', 'src/web/p2/SimpleDocPreview.tsx', 'src/web/p2/SimpleBatchTab.tsx',
      'src/web/p2/simple-batch-helpers.ts', 'src/web/p2/simple-i18n.ts', 'src/web/p2/simple-templates.ts', 'src/web/p2/stamp-helpers.ts', 'src/web/stamp/remove-white-bg.ts',
      'src/web/FillWorkbenchPane.tsx', 'src/web/FilePicker.tsx', 'src/web/DeferredFillView.tsx',
      'src/web/App.tsx', 'src/web/startup-actions.ts', 'src/web/components/MoreToolsMenuSlot.tsx',
      'src/web/GuidedStart.tsx', 'src/web/WorkbenchStaticCopy.tsx', 'src/web/workbench-defaults.ts',
      'src/web/mena-routes.ts', 'src/web/components/StarterGallerySlot.tsx',
      'src/web/pages/MenaDocLandingShell.tsx', 'src/web/pages/TafqeetLandingShell.tsx', 'src/web/pages/HrLandingShell.tsx',
      'src/web/pages/SaudiEosbLandingShell.tsx', 'src/web/pages/HijriDateLandingShell.tsx',
      'src/web/pages/NitaqatLandingShell.tsx', 'src/web/pages/ProcurementPayslipLandingShell.tsx',
      'src/web/pages/AppreciationCertificateLandingShell.tsx', 'src/web/pages/LandingFaqList.tsx',
      'src/web/pages/SaudiPayrollLandingShell.tsx', 'src/web/pages/CustomPdfLandingShell.tsx',
      'src/core/templates/mena-starter-ids.ts',
      'src/core/saudi-payroll/gosi-wps.ts', 'src/core/validation/iban.ts',
      'src/core/commercial/decimal.ts', 'src/core/statement/data.ts', 'src/core/tafqeet/engine.ts',
      'src/core/calculators/hijri-converter.ts', 'src/core/roster/iso-date.ts', 'src/core/shaping/numerals.ts',
      'src/core/ux/guided-copy.json',
      'public/fonts/NotoNaskhArabic-OFL.txt', 'public/fonts/NotoSans-OFL.txt', 'public/fonts/NotoSansSC-OFL.txt', '.github/workflows/ci.yml',
    ];
    for (const file of files) {
      const destination = join(temporary, file);
      mkdirSync(dirname(destination), { recursive: true });
      copyFileSync(join(project, file), destination);
    }
    symlinkSync(join(project, 'node_modules'), join(temporary, 'node_modules'), 'junction');
    const dist = join(temporary, 'dist');
    mkdirSync(join(dist, 'assets'), { recursive: true });
    mkdirSync(join(dist, '.vite'));
    const index = readFileSync(join(project, 'index.html'), 'utf8');
    writeFileSync(join(dist, 'index.html'), index.replace('/src/web/startup.ts', base + 'assets/index-test.js'));
    writeFileSync(join(dist, 'assets/index-test.js'), '// synthetic entry');
    writeFileSync(join(dist, 'assets/WorkbenchApp-test.js'), '// synthetic workbench');
    writeFileSync(join(dist, 'assets/SimpleHomeApp-test.js'), '// synthetic simple home');
    writeFileSync(join(dist, 'assets/tafqeet-test.js'), '// synthetic Tafqeet entry');
    writeFileSync(join(dist, 'assets/tafqeet-engine-test.js'), '// synthetic Tafqeet engine');
    for (const name of ['calculator', 'saudi-eosb-engine', 'hijri-date-engine', 'saudi-nitaqat-engine']) {
      writeFileSync(join(dist, 'assets', name + '-test.js'), '// synthetic ' + name);
    }
    const manifest = {
      'index.html': { file: 'assets/index-test.js', isEntry: true },
      'src/web/WorkbenchApp.tsx': { file: 'assets/WorkbenchApp-test.js', isEntry: true },
      'src/web/SimpleHomeApp.tsx': { file: 'assets/SimpleHomeApp-test.js', isEntry: true },
      'src/web/tafqeet-entry.ts': { file: 'assets/tafqeet-test.js', isEntry: true },
      'src/core/tafqeet/engine.ts': { file: 'assets/tafqeet-engine-test.js', isEntry: true },
      'src/web/calculator-entry.ts': { file: 'assets/calculator-test.js', isEntry: true },
      'src/core/calculators/saudi-eosb.ts': { file: 'assets/saudi-eosb-engine-test.js', isEntry: true },
      'src/core/calculators/hijri-converter.ts': { file: 'assets/hijri-date-engine-test.js', isEntry: true },
      'src/core/calculators/saudi-nitaqat.ts': { file: 'assets/saudi-nitaqat-engine-test.js', isEntry: true },
    };
    writeFileSync(join(dist, '.vite/manifest.json'), JSON.stringify(manifest));
    writeFileSync(join(dist, '.vite/chunk-sources.json'), JSON.stringify(
      Object.fromEntries(Object.values(manifest).map(({ file }) => [file, []])),
    ));
    const prerender = run('scripts/prerender.mjs', [], site);
    expect(prerender.status, prerender.stderr).toBe(0);
    check(dist, (args, origin) => run('scripts/verify-release-bundle.mjs', args, origin));
  } finally {
    const resolved = realpathSync(temporary);
    if (resolved !== temporary || dirname(resolved) !== parent) throw new Error('Unexpected test directory');
    rmSync(resolved, { recursive: true, force: true });
  }
}

it('accepts the default local build and rejects an extra HTML page', () => {
  withBundle(undefined, (dist, verify) => {
    const local = verify();
    expect(local.status, local.stderr).toBe(0);
    expect(local.stdout).toContain('https://arabiform.example');

    const headersPath = join(dist, '_headers');
    const headers = readFileSync(headersPath, 'utf8');
    writeFileSync(headersPath, headers.replace("connect-src 'none'", "connect-src 'self'"));
    const relaxed = verify();
    expect(relaxed.status).toBe(1);
    expect(relaxed.stderr).toContain("requires connect-src 'none'");
    writeFileSync(headersPath, headers.replace("default-src 'self'", "default-src *"));
    const permissiveDefault = verify();
    expect(permissiveDefault.status).toBe(1);
    expect(permissiveDefault.stderr).toContain("requires default-src 'self'");
    writeFileSync(headersPath, headers.replace("script-src 'self' 'wasm-unsafe-eval'", "script-src 'self' 'wasm-unsafe-eval'; script-src-elem 'unsafe-inline'"));
    expect(verify().stderr).toContain('must contain only the approved CSP directives');
    writeFileSync(headersPath, headers);

    writeFileSync(join(dist, 'extra.html'), '<title>Extra</title>');
    const extra = verify();
    expect(extra.status).toBe(1);
    expect(extra.stderr).toContain('exactly 18');
  });
}, 30_000);

it('enforces the raw and gzip entry limits independently', () => {
  withBundle(undefined, (dist, verify) => {
    const entry = join(dist, 'assets/index-test.js');
    writeFileSync(entry, ' '.repeat(6_500));
    const atRawLimit = verify();
    expect(atRawLimit.status, atRawLimit.stderr).toBe(0);
    writeFileSync(entry, ' '.repeat(6_501));
    const aboveRawLimit = verify();
    expect(aboveRawLimit.status).toBe(1);
    expect(aboveRawLimit.stderr).toContain('entry JS exceeds its budget: 6501 raw');

    const lowCompressibility = createHash('shake256', { outputLength: 2_600 }).update('release budget fixture').digest();
    const gzipOverhead = gzipSync(lowCompressibility).length - lowCompressibility.length;
    const rawAtGzipLimit = 2_600 - gzipOverhead;
    writeFileSync(entry, lowCompressibility.subarray(0, rawAtGzipLimit));
    const atGzipLimit = verify();
    expect(atGzipLimit.status, atGzipLimit.stderr).toBe(0);
    expect(atGzipLimit.stdout).toContain(' / 2600 gzip bytes');
    writeFileSync(entry, lowCompressibility.subarray(0, rawAtGzipLimit + 1));
    const aboveGzipLimit = verify();
    expect(aboveGzipLimit.status).toBe(1);
    expect(aboveGzipLimit.stderr).toContain('entry JS exceeds its budget: ' + (rawAtGzipLimit + 1) + ' raw / 2601 gzip bytes');
  });
}, 30_000);

it('charges each transitive static and preloaded chunk once and defers dynamic chunks', () => {
  withBundle(undefined, (dist, verify) => {
    const home = join(dist, 'index.html');
    writeFileSync(home, readFileSync(home, 'utf8').replace('</head>',
      '<link rel="modulepreload" href="/assets/shared.js"><link rel="preload" as="script" href="/assets/preloaded.js"></head>'));
    const manifest = {
      ...JSON.parse(readFileSync(join(dist, '.vite/manifest.json'), 'utf8')),
      'index.html': { file: 'assets/index-test.js', isEntry: true, imports: ['shared'], dynamicImports: ['later'] },
      shared: { file: 'assets/shared.js', imports: ['transitive'] },
      preloaded: { file: 'assets/preloaded.js', imports: ['transitive'] },
      transitive: { file: 'assets/transitive.js' },
      later: { file: 'assets/later.js', isDynamicEntry: true },
    };
    writeFileSync(join(dist, '.vite/manifest.json'), JSON.stringify(manifest));
    const auditPath = join(dist, '.vite/chunk-sources.json');
    const sources = JSON.parse(readFileSync(auditPath, 'utf8'));
    writeFileSync(auditPath, JSON.stringify({
      ...sources,
      'assets/shared.js': [], 'assets/preloaded.js': [], 'assets/transitive.js': [], 'assets/later.js': [],
    }));
    const entry = readFileSync(join(dist, 'assets/index-test.js'));
    writeFileSync(join(dist, 'assets/shared.js'), ' '.repeat(2_000));
    writeFileSync(join(dist, 'assets/preloaded.js'), ' '.repeat(2_000));
    writeFileSync(join(dist, 'assets/transitive.js'), ' '.repeat(2_500 - entry.length));
    writeFileSync(join(dist, 'assets/later.js'), ' '.repeat(6_502));
    const below = verify();
    expect(below.status, below.stderr).toBe(0);
    expect(below.stdout).toContain('6500 raw');
    writeFileSync(join(dist, 'assets/transitive.js'), ' '.repeat(2_501 - entry.length));
    expect(verify().stderr).toContain('/ entry JS exceeds its budget: 6501 raw');
  });
}, 30_000);

it('rejects deferred entry modules by chunk file and coalesced source', () => {
  withBundle(undefined, (dist, verify) => {
    const auditPath = join(dist, '.vite/chunk-sources.json');
    const sources = JSON.parse(readFileSync(auditPath, 'utf8'));
    const entry = 'assets/index-test.js';
    for (const source of ['src/web/WorkbenchApp.tsx', 'src/web/commercial.ts', 'src/core/commercial/index.ts',
      'src/web/p2/template-query.ts', 'src/web/p2/simple-templates.ts', 'node_modules/react-dom/cjs/react-dom-client.production.js',
      'virtual:arabiform/fonts', 'virtual:arabiform/fonts-cjk']) {
      writeFileSync(auditPath, JSON.stringify({ ...sources, [entry]: [source] }));
      expect(verify().stderr).toContain('a deferred workbench module: ' + entry + ' (' + source + ')');
    }

    const lazyFile = 'assets/statement-pack.worker-abcdefgh.js';
    writeFileSync(auditPath, JSON.stringify({ ...sources, [lazyFile]: [] }));
    const manifestPath = join(dist, '.vite/manifest.json');
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    manifest['index.html'].imports = ['guided'];
    manifest.guided = { file: lazyFile };
    writeFileSync(manifestPath, JSON.stringify(manifest));
    writeFileSync(join(dist, lazyFile), '// forbidden startup module');
    expect(verify().stderr).toContain('a deferred workbench module: ' + lazyFile);
  });
}, 30_000);

it('requires the local workbench runtime and defers its static CSS and feature engines', () => {
  const base = '/tools/arabiform/';
  withBundle(undefined, (dist, verify) => {
    const page = join(dist, 'index.html');
    const html = readFileSync(page, 'utf8');
    const manifestPath = join(dist, '.vite/manifest.json');
    const sourcesPath = join(dist, '.vite/chunk-sources.json');
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const sources = JSON.parse(readFileSync(sourcesPath, 'utf8'));
    const runtime = manifest['src/web/WorkbenchApp.tsx'];

    writeFileSync(page, html.replace(base + runtime.file, 'https://other.invalid/' + runtime.file));
    expect(verify().stderr).toContain('requires the local WorkbenchApp manifest entry');
    writeFileSync(page, html);

    const shared = 'assets/runtime-shared.js';
    runtime.imports = ['shared-runtime'];
    manifest['shared-runtime'] = { file: shared, css: ['assets/runtime.css'] };
    writeFileSync(join(dist, shared), '// synthetic shared runtime');
    writeFileSync(manifestPath, JSON.stringify(manifest));
    expect(verify().stderr).toContain('Workbench runtime must have no static CSS dependencies: ' + shared);

    delete manifest['shared-runtime'].css;
    writeFileSync(manifestPath, JSON.stringify(manifest));
    writeFileSync(sourcesPath, JSON.stringify({ ...sources, [shared]: ['virtual:arabiform/fonts-cjk'] }));
    expect(verify().stderr).toContain('Workbench runtime eagerly loads a deferred workbench module: ' + shared);
  }, base);
}, 30_000);

it('enforces the Nitaqat standalone entry budget separately', () => {
  withBundle(undefined, (dist, verify) => {
    const calculator = join(dist, 'assets/calculator-test.js');
    writeFileSync(calculator, ' '.repeat(12_000));
    const boundary = verify();
    expect(boundary.status, boundary.stderr).toBe(0);
    writeFileSync(calculator, ' '.repeat(12_001));
    expect(verify().stderr).toContain('standalone entry JS exceeds 12000 raw bytes: 12001');
    writeFileSync(calculator, '');
    const shell = join(dist, 'ar/saudi-nitaqat-calculator/index.html');
    const markup = readFileSync(shell, 'utf8');
    const pad = 12_000 - Buffer.byteLength(markup) - '<!---->'.length;
    writeFileSync(shell, markup + '<!--' + 'x'.repeat(pad) + '-->');
    const shellAtBoundary = verify();
    expect(shellAtBoundary.status, shellAtBoundary.stderr).toBe(0);
    writeFileSync(shell, markup + '<!--' + 'x'.repeat(pad + 1) + '-->');
    expect(verify().stderr).toContain('standalone HTML exceeds 12000 raw bytes: 12001');
  });
}, 30_000);

it('rejects broken reciprocal metadata, unconfined landing assets, and missing guidance links', () => {
  const origin = 'https://release-check.invalid';
  withBundle(origin, (dist, verify) => {
    const page = join(dist, 'ar/arabic-pdf-bidi-preflight/index.html');
    const html = readFileSync(page, 'utf8');
    const checkMutation = (contents: string, message: string) => {
      writeFileSync(page, contents);
      expect(verify(['--strict-origin', origin]).stderr).toContain(message);
    };
    checkMutation(html.replace('hreflang="x-default"', 'hreflang="en"'), 'unexpected hreflang');
    checkMutation(html.replace('lang="ar" dir="rtl"', 'lang="ar" dir="ltr"'), 'requires lang="ar" and dir="rtl"');
    checkMutation(html.replace('<meta itemprop="applicationCategory"', '<meta itemprop="aggregateRating" content="5"><meta itemprop="applicationCategory"'), 'has Microdata ratings');
    checkMutation(html.replace('</head>', '<link rel="modulepreload" href="/assets/index-test.js"></head>'), 'script preloads without an entry');
    checkMutation(html.replace('</head>', '<link rel="stylesheet" href="https://other.invalid/style.css"></head>'), 'has a non-local entry asset');
    writeFileSync(join(dist, 'assets/local.css'), '');
    writeFileSync(page, html.replace('</head>', '<link rel="stylesheet" href="/assets/local.css"></head>'));
    const localStyle = verify(['--strict-origin', origin]);
    expect(localStyle.status, localStyle.stderr).toBe(0);
    checkMutation(html.replace('/ar/pdf-mail-merge#bidi-preflight-demo', '/#bidi-preflight-demo'), 'one link to its workbench demo');
    writeFileSync(page, html);
    const guide = join(dist, 'ar/pdf-mail-merge/index.html');
    writeFileSync(guide, readFileSync(guide, 'utf8').replace(/<li><a href="\/ar\/arabic-pdf-bidi-preflight"[^\n]*\n/, ''));
    expect(verify(['--strict-origin', origin]).stderr).toContain('within two links');
  });
}, 30_000);

it.each(['/arabiform/', '/tools/arabiform/'])('verifies eighteen indexable routes and confined assets under %s', (base) => {
  const origin = 'https://release-check.invalid';
  withBundle(origin, (dist, verify) => {
    const valid = verify(['--strict-origin', origin]);
    expect(valid.status, valid.stderr).toBe(0);
    const page = join(dist, 'ar/pdf-mail-merge/index.html');
    const html = readFileSync(page, 'utf8');
    writeFileSync(page, html.replace(`${base}assets/index-test.js`, '/assets/index-test.js'));
    expect(verify(['--strict-origin', origin]).stderr).toContain('non-local entry asset');
    writeFileSync(page, html.replace("connect-src 'none'", "connect-src 'self'"));
    expect(verify(['--strict-origin', origin]).stderr).toContain('must enforce the Pages HTML CSP');
    writeFileSync(page, html);
    const fallback = join(dist, '404.html');
    writeFileSync(fallback, readFileSync(fallback, 'utf8').replace('content="noindex"', 'content="index"'));
    expect(verify(['--strict-origin', origin]).stderr).toContain('stay out of the index');
  }, base);
}, 30_000);

it('requires the Arabic custom PDF guide to be static, reachable, and linked to the mounted workbench', () => {
  const base = '/tools/arabiform/';
  const origin = 'https://release-check.invalid';
  const route = 'ar/arabic-custom-pdf-form-builder/';
  withBundle(origin, (dist, verify) => {
    const page = join(dist, route, 'index.html');
    const html = readFileSync(page, 'utf8');
    const checkMutation = (contents: string, message: string) => {
      writeFileSync(page, contents);
      expect(verify(['--strict-origin', origin]).stderr).toContain(message);
    };
    checkMutation(html.replace(`${base}?lang=ar`, '/?lang=ar'), 'has an unexpected internal link');
    checkMutation(html.replace('?lang=ar', ''), 'needs one local link to the Arabic workbench');
    checkMutation(html.replace('hreflang="ar"', 'hreflang="en"'), 'has unexpected hreflang alternates');
    checkMutation(html.replace('</head>', '<script type="application/ld+json">{}</script></head>'), 'zero script elements');
    checkMutation(html.replace('<h1 ', '<h1 style="margin:0" '), 'must use only the local stylesheet');
    writeFileSync(page, html);
    const mailMerge = join(dist, 'ar/pdf-mail-merge/index.html');
    writeFileSync(mailMerge, readFileSync(mailMerge, 'utf8').replace(`href="${base}${route}"`, `href="${base}"`));
    expect(verify(['--strict-origin', origin]).stderr).toContain(`/${route} must be reachable`);
  }, base);
}, 30_000);

it('requires the Arabic certificate landing to carry both local deep links and no script elements', () => {
  const base = '/tools/arabiform/';
  const origin = 'https://release-check.invalid';
  withBundle(origin, (dist, verify) => {
    const page = join(dist, 'ar/arabic-appreciation-certificate-pdf/index.html');
    const html = readFileSync(page, 'utf8');
    const checkMutation = (contents: string, message: string) => {
      writeFileSync(page, contents);
      expect(verify(['--strict-origin', origin]).stderr).toContain(message);
    };
    checkMutation(html.replace('&amp;tab=batch', ''), 'needs one local link each to its single and batch templates');
    checkMutation(html.replace(`${base}?lang=ar`, '/?lang=ar'), 'has an unexpected internal link');
    checkMutation(html.replace('hreflang="ar"', 'hreflang="en"'), 'has unexpected hreflang alternates');
    checkMutation(html.replace('</head>', '<script type="application/ld+json">{}</script></head>'), 'zero script elements');
  }, base);
}, 30_000);

it('requires the Saudi payroll guide to carry its exact mounted link, official reference and zero inline assets', () => {
  const base = '/tools/arabiform/';
  const origin = 'https://release-check.invalid';
  withBundle(origin, (dist, verify) => {
    const page = join(dist, 'ar/saudi-payroll-gosi-payslip-pdf/index.html');
    const html = readFileSync(page, 'utf8');
    const checkMutation = (contents: string, message: string) => {
      writeFileSync(page, contents);
      expect(verify(['--strict-origin', origin]).stderr).toContain(message);
    };
    checkMutation(html.replace(`${base}?lang=ar`, '/?lang=ar'), 'has an unexpected internal link');
    checkMutation(html.replace('?lang=ar&amp;template=ar-payslip', ''), 'needs one local link to its payslip template');
    checkMutation(html.replace('https://beta.gosi.gov.sa/en/news/0026062025', base), 'needs one link to the official GOSI announcement');
    checkMutation(html.replace('hreflang="ar"', 'hreflang="en"'), 'has unexpected hreflang alternates');
    checkMutation(html.replace('</head>', '<script type="application/ld+json">{}</script></head>'), 'zero script elements');
    checkMutation(html.replace('<h1 ', '<h1 style="margin:0" '), 'must use only the local stylesheet');
    checkMutation(html.replace('</head>', '<link rel="preload" as="image" href="/example.png"></head>'), 'zero preloads');
  }, base);
}, 30_000);

it('accepts mounted built CSS and rejects inline styles, external stylesheets and cold A11 engines', () => {
  const base = '/tools/arabiform/';
  const origin = 'https://release-check.invalid';
  withBundle(origin, (dist, verify) => {
    const check = () => verify(['--strict-origin', origin]);
    writeFileSync(join(dist, 'assets/local.css'), '');
    for (const route of ['saudi-nitaqat-calculator', 'arabic-purchase-order-payslip-pdf']) {
      const page = join(dist, 'ar', route, 'index.html');
      const html = readFileSync(page, 'utf8');
      const mutate = (head: string) => writeFileSync(page, html.replace('</head>', head + '</head>'));
      mutate(`<link rel="stylesheet" href="${base}assets/local.css">`);
      const accepted = check();
      expect(accepted.status, accepted.stderr).toBe(0);
      mutate('<style>p{color:red}</style>');
      expect(check().stderr).toContain('must use only the local stylesheet');
      mutate('<link rel="alternate stylesheet" href="https://other.invalid/local.css">');
      expect(check().stderr).toContain('has a non-local entry asset');
      mutate('<link rel="stylesheet" href="/assets/local.css">');
      expect(check().stderr).toContain('has a non-local entry asset');
      if (route === 'saudi-nitaqat-calculator') {
        mutate(`<link rel="modulepreload" href="${base}assets/saudi-nitaqat-engine-test.js">`);
        expect(check().stderr).toContain('only the standalone Saudi Nitaqat tool entry at startup');
      }
      writeFileSync(page, html);
    }
  }, base);
}, 30_000);

it('requires the MENA starter links and isolates the Tafqeet loader from guide and engine scripts', () => {
  withBundle(undefined, (dist, verify) => {
    const page = join(dist, 'ar/tafqeet-numbers-to-arabic-words/index.html');
    const original = readFileSync(page, 'utf8');
    writeFileSync(page, original.replace('data-tafqeet-engine="/assets/tafqeet-engine-test.js"', 'data-tafqeet-engine="/assets/index-test.js"'));
    expect(verify().stderr).toContain('must point to its local Tafqeet engine');
    writeFileSync(page, original.replace('</head>', '<link rel="modulepreload" href="/assets/tafqeet-engine-test.js"></head>'));
    expect(verify().stderr).toContain('only the standalone Tafqeet tool entry at startup');
    writeFileSync(page, original.replace('#mena-starter=receipt-voucher', '#mena-starter=quotation'));
    expect(verify().stderr).toContain('needs one link to its starter: receipt-voucher');
    writeFileSync(page, original);

    const invoice = join(dist, 'ar/arabic-tax-invoice-quote-pdf/index.html');
    const guide = readFileSync(invoice, 'utf8');
    writeFileSync(invoice, guide.replace('</body>', '<script type="module" src="/assets/index-test.js"></script></body>'));
    expect(verify().stderr).toContain('must be entry-free');
    writeFileSync(invoice, guide.replace('لا يدعم إصدار الفواتير الإلكترونية', 'يدعم إصدار الفواتير الإلكترونية'));
    expect(verify().stderr).toContain('must state the limits of the invoice template');
  });
}, 30_000);

it('rejects eager calculator engines and a calculator handoff containing result data', () => {
  withBundle(undefined, (dist, verify) => {
    const eosb = join(dist, 'ar/saudi-end-of-service-calculator-pdf/index.html');
    const estimator = readFileSync(eosb, 'utf8');
    writeFileSync(eosb, estimator.replace('#mena-starter=eosb-settlement-estimate', '?amount=100.00#mena-starter=eosb-settlement-estimate'));
    expect(verify().stderr).toContain('needs a local calculator handoff without data in the URL');
    writeFileSync(eosb, estimator);

    const hijri = join(dist, 'ar/hijri-gregorian-date-converter-pdf/index.html');
    const converter = readFileSync(hijri, 'utf8');
    writeFileSync(hijri, converter.replace('</head>', '<link rel="modulepreload" href="/assets/hijri-date-engine-test.js"></head>'));
    expect(verify().stderr).toContain('only the standalone Hijri date tool entry at startup');
  });
}, 30_000);

it('accepts either strict origin input and rejects mismatches or placeholder metadata', () => {
  const origin = 'https://release-check.invalid';
  withBundle(origin, (dist, verify) => {
    const strict = verify(['--strict-origin'], origin);
    expect(strict.status, strict.stderr).toBe(0);

    const positional = verify(['--strict-origin', origin]);
    expect(positional.status, positional.stderr).toBe(0);
    expect(positional.stdout).toContain(origin + ' (strict origin)');

    const matching = verify(['--strict-origin', origin], origin + '/');
    expect(matching.status, matching.stderr).toBe(0);

    const invalidInputs = [
      { args: ['--strict-origin'], message: 'requires SITE_URL or an explicit origin' },
      { args: ['--strict-origin', origin + '/guide/..'], message: 'must be an HTTP(S) origin' },
      { args: ['--strict-origin', origin + '\n'], message: 'must be an HTTP(S) origin' },
      { args: ['--strict-origin', 'https://arabiform.example'], message: 'requires a non-placeholder origin' },
      { args: ['--strict-origin', origin], env: 'https://other-release.invalid', message: 'does not match SITE_URL' },
      { args: ['--strict-origin', 'https://other-release.invalid'], message: 'has an unexpected canonical' },
    ];
    for (const { args, env, message } of invalidInputs) {
      const result = verify(args, env);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(message);
    }

    for (const file of ['ar/pdf-mail-merge/index.html', 'sitemap.xml', 'robots.txt']) {
      const path = join(dist, file);
      const original = readFileSync(path, 'utf8');
      const comment = file === 'robots.txt' ? '# https://arabiform.example' : '<!-- https://arabiform.example -->';
      writeFileSync(path, original + '\n' + comment);
      const leaked = verify(['--strict-origin', origin]);
      expect(leaked.status).toBe(1);
      expect(leaked.stderr).toContain('dist/' + file + ' contains the arabiform.example placeholder');
      writeFileSync(path, original);
    }
  });
}, 30_000);
