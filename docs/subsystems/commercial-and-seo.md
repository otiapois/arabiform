# Commercial Configuration and Static SEO

ArabiForm v3.6.0 Stage A2-Infra delivers the typed commercial configuration, static landing routes, deferred processing engines and offline diagnostic summary. Stage A2-UI owns visual design and CSS. [A2 task](../tasks/A2-arabiform-seo-slimdown-monetization.md) · [Workbench and preview contract](web-preview-seo.md)

## Static routes and metadata

Stage A2 builds exactly seven indexable HTML routes. Each page has a distinct title and description, a self-canonical, and localized `FAQPage` and `SoftwareApplication` JSON-LD. Arabic pages set `lang="ar" dir="rtl"` on the document. The sitemap lists the seven canonical URLs and `robots.txt` points to that sitemap.

| Route | Language | Reciprocal alternate group |
| --- | --- | --- |
| `/` | English | — |
| `/arabic-pdf-form-filler` | English | Batch PDF filling, `x-default` |
| `/ar/pdf-mail-merge` | Arabic | Batch PDF filling |
| `/arabic-pdf-bidi-preflight` | English | BiDi and print preflight, `x-default` |
| `/ar/arabic-pdf-bidi-preflight` | Arabic | BiDi and print preflight |
| `/preserve-leading-zeros-pdf` | English | — |
| `/privacy-and-proof` | English | — |

Each page in a pair emits the same three `rel="alternate"` links with `hreflang="en"`, `hreflang="ar"` and `hreflang="x-default"`. Each language link uses the matching page's canonical URL. `x-default` uses the English page of that pair.

Set `SITE_URL` to the HTTPS origin and `VITE_BASE` to the mount. `npm run build` emits local assets and pre-rendered metadata. `npm run verify:release -- --strict-origin` verifies the configured origin and paths, including the canonical, alternates and sitemap. Exercise `/`, `/arabiform/` and `/tools/arabiform/` as separate builds. For example, with `SITE_URL=https://otiapois.github.io` and `VITE_BASE=/arabiform/`, the Arabic preflight canonical is `https://otiapois.github.io/arabiform/ar/arabic-pdf-bidi-preflight/`.

For every mount, entry JavaScript for each route must be strictly below **248,000 raw bytes** and **78,000 gzip bytes**. The verifier counts the startup scripts and their static imports once per route using the Vite manifest. The two preflight landing shells have zero entry bytes. On idle routes, the browser loads zero PDF, HarfBuzz or QR JavaScript. The workbench loads the needed engine, workers and synthetic data from local assets when the user acts. `connect-src 'none'` keeps the production workbench independent of runtime API requests.

Each preflight landing page links to the existing localized workbench with `#bidi-preflight-demo`. The workbench opens its pre-export check and loads the mixed Arabic-English synthetic stress sample. The English link targets `/` and the Arabic link targets `/ar/pdf-mail-merge`, both relative to the build mount. The hosted demo and future v3.6.0 landing destinations are listed in the [user manual](../../README.md).

`BidiPreflightLandingShell` supplies the semantic landing content. `MoreToolsMenuSlot` supplies the existing tool list, active tool, labels and selection callback. `PricingComparisonSlot` passes the typed configuration to its renderer.

## Commercial configuration

The typed data lives in `src/web/commercial-config.ts`. The One-Time Batch Pack leads the offer list, followed by Free for the browser-local workbench, optional Pro, and the Custom Bilingual Arabic PDF Template Service.

| Field | Type | Default |
| --- | --- | --- |
| `proCheckoutUrl` | `string \| null` | `null` |
| `customTemplateContactUrl` | `string \| null` | `null` |
| `contactEmail` | `string \| null` | `null` |

The Batch Pack and Pro both ship with `terms: null`. Approved Batch Pack terms can specify the price, included PDF exports and checkout destination. `getProMonthlyEquivalent` derives the amount from Pro's actual `billingPrice` and `billingIntervalMonths`. Display the equivalent alongside the actual amount and billing interval. An unset destination leaves the corresponding action unavailable. Files and PDF processing stay local when the workbench is used.

## Diagnostic summary exports

The headless `src/core/prepress/diagnostic-summary.ts` module takes the before and after `PrepressAudit` values through `createPrepressDiagnosticSummary`. It produces a version 1 `arabiform-prepress-diagnostic-summary` with each audit's status, severity, safe margin, inspected page count, source fingerprints, and finding counts by category, severity and code. With two completed audits and optional effective row snapshots whose hashes match those audits, it also reports changed, unaffected and skipped counts, with locations and reasons where applicable. The report records `networkObservation: 'not-measured'`.

`serializePrepressDiagnosticSummary` returns JSON. `renderPrepressDiagnosticSummaryHtml` returns self-contained HTML with a restrictive content security policy and zero scripts or external resource references. Both formats omit source cell values. Review the summary before sharing because it can include source fingerprints, field names and row numbers.

The workbench's existing Pre-Flight Audit JSON and CSV controls remain the path for interactive downloads. [Pre-export health check](../../README.md#pre-export-health-check) · [PDF engine contract](pdf-engine.md#dual-preflight-inspector)
