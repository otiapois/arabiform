# Commercial Configuration and Static SEO

Stage A2 introduced the typed commercial configuration, bilingual preflight pages, deferred processing engines, and offline diagnostic summary in v3.6.0. A5 added Arabic Tafqeet and starter-template pages in v3.7.0. A7 added the Arabic attendance and leave guide in v3.8.0. A9 adds the standalone Arabic Saudi end-of-service estimator and Hijri–Gregorian converter in v3.9.0. [A2 task](../tasks/A2-arabiform-seo-slimdown-monetization.md) · [A5 task](../tasks/A5-arabiform-tafqeet-and-mena-starter-templates.md) · [A7 task](../tasks/A7-arabiform-worker-batch-and-trilingual-ui.md) · [A9 task](../tasks/A9-arabiform-saudi-eosb-hijri-and-starters.md) · [Workbench and preview contract](web-preview-seo.md)

## Static routes and metadata

The build emits eighteen indexable HTML routes with distinct titles and descriptions and self-canonical URLs. The nine informational landings carry FAQ and software metadata as Microdata with zero script tags and zero inline styles. The workbench and calculator routes keep their localized JSON-LD. Arabic pages set `lang="ar" dir="rtl"`. The sitemap lists the eighteen canonical URLs and `robots.txt` points to that sitemap. Simplified Chinese is available through the workbench language control. Further indexable routes require separate approval, and programmatic SEO requires live indexing and click evidence.

| Route | Language | Reciprocal alternate group |
| --- | --- | --- |
| `/` | English | — |
| `/arabic-pdf-form-filler` | English | Batch PDF filling, `x-default` |
| `/ar/pdf-mail-merge` | Arabic | Batch PDF filling |
| `/arabic-pdf-bidi-preflight` | English | BiDi and print preflight, `x-default` |
| `/ar/arabic-pdf-bidi-preflight` | Arabic | BiDi and print preflight |
| `/preserve-leading-zeros-pdf` | English | — |
| `/privacy-and-proof` | English | — |
| `/ar/tafqeet-numbers-to-arabic-words` | Arabic | — |
| `/ar/arabic-receipt-voucher-pdf` | Arabic | — |
| `/ar/arabic-tax-invoice-quote-pdf` | Arabic | — |
| `/ar/arabic-hr-attendance-leave-pdf` | Arabic | — |
| `/ar/saudi-end-of-service-calculator-pdf` | Arabic | — |
| `/ar/hijri-gregorian-date-converter-pdf` | Arabic | — |
| `/ar/saudi-nitaqat-calculator` | Arabic | — |
| `/ar/arabic-purchase-order-payslip-pdf` | Arabic | — |
| `/ar/arabic-appreciation-certificate-pdf/` | Arabic | Self `ar` |
| `/ar/saudi-payroll-gosi-payslip-pdf/` | Arabic | Self `ar` |
| `/ar/arabic-custom-pdf-form-builder/` | Arabic | Self `ar` |

Each page in a pair emits the same three `rel="alternate"` links with `hreflang="en"`, `hreflang="ar"` and `hreflang="x-default"`. Each language link uses the matching page's canonical URL. `x-default` uses the English page of that pair.

Set `SITE_URL` to the HTTPS origin and `VITE_BASE` to the mount. `npm run build` emits local assets and pre-rendered metadata. `npm run verify:release -- --strict-origin` verifies the configured origin and paths, including the canonical, alternates and sitemap. Exercise `/`, `/arabiform/` and `/tools/arabiform/` as separate builds. For example, with `SITE_URL=https://otiapois.github.io` and `VITE_BASE=/arabiform/`, the Arabic preflight canonical is `https://otiapois.github.io/arabiform/ar/arabic-pdf-bidi-preflight/`.

The workbench cold entry budget is **6,500 raw bytes** and **2,600 gzip bytes** at each mount. Standalone calculators retain their 12,000-byte raw limit. The verifier counts the startup scripts and their static imports once per route. A workbench action starts deferred interactive code with the server-rendered controls still mounted. Idle routes defer PDF, CJK embedding font, HarfBuzz, QR and worker JavaScript. Local display fonts continue to load from bundled CSS. A Chinese commercial PDF requests its embedding font through a local JavaScript module under the existing CSP. [Commercial PDF engine](commercial-pdf.md)

The Arabic custom PDF guide explains how to add fields to a flat or scanned source and fill them from CSV or XLSX. For scans, the user places and names editable fields over the original image. The workflow uses no OCR and keeps the selected files on the device. From the home footer, open the Arabic workbench guide at `/ar/pdf-mail-merge` and follow its custom PDF link. The new guide opens the mounted home with `?lang=ar`. Its canonical and self `ar` alternate use the trailing slash at all three mounts.

Each preflight landing page links to the existing localized workbench with `#bidi-preflight-demo`. The workbench opens its pre-export check and loads the mixed Arabic-English synthetic stress sample. The English link targets the mount root and the Arabic link targets its `ar/pdf-mail-merge` route. The Tafqeet, voucher, invoice, and HR guides use the same mount for their Arabic workbench links. Each carries its own Arabic `SoftwareApplication` data with claims limited to the local feature. [Demo links](web-preview-seo.md#mena-starter-gallery-and-arabic-landing-pages) · [Hosted demo and build paths](../../README.md#static-build)

The two A9 Arabic pages render crawlable text and defer calculator logic to local modules. Their descriptions and structured data identify the calculation as local and give its limits. The estimator describes the Article 85 five-year boundary and where to confirm a payout. The converter describes the possible one-day difference from observed dates. [Calculator shells and navigation](web-preview-seo.md#arabic-calculator-companions)

The Arabic Nitaqat and procurement and payroll pages use descriptions of at most 155 characters, and their visible questions and answers supply their `FAQPage` data. Keep the Nitaqat estimator scoped to user-entered planning ratios and direct users to the ministry or Qiwa for an official establishment assessment. The guide's specimens must agree with the linked synthetic workbench samples, including their identifiers, monetary precision, supplied GOSI and tabular Hijri date. [Estimator and sample links](web-preview-seo.md#nitaqat-summary-and-starter-cli-recipes)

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
