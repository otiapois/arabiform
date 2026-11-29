# Milestone 34 (M34 / v3.4.0) — ArabiForm Dual Pre-Flight Inspector: Print Bleed/Safe-Zone + 10-Point Arabic-English Mixed-Bidi Guard, 1-Click Safe Cleaner & HarfBuzz Diacritic Integrity (Dead-Simple UX) + 72,500-Case Adversarial Fuzz

> **Repo Root**: `D:\workspace\vibe_coding\sites\arabiform`
> **Worktree Base**: `D:\workspace\vibe_coding\sites\.arabiform-wt\`
> **Baseline**: Verified `v3.3.0` (Grouped Bilingual Statement Pack, Cross-OS Archive Path Studio, Zero-Friction M31 UX & GitHub Pages, Multi-Roster Joiner, Monochrome Proofer, 70,000+ fuzz, PyMuPDF 4× 0-clipping, entry JS `< 268 kB / 83.5 kB gzip`).
> **Real-World Commercial Print & Mixed-Bidi Rejection Pain (`v3.4.0`, incorporating 42-day Arabic field QA evidence)**: Bilingual Arabic-English PDFs (invoices, HR letters, quotes, certificates, receipts) fail in two equally costly ways that look subtle until delivery:
> 1. **Physical Print-Shop Rejections**: widgets sitting inside the **5 mm (`14.17 pt`) inner trim safe zone**, mismatched `MediaBox`/`CropBox`/`TrimBox`/`BleedBox` across pages, non-embedded custom fonts, and rotated-page geometry drift.
> 2. **10 Real-World Arabic-English Mixed-Bidi Traps**: corrupted phones/IBANs, SAR/USD decimal reversals (`299.50 ريال` vs `٢٩٩٫٥٠`), negatives & percentages (`-15%`), dates, Latin SKU/model codes (`XG-120`), URLs/emails, mirrored brackets/quotes, invisible BiDi control-character pollution (`RLM/LRM/RLE/LRO/PDF/FSI/PDI` breaking copy-paste or downstream search), logical-vs-visual word-order flips, and dropped Arabic diacritics (Tashkeel) during font subsetting!
> **Mandatory Product Rule — Dead-Simple, Zero-Friction UX ("必须简单易用")**: Combine both checks into ONE calm, plain-language **"Pre-Export Health Check" (导出前一键红绿灯体检)** drawer — no print jargon or Unicode codepoints forced on the user! Show **Red / Yellow / Green traffic lights**, plain-language explanations (*"Row 3 · Price field has hidden direction character that breaks copy-paste"*), a **1-click "Fix All Safe Issues"** button (cleans hidden BiDi pollution & isolates mixed SKU/price tokens without altering user numbers/SKUs), a **1-click "Load Mixed Arabic-English Stress Sample"** demo button, and crisp visual canvas guides!

## Required 4-Worker Agent Team Topology

Act as **Lead Orchestrator** (`gpt-6.2-sol`) using isolated git worktrees under `D:\workspace\vibe_coding\sites\.arabiform-wt\`:

1. **Worker A (`dual-preflight-72k-core`, worktree `wt-m34-core`)**:
   - **Pure Zero-DOM Physical Pre-Press Inspector (`src/core/prepress/inspector.ts`)**:
     - Parses every page's exact `MediaBox`, `CropBox`, `TrimBox`, `BleedBox`, `/Rotate`, and `/UserUnit` in physical points and millimeters (`1 pt = 25.4 / 72 mm`), auditing every AcroForm widget, seal zone, and QR placement against the configurable inner safe zone (default `5.0 mm`, range `3–15 mm`) across `0°/90°/180°/270°` and flagging `SAFE_ZONE_VIOLATION` with exact mm inset deficit per edge.
     - Audits PDF `/Font` dictionaries (`embedded-subset`, `embedded-full`, `standard-14-unembedded`, `custom-unembedded`) and verifies HarfBuzz shaping/diacritic (Tashkeel U+064B–U+065F) preservation — automatically falling back from subsetted font to full embedded font whenever glyph IDs or diacritic marks diverge!
   - **Pure Zero-DOM 10-Point Arabic-English Mixed-Bidi Pre-Flight & Safe Cleaner (`src/core/prepress/bidi-preflight.ts`)**:
     - Audits roster/form strings across all 10 high-frequency bilingual traps (citing exact `rowIndex`, `fieldName`, `category`, severity `RED`/`YELLOW`/`GREEN`, plain-language EN/AR/ZH summary, and whether auto-fixable):
       1. Hidden/dangling BiDi control chars (`U+200E`, `U+200F`, `U+202A`–`U+202E`, `U+2066`–`U+2069`) polluting copy/search
       2. Phone numbers & IBANs embedded in Arabic sentences without directional isolation
       3. Mixed currency & decimal prices (`299.50 ريال`, `SAR 299.50`, `٢٩٩٫٥٠`)
       4. Signed negatives & percentages (`-12.5%`, `+20%`)
       5. Numeric dates (`2026-11-29`, `29/11/2026`)
       6. Latin SKU / model identifiers (`XG-120`, `SKU-00419`) inside Arabic text
       7. URLs & email addresses adjacent to Arabic punctuation
       8. Unbalanced or bidi-flipped brackets/parentheses `() [] «»`
       9. Mixed Arabic-Indic vs Western digits inconsistency within the same currency/SKU column
       10. Arabic diacritics (Tashkeel) integrity / unsupported glyph fallback check against the active font
     - **Deterministic Safe Cleaner (`cleanSafeBidiIssues`)**: Strips dangling legacy overrides (`RLE/LRO/PDF`), normalizes invisible control clutter, and applies clean Unicode FSI/PDI isolation around verified Latin SKU/URL/phone tokens WITHOUT ever mutating user digits, SKU text, or amounts — preserving clean logical text for copy/search separate from visual HarfBuzz shaping!
     - Emits unified `preflight-audit.json` (with input SHA-256) and `preflight-audit.csv` (formula-neutralized!), and wires `--mode inspect-prepress` (`--template`, `--data`, `--safe-margin-mm`, `--strict-prepress`, `--clean-bidi`, `--out-dir`, exit `0` clean / exit `2` on strict failure!) into `scripts/arabiform-cli.ts`.
   - **Expand Seeded Fuzz Coverage (`npm run test:fuzz`) to 72,500+ Total Cases (`0` discarded, `0` crashes)**:
     - Add 2,500+ deterministic fuzz cases proving: (a) rotation-invariant safe-zone inset math across `0°/90°/180°/270°` and `UserUnit 1..4`, (b) all 10 BiDi detectors catch synthetic traps with exact row/field provenance, (c) `cleanSafeBidiIssues` is strictly idempotent (`clean(clean(x)) === clean(x)`) and NEVER alters user digits, amounts, or SKU characters, and (d) HarfBuzz Tashkeel fallback preserves every combining mark! Keep heavy fuzz timeouts `>= 180_000 ms`.
   - **Strict Entry JS Budget**: Keep largest entry JS strictly `< 268 kB raw / 83.5 kB gzip` (lazy-load the M34 Pre-Flight drawer!) and idle routes at `0` PDF/QR/font JS!

2. **Worker B (`dual-preflight-simple-ux-ui`, worktree `wt-m34-web`)**:
   - **Dead-Simple Lazy-Loaded "Pre-Export Health Check" Drawer & Canvas Overlay** (EN & `/ar/` RTL, strictly 5 routes):
     - Single clean **"Check Before Export"** traffic-light pill in the toolbar showing live `Green / Yellow / Red` status.
     - Clicking opens a calm, scannable checklist with TWO plain tabs (**Print Safety** + **Arabic-English Text Check**):
       - **Print Safety**: crisp dashed canvas guides (`TrimBox`, `BleedBox`, `5 mm Safe Zone`), violating widget mm callout, embedded-font & diacritic badge.
       - **Arabic-English Text Check**: human-readable cards (no Unicode jargon!), exact row & field location, **1-Click "Fix All Safe Issues"** button with live before/after diff count, plus a **1-Click "Load Mixed Arabic-English Stress Sample"** button so users see the inspector catch & clean real traps in 3 seconds!
     - 1-click **Download Pre-Flight Audit JSON / CSV**.
   - Preserve M31 first-screen guided UX and subpath `VITE_BASE` support (`/arabiform/` & `/tools/arabiform/`), `0` outbound requests, `0` console errors, `0` idle PDF/QR/font JS requests, `0` mobile overflow at `390px`, and WCAG AA contrast!

3. **Worker C (`release-docs-v3.4`, worktree `wt-m34-docs`)**:
   - Bump `package.json` & `package-lock.json` cleanly to `3.4.0`, update bilingual `CHANGELOG.md`, `docs/subsystems/pdf-engine.md`, `docs/subsystems/cli-automation.md`, and sync BOTH `README.md` (EN + `## العربية`) and `README.zh-CN.md` preserving the `English · العربية · 简体中文` switcher, live Pages URL (`https://otiapois.github.io/arabiform/`), and honest `v3.4.0` Dual Pre-Flight documentation (zero fake claims!).
   - Verify `npm run verify:release` (default + strict-origin + subpath `/arabiform/`), `npm run generate:fixtures -- --check`, strictly 5 routes, `THIRD_PARTY_NOTICES.md`, `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, and `fixtures/.gitattributes` wildcard rules intact!

4. **Worker D (`qa-adversarial`, independent `DOER != CHECKER`)**:
   - After Lead merges A–C into `main`, run full independent verification:
     - `npm run typecheck`, `npm test`, `npm run test:fuzz` (>= 72,500 cases, 0 discarded), `npm run generate:fixtures -- --check`, `npm run verify:pixels` (PyMuPDF 4× 0-clipping across all prior + M34 fixtures including Tashkeel diacritics & mixed SKU/price lines!), `npm run build`, `npm run verify:release` (default + strict-origin + subpath smoke, restoring default `'/'` build, entry JS `< 268 kB / 83.5 kB gzip`!).
     - Real CLI subprocess check for `--mode inspect-prepress` (exit `0` clean + exit `2` strict violation + `--clean-bidi` idempotence proof!).
     - `npm run test:e2e` (real Microsoft Edge desktop `1440x900` + mobile `390x844`): preserve 100% of M1–M33 scenarios + M34 Pre-Export Health Check drawer, 1-click mixed-Bidi stress sample, 1-click "Fix All Safe Issues", live Trim/Bleed/Safe-Zone canvas guides, real JSON/CSV audit downloads, and EN + `/ar/` RTL checks!
     - Save screenshots under `docs/reports/screenshots/m34/` (`desktop-m34-prepress-en.png`, `desktop-m34-prepress-ar.png`, `mobile-m34-prepress.png`).
     - Update `LESSONS.md`, promote any `Seen >= 3` rules into `docs/code-standards.md`, remove `D:\workspace\vibe_coding\sites\.arabiform-wt\`, and commit `docs/reports/M34-verification.md` on clean `main`.

Hard constraints: keep all caches/tmp/worktrees strictly on `D:` (protect `C:` free space); ZERO external runtime requests; ZERO fake claims; keep `fixtures/.gitattributes` wildcard rules intact.
