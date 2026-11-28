# Milestone 33 (M33 / v3.3.0) — ArabiForm Grouped Parent-Child Repeating Line-Item Table & Bilingual Statement/Invoice PDF Pack Engine + 70,000-Case Adversarial Fuzz

> **Repo Root**: `D:\workspace\vibe_coding\sites\arabiform`
> **Worktree Base**: `D:\workspace\vibe_coding\sites\.arabiform-wt\`
> **Baseline**: Verified `v3.2.0` (Cross-OS Archive Path Studio, Duplex Booklet Imposition, Multi-Roster Relational Joiner, Monochrome Proofer, Approval Seals, 67,500+ fuzz, PyMuPDF 4× 0-clipping, entry JS `< 274 kB / 85.8 kB gzip`).
> **High-Value MENA SME, Tuition & Clinic Billing Pain (`v3.3.0`)**: Real Arabic/English invoices, tuition fee statements, and clinic itemized receipts aren't flat 1-row forms — a single recipient or invoice number has **1 to 40 repeating line items** (`Description`, `Qty`, `Unit Price`, `VAT %`, `Line Total`) that must group cleanly onto an itemized bilingual table, roll up exact integer-cent subtotals/VAT/grand totals without floating-point penny drift, and paginate gracefully onto continuation pages with repeated column headers and `Page X of Y` footers! M33 adds a 100% browser-local **Grouped Parent-Child Bilingual Statement & Line-Item PDF Pack Engine**, `--mode statement-pack` CLI, and **70,000+ deterministic adversarial fuzz cases** (`v3.3.0`)!

## Required 4-Worker Agent Team Topology

Act as **Lead Orchestrator** (`gpt-6.2-sol`) using isolated git worktrees under `D:\workspace\vibe_coding\sites\.arabiform-wt\`:

1. **Worker A (`bilingual-statement-pack-70k-core`, worktree `wt-m33-core`)**:
   - **Pure Zero-DOM Grouped Parent-Child Statement Engine (`src/core/statement/engine.ts`)**:
     - Groups flat CSV/XLSX line-item rows by exact `Document ID` (e.g., `InvoiceNo` / `StudentID`), verifying parent-level metadata consistency (`RecipientName`, `Currency`, `IssueDate`) across every line of the same document — **fails closed (`HOLD`)** if two lines with the same `Document ID` disagree on recipient, currency, or date, or contain negative/non-numeric qty or price!
     - **Exact Integer-Cent Arithmetic (BigInt)**: Computes `lineNet`, `lineVat`, `lineGross`, `documentSubtotal`, `documentVatTotal`, and `documentGrandTotal` per ISO currency (`SAR`, `AED`, `USD`, `EUR`, `GBP`, etc.) with ZERO floating-point drift, keeping leading zeros in document IDs and item codes untouched.
     - **HarfBuzz-Shaped Bilingual A4 PDF Renderer**: Emits clean bilingual EN/AR itemized statement PDFs (`Noto Naskh Arabic` + `Noto Sans`) with RTL/LTR aligned description columns, automatic multi-page continuation headers when line items exceed 1 page, per-document SHA-256 custody manifest, merged printable PDF, flattened per-document ZIP, and optional DeviceGray monochrome support!
     - Wire `--mode statement-pack` cleanly into `scripts/arabiform-cli.ts` (`--roster`, `--group-key`, `--currency-col`, `--monochrome-print`, `--out-dir`, exit `0` clean / exit `2` fail-closed with `0` PDFs written on inconsistent parent metadata or invalid amounts!).
   - **Expand Seeded Fuzz Coverage (`npm run test:fuzz`) to 70,000+ Total Cases (`0` discarded, `0` crashes)**:
     - Add 2,500+ deterministic fuzz cases proving: (a) exact integer-cent conservation (`sum(lineNet) == subtotal`, `subtotal + vatTotal == grandTotal`), (b) 1-to-40 line pagination conserves 100% of line items with zero dropped rows and zero clipped text, and (c) conflicting parent metadata or mixed currencies under one `Document ID` ALWAYS fail closed! Keep heavy fuzz timeouts `>= 180_000 ms`.
   - **Strict Entry JS Budget**: Keep largest entry JS strictly `< 274 kB raw / 85.8 kB gzip` and idle routes at `0` PDF/QR/font JS!

2. **Worker B (`bilingual-statement-ui`, worktree `wt-m33-web`)**:
   - **Lazy-Loaded `Itemized Statement Pack` Sub-View** inside the existing workbench (EN & `/ar/` RTL, strictly 5 routes):
     - Upload grouped line-item CSV/XLSX OR click **Synthetic Bilingual Invoice & Tuition Statement Demo** -> live per-document count, multi-page preview canvas showing Arabic/English line items & exact totals + 1-click downloads (**Statement ZIP**, **Merged Printable PDF**, **Custody Manifest JSON**)!
   - Keep `0` outbound requests, `0` console errors, `0` idle PDF/QR/font JS requests, `0` mobile overflow at `390px`, and WCAG AA contrast!

3. **Worker C (`release-docs-v3.3`, worktree `wt-m33-docs`)**:
   - Bump `package.json` & `package-lock.json` cleanly to `3.3.0`, update bilingual `CHANGELOG.md`, `README.md`, `docs/subsystems/pdf-engine.md`, and `docs/subsystems/cli-automation.md` (zero fake claims!).
   - Verify `npm run verify:release` (default + strict-origin), `npm run generate:fixtures -- --check`, strictly 5 routes, `THIRD_PARTY_NOTICES.md`, `.github/workflows/ci.yml`, and `fixtures/.gitattributes` wildcard rules intact!

4. **Worker D (`qa-adversarial`, independent `DOER != CHECKER`)**:
   - After Lead merges A–C into `main`, run full independent verification:
     - `npm run typecheck`, `npm test`, `npm run test:fuzz` (>= 70,000 cases, 0 discarded), `npm run generate:fixtures -- --check`, `npm run verify:pixels` (PyMuPDF 4× verifying multi-page bilingual statements have `0` clipped ink pixels, clean column alignment, and exact continuation page numbering!), `npm run build`, `npm run verify:release` (default + strict-origin, entry JS `< 274 kB / 85.8 kB gzip`!)
     - Real CLI subprocess check for `--mode statement-pack` (exit `0` clean multi-page pack + exit `2` conflicting parent currency writing `0` files)!
     - `npm run test:e2e` (real Microsoft Edge desktop `1440x900` + mobile `390x844`): preserve 100% of M1–M32 scenarios + M33 synthetic bilingual statement pack, multi-page preview navigation, real ZIP/PDF downloads, and EN + `/ar/` RTL checks!
     - Save screenshots under `docs/reports/screenshots/m33/` (`desktop-m33-statement-en.png`, `desktop-m33-statement-ar.png`, `mobile-m33-statement.png`).
     - Update `LESSONS.md`, promote any `Seen >= 3` rules into `docs/code-standards.md`, remove `D:\workspace\vibe_coding\sites\.arabiform-wt\`, and commit `docs/reports/M33-verification.md` on clean `main`.

Hard constraints: keep all caches/tmp/worktrees strictly on `D:` (protect `C:` free space); ZERO external runtime requests; ZERO fake claims; keep `fixtures/.gitattributes` wildcard rules intact.
