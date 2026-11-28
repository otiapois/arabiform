# Milestone 35 (M35 / v3.5.0) — ArabiForm Multi-Batch Custody Ledger Consolidator & Cross-Batch Duplicate/Tamper Auditor + 75,000-Case Adversarial Fuzz

> **Repo Root**: `D:\workspace\vibe_coding\sites\arabiform`
> **Worktree Base**: `D:\workspace\vibe_coding\sites\.arabiform-wt\`
> **Baseline**: Verified `v3.4.0` (Pre-Press Bleed/Safe-Zone Inspector, Bilingual Statement Pack, Cross-OS Archive Path Studio, Duplex Booklet Imposition, Multi-Roster Joiner, 72,500+ fuzz, PyMuPDF 4× 0-clipping, entry JS `< 274 kB / 85.8 kB gzip`).
> **High-Value Annual Audit & Compliance Archiving Pain (`v3.5.0`)**: Universities, HR offices, and clinics run 4 to 12 separate ArabiForm batches per semester or year (e.g., Cohort A, Makeup Batch B, Re-issue Batch C), leaving scattered `custody-manifest.json` files where auditors cannot easily verify whether the **same serial/certificate ID was issued twice across batches**, whether two batches silently used **different PDF template SHA-256 hashes**, or export one consolidated master register! M35 adds a 100% browser-local **Multi-Batch Custody Ledger Consolidator** that ingests 2–12 ArabiForm custody manifests, flags cross-batch duplicate record hashes/filenames and template-version drift, and produces a master bilingual **Archive Index PDF**, master CSV/XLSX register, and consolidated JSON audit — with `--mode merge-ledgers` CLI parity and **75,000+ deterministic adversarial fuzz cases** (`v3.5.0`)!

## Required 4-Worker Agent Team Topology

Act as **Lead Orchestrator** (`gpt-6.2-sol`) using isolated git worktrees under `D:\workspace\vibe_coding\sites\.arabiform-wt\`:

1. **Worker A (`multi-batch-ledger-75k-core`, worktree `wt-m35-core`)**:
   - **Pure Zero-DOM Multi-Batch Custody Consolidator (`src/core/custody/consolidator.ts`)**:
     - Validates and consolidates `2` to `12` ArabiForm custody manifests (supporting v1 and v2 single-template manifests cleanly!), verifying schema integrity, SHA-256 hex formats, and per-batch record counts.
     - Detects and reports structured cross-batch compliance signals:
       - `DUPLICATE_BATCH_DIGEST`: identical manifest submitted twice
       - `CROSS_BATCH_RECORD_COLLISION`: same output filename/serial key or identical PDF SHA-256 emitted in multiple batches (with exact batch names and row indices!)
       - `TEMPLATE_HASH_DRIFT`: multiple distinct source PDF template SHA-256 hashes across batches (informational by default, fail-closed under `--require-single-template`!)
       - `REDACTED_BATCH_MIXED`: flags when a redacted review batch (`redactedReview: true`) is mixed with unredacted production batches!
     - Emits verifiable outputs:
       1. **Master Bilingual Custody Index PDF** (`master-custody-index.pdf` — HarfBuzz-shaped Arabic + English summary table of all batches, template SHA-256s, record counts, collision/drift flags, unsigned disclaimer!)
       2. **Consolidated Master Register CSV & XLSX** (`master-custody-register.csv` UTF-8 BOM formula-neutralized + `master-custody-register.xlsx` text-safe leading zeros!)
       3. **Consolidated Master Audit JSON** (`master-custody-audit.json` with SHA-256 of every input manifest and output artifact!)
     - Wire `--mode merge-ledgers` cleanly into `scripts/arabiform-cli.ts` (`--manifest <path>` repeated 2–12 times, `--require-single-template`, `--strict-collisions`, `--out-dir`; exit `0` clean / exit `2` on invalid JSON or strict collision/drift failure with master outputs withheld!).
   - **Expand Seeded Fuzz Coverage (`npm run test:fuzz`) to 75,000+ Total Cases (`0` discarded, `0` crashes)**:
     - Add 2,500+ deterministic fuzz cases proving: (a) exact record-count conservation across 2–12 merged manifests, (b) deterministic collision & template-drift detection regardless of input manifest order, and (c) malformed/truncated manifests or >12 inputs always fail closed cleanly! Keep heavy fuzz timeouts `>= 180_000 ms`.
   - **Strict Entry JS Budget**: Keep largest entry JS strictly `< 274 kB raw / 85.8 kB gzip` and idle routes at `0` PDF/QR/font JS!

2. **Worker B (`multi-batch-ledger-ui`, worktree `wt-m35-web`)**:
   - **Lazy-Loaded `Consolidate Batches` Sub-Panel** inside the existing Verify / Custody receipt area (EN & `/ar/` RTL, strictly 5 routes):
     - Drop 2–12 `custody-manifest.json` files OR click **Synthetic 3-Batch Semester Archive Demo** -> live cross-batch summary table showing template hashes, duplicate/redacted warnings + 1-click downloads (**Master Index PDF**, **Master CSV**, **Master XLSX**, **Master Audit JSON**)!
   - Keep `0` outbound requests, `0` console errors, `0` idle PDF/QR/font JS requests, `0` mobile overflow at `390px`, and WCAG AA contrast!

3. **Worker C (`release-docs-v3.5`, worktree `wt-m35-docs`)**:
   - Bump `package.json` & `package-lock.json` cleanly to `3.5.0`, update bilingual `CHANGELOG.md`, `README.md`, `docs/subsystems/pdf-engine.md`, and `docs/subsystems/cli-automation.md` (zero fake claims!).
   - Verify `npm run verify:release` (default + strict-origin), `npm run generate:fixtures -- --check`, strictly 5 routes, `THIRD_PARTY_NOTICES.md`, `.github/workflows/ci.yml`, and `fixtures/.gitattributes` wildcard rules intact!

4. **Worker D (`qa-adversarial`, independent `DOER != CHECKER`)**:
   - After Lead merges A–C into `main`, run full independent verification:
     - `npm run typecheck`, `npm test`, `npm run test:fuzz` (>= 75,000 cases, 0 discarded), `npm run generate:fixtures -- --check`, `npm run verify:pixels` (PyMuPDF 4× verifying `master-custody-index.pdf` renders bilingual Arabic+English rows with `0` clipped pixels!), `npm run build`, `npm run verify:release` (default + strict-origin, entry JS `< 274 kB / 85.8 kB gzip`!)
     - Real CLI subprocess check for `--mode merge-ledgers` (exit `0` clean 3-batch merge + exit `2` strict template-drift/collision failure writing `0` master files)!
     - `npm run test:e2e` (real Microsoft Edge desktop `1440x900` + mobile `390x844`): preserve 100% of M1–M34 scenarios + M35 synthetic 3-batch archive consolidation, collision/drift badge verification, real Master Index PDF/CSV/XLSX downloads, and EN + `/ar/` RTL checks!
     - Save screenshots under `docs/reports/screenshots/m35/` (`desktop-m35-ledger-en.png`, `desktop-m35-ledger-ar.png`, `mobile-m35-ledger.png`).
     - Update `LESSONS.md`, promote any `Seen >= 3` rules into `docs/code-standards.md`, remove `D:\workspace\vibe_coding\sites\.arabiform-wt\`, and commit `docs/reports/M35-verification.md` on clean `main`.

Hard constraints: keep all caches/tmp/worktrees strictly on `D:` (protect `C:` free space); ZERO external runtime requests; ZERO fake claims; keep `fixtures/.gitattributes` wildcard rules intact.
