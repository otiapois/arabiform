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
      'src/web/GuidedStart.tsx', 'src/web/WorkbenchStaticCopy.tsx', 'src/web/workbench-defaults.ts',
      'src/web/mena-routes.ts', 'src/web/components/StarterGallerySlot.tsx',
      'src/web/pages/MenaDocLandingShell.tsx', 'src/web/pages/TafqeetLandingShell.tsx', 'src/web/pages/HrLandingShell.tsx',
      'src/web/pages/SaudiEosbLandingShell.tsx', 'src/web/pages/HijriDateLandingShell.tsx',
      'src/web/pages/NitaqatLandingShell.tsx', 'src/web/pages/ProcurementPayslipLandingShell.tsx',
      'src/core/templates/mena-starter-ids.ts',
      'src/core/ux/guided-copy.json',
      'public/fonts/NotoNaskhArabic-OFL.txt', 'public/fonts/NotoSans-OFL.txt', '.github/workflows/ci.yml',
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
    writeFileSync(join(dist, 'index.html'), index.replace('/src/web/main.tsx', base + 'assets/index-test.js'));
    writeFileSync(join(dist, 'assets/index-test.js'), '// synthetic entry');
    writeFileSync(join(dist, 'assets/tafqeet-test.js'), '// synthetic Tafqeet entry');
    writeFileSync(join(dist, 'assets/tafqeet-engine-test.js'), '// synthetic Tafqeet engine');
    for (const name of ['calculator', 'saudi-eosb-engine', 'hijri-date-engine', 'saudi-nitaqat-engine']) {
      writeFileSync(join(dist, 'assets', name + '-test.js'), '// synthetic ' + name);
    }
    writeFileSync(join(dist, '.vite/manifest.json'), JSON.stringify({
      'index.html': { file: 'assets/index-test.js', isEntry: true },
      'src/web/tafqeet-entry.ts': { file: 'assets/tafqeet-test.js', isEntry: true },
      'src/core/tafqeet/engine.ts': { file: 'assets/tafqeet-engine-test.js', isEntry: true },
      'src/web/calculator-entry.ts': { file: 'assets/calculator-test.js', isEntry: true },
      'src/core/calculators/saudi-eosb.ts': { file: 'assets/saudi-eosb-engine-test.js', isEntry: true },
      'src/core/calculators/hijri-converter.ts': { file: 'assets/hijri-date-engine-test.js', isEntry: true },
      'src/core/calculators/saudi-nitaqat.ts': { file: 'assets/saudi-nitaqat-engine-test.js', isEntry: true },
    }));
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
    writeFileSync(headersPath, headers);

    writeFileSync(join(dist, 'extra.html'), '<title>Extra</title>');
    const extra = verify();
    expect(extra.status).toBe(1);
    expect(extra.stderr).toContain('exactly the fifteen');
  });
}, 30_000);

it('enforces the raw and gzip entry limits independently', () => {
  withBundle(undefined, (dist, verify) => {
    const entry = join(dist, 'assets/index-test.js');
    writeFileSync(entry, ' '.repeat(247_999));
    const belowRawLimit = verify();
    expect(belowRawLimit.status, belowRawLimit.stderr).toBe(0);
    writeFileSync(entry, ' '.repeat(248_000));
    const atRawLimit = verify();
    expect(atRawLimit.status).toBe(1);
    expect(atRawLimit.stderr).toContain('entry JS exceeds its budget: 248000 raw');

    const lowCompressibility = createHash('shake256', { outputLength: 78_000 }).update('release budget fixture').digest();
    const gzipOverhead = gzipSync(lowCompressibility).length - lowCompressibility.length;
    const rawAtGzipLimit = 78_000 - gzipOverhead;
    writeFileSync(entry, lowCompressibility.subarray(0, rawAtGzipLimit - 1));
    const belowGzipLimit = verify();
    expect(belowGzipLimit.status, belowGzipLimit.stderr).toBe(0);
    expect(belowGzipLimit.stdout).toContain(' / 77999 gzip bytes');
    writeFileSync(entry, lowCompressibility.subarray(0, rawAtGzipLimit));
    const atGzipLimit = verify();
    expect(atGzipLimit.status).toBe(1);
    expect(atGzipLimit.stderr).toContain('entry JS exceeds its budget: ' + rawAtGzipLimit + ' raw / 78000 gzip bytes');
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
    const entry = readFileSync(join(dist, 'assets/index-test.js'));
    writeFileSync(join(dist, 'assets/shared.js'), ' '.repeat(100_000));
    writeFileSync(join(dist, 'assets/preloaded.js'), ' '.repeat(50_000));
    writeFileSync(join(dist, 'assets/transitive.js'), ' '.repeat(247_999 - 150_000 - entry.length));
    writeFileSync(join(dist, 'assets/later.js'), ' '.repeat(248_001));
    const below = verify();
    expect(below.status, below.stderr).toBe(0);
    expect(below.stdout).toContain('247999 raw');
    writeFileSync(join(dist, 'assets/transitive.js'), ' '.repeat(248_000 - 150_000 - entry.length));
    expect(verify().stderr).toContain('/ entry JS exceeds its budget: 248000 raw');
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
    checkMutation(html.replace('"applicationCategory":', '"aggregateRating":{},"applicationCategory":'), 'has JSON-LD ratings');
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

it.each(['/arabiform/', '/tools/arabiform/'])('verifies fifteen indexable routes and confined assets under %s', (base) => {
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
