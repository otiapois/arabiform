# Milestone 34 (M34 / v3.4.0) — ArabiForm Print Bleed, Trim-Box & Font-Embedding Pre-Press PDF Inspector + 72,500-Case Adversarial Fuzz

> **Repo Root**: `D:\workspace\vibe_coding\sites\arabiform`
> **Worktree Base**: `D:\workspace\vibe_coding\sites\.arabiform-wt\`
> **Baseline**: Verified `v3.3.0` (Grouped Bilingual Statement Pack, Cross-OS Archive Path Studio, Duplex Booklet Imposition, Multi-Roster Joiner, Monochrome Proofer, 70,000+ fuzz, PyMuPDF 4× 0-clipping, entry JS `< 274 kB / 85.8 kB gzip`).
> **Real-World Commercial Print-Shop Rejection Pain (`v3.4.0`)**: Commercial offset and digital print shops routinely bounce government/event PDFs right at the counter for four structural defects that look invisible on screen: (1) widgets sitting inside the **5 mm (`14.17 pt`) inner trim safe zone** where guillotine blades slice off Arabic diacritics or badge numbers, (2) mismatched `MediaBox` vs `CropBox` / `TrimBox` / `BleedBox` geometry across multi-page templates, (3) non-embedded external fonts referenced by template annotations, and (4) rotated pages whose coordinate boxes confuse downstream imposition! M34 adds a 100% browser-local **Pre-Press Bleed, Safe-Zone & Font-Embedding Inspector** with live canvas box overlays, structured pre-press audit JSON/CSV reports, `--mode inspect-prepress` CLI, and **72,500+ deterministic adversarial fuzz cases** (`v3.4.0`)!

## Required 4-Worker Agent Team Topology

Act as **Lead Orchestrator** (`gpt-6.2-sol`) using isolated git worktrees under `D:\workspace\vibe_coding\sites\.arabiform-wt\`:

1. **Worker A (`prepress-inspector-72k-core`, worktree `wt-m34-core`)**:
   - **Pure Zero-DOM PDF Pre-Press Inspector (`src/core/prepress/inspector.ts`)**:
     - Parses every page's exact `MediaBox`, `CropBox`, `TrimBox`, `BleedBox`, `/Rotate`, and `/UserUnit` in physical points and millimeters (`1 pt = 25.4 / 72 mm`), computing exact effective trim rectangle and configurable inner safe-zone margin (default `5.0 mm` / `14.173 pt`, configurable `3–15 mm`).
     - Audits every AcroForm widget, seal zone, and QR placement against the physical safe-zone rectangle across all 4 rotations (`0°/90°/180°/270°`) and flags `SAFE_ZONE_VIOLATION` with exact millimeter inset deficit per side (`top/right/bottom/left`).
     - Audits PDF `/Font` dictionaries across page resources and `/AcroForm /DR` to classify every font as `embedded-subset`, `embedded-full`, `standard-14-unembedded`, or `custom-unembedded` (flagging `UNEMBEDDED_CUSTOM_FONT` as a blocking pre-press warning when `--strict-prepress` is enabled!).
     - Emits `prepress-audit.json` (with input SHA-256) and `prepress-audit.csv` (formula-neutralized!), and wires `--mode inspect-prepress` (`--template`, `--safe-margin-mm`, `--strict-prepress`, `--out-dir`, exit `0` clean / exit `2` on strict pre-press failure!) into `scripts/arabiform-cli.ts`.
   - **Expand Seeded Fuzz Coverage (`npm run test:fuzz`) to 72,500+ Total Cases (`0` discarded, `0` crashes)**:
     - Add 2,500+ deterministic fuzz cases proving: (a) rotation-invariant safe-zone inset math matches exact physical distances across `0°/90°/180°/270°` and `UserUnit 1..4`, (b) widgets inside safe margin always pass while `0.1 mm` outside always flag the exact edge, and (c) unembedded custom font dictionaries never crash or slip past strict classification! Keep heavy fuzz timeouts `>= 180_000 ms`.
   - **Strict Entry JS Budget**: Keep largest entry JS strictly `< 274 kB raw / 85.8 kB gzip` and idle routes at `0` PDF/QR/font JS!

2. **Worker B (`prepress-inspector-ui`, worktree `wt-m34-web`)**:
   - **Lazy-Loaded `Pre-Press Safe Zone & Box Overlay` Toggle & Drawer** on the live PDF Preview Canvas (EN & `/ar/` RTL, strictly 5 routes):
     - Renders crisp dashed color-coded canvas guides (`TrimBox`, `BleedBox`, `5 mm Safe Zone`), highlights any violating widget with exact `mm` inset callout, displays embedded-font inventory badge, and offers 1-click **Download Pre-Press Audit JSON / CSV**!
   - Keep `0` outbound requests, `0` console errors, `0` idle PDF/QR/font JS requests, `0` mobile overflow at `390px`, and WCAG AA contrast!

3. **Worker C (`release-docs-v3.4`, worktree `wt-m34-docs`)**:
   - Bump `package.json` & `package-lock.json` cleanly to `3.4.0`, update bilingual `CHANGELOG.md`, `README.md`, `docs/subsystems/pdf-engine.md`, and `docs/subsystems/cli-automation.md` (zero fake claims!).
   - Verify `npm run verify:release` (default + strict-origin), `npm run generate:fixtures -- --check`, strictly 5 routes, `THIRD_PARTY_NOTICES.md`, `.github/workflows/ci.yml`, and `fixtures/.gitattributes` wildcard rules intact!

4. **Worker D (`qa-adversarial`, independent `DOER != CHECKER`)**:
   - After Lead merges A–C into `main`, run full independent verification:
     - `npm run typecheck`, `npm test`, `npm run test:fuzz` (>= 72,500 cases, 0 discarded), `npm run generate:fixtures -- --check`, `npm run verify:pixels` (PyMuPDF 4× 0-clipping across all prior + M34 pre-press fixtures), `npm run build`, `npm run verify:release` (default + strict-origin, entry JS `< 274 kB / 85.8 kB gzip`!)
     - Real CLI subprocess check for `--mode inspect-prepress` (exit `0` clean template + exit `2` strict safe-zone violation!)
     - `npm run test:e2e` (real Microsoft Edge desktop `1440x900` + mobile `390x844`): preserve 100% of M1–M33 scenarios + M34 live canvas Trim/Bleed/Safe-Zone guide toggle, font inventory check, real JSON/CSV audit downloads, and EN + `/ar/` RTL checks!
     - Save screenshots under `docs/reports/screenshots/m34/` (`desktop-m34-prepress-en.png`, `desktop-m34-prepress-ar.png`, `mobile-m34-prepress.png`).
     - Update `LESSONS.md`, promote any `Seen >= 3` rules into `docs/code-standards.md`, remove `D:\workspace\vibe_coding\sites\.arabiform-wt\`, and commit `docs/reports/M34-verification.md` on clean `main`.

Hard constraints: keep all caches/tmp/worktrees strictly on `D:` (protect `C:` free space); ZERO external runtime requests; ZERO fake claims; keep `fixtures/.gitattributes` wildcard rules intact.
