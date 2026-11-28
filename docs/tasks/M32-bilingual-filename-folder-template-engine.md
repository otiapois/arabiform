# Milestone 32 (M32 / v3.2.0) — ArabiForm Bilingual Filename & Nested Archive Path Studio + Cross-OS Path Linter + 67,500-Case Adversarial Fuzz

> **Repo Root**: `D:\workspace\vibe_coding\sites\arabiform`
> **Worktree Base**: `D:\workspace\vibe_coding\sites\.arabiform-wt\`
> **Baseline**: Verified `v3.1.0` (Duplex Booklet Imposition, Multi-Roster Relational Joiner, Monochrome DeviceGray Proofer, Bilingual Approval Seal Library, 65,000+ fuzz, PyMuPDF 4× 0-clipping, entry JS `< 274 kB / 85.8 kB gzip`).
> **High-Value Enterprise Archive & DMS Ingestion Pain (`v3.2.0`)**: HR, clinic, and university archive teams drop exported ZIP packs straight into SharePoint, Windows file servers, and macOS/Linux DMS folders — where raw Arabic/English names containing slashes, colons, trailing dots, Windows reserved device names (`CON`, `PRN`, `AUX`, `NUL`, `COM1`–`LPT9`), bidirectional control characters, or >180-char paths silently fail ZIP extraction or overwrite sibling records! M32 adds a 100% browser-local **Bilingual Filename & Nested Folder Path Studio** with deterministic cross-OS path sanitization, optional ASCII/Arabic-safe transliteration mode, collision-proof numeric suffixes, live preview of planned archive paths before export, `--folder-pattern` / `--filename-safe-mode` CLI parity, and **67,500+ deterministic adversarial fuzz cases** (`v3.2.0`)!

## Required 4-Worker Agent Team Topology

Act as **Lead Orchestrator** (`gpt-6.2-sol`) using isolated git worktrees under `D:\workspace\vibe_coding\sites\.arabiform-wt\`:

1. **Worker A (`archive-path-studio-67k-core`, worktree `wt-m32-core`)**:
   - **Pure Zero-DOM Cross-OS Archive Path Planner (`src/core/archive/path-planner.ts`)**:
     - Supports multi-segment folder templates (e.g., `{{Department}}/{{Date}}/{{ID}}_{{Name}}`) up to 4 folder levels deep alongside filename patterns, with NFC Unicode normalization, optional `preserve-arabic` vs `ascii-transliterated` filename slug mode, and strict **Cross-OS Safety Rules**:
       - Strips/replaces illegal Windows/macOS/POSIX characters (`<>:"/\|?*` and ASCII `0x00–0x1F`), strips invisible BiDi control overrides (`U+202A–U+202E`, `U+2066–U+2069`, `U+200E–U+200F`), rejects `..` / `.` traversal segments, neutralizes Windows reserved device names (`CON`, `PRN`, `AUX`, `NUL`, `COM1`–`COM9`, `LPT1`–`LPT9`, with or without extensions), strips trailing dots/spaces per segment, and caps full ZIP member paths cleanly to `<= 180` UTF-16 code units while preserving exact leading zeros and `.pdf` extension!
       - Deterministic case-insensitive collision resolution (`_02`, `_03`, ...) so Windows/macOS case-insensitive filesystems NEVER silently overwrite two records!
       - Records `plannedArchivePaths` and `pathSanitizations` cleanly in `custody-manifest.json` and preflight diagnostics, persists folder/path settings in the next backward-compatible preset version (`v1`–prior preserved!), and wires `--folder-pattern` and `--filename-mode <preserve-arabic|ascii-safe>` into `scripts/arabiform-cli.ts` (`preflight`, `fill`, `packet`)!
   - **Expand Seeded Fuzz Coverage (`npm run test:fuzz`) to 67,500+ Total Cases (`0` discarded, `0` crashes)**:
     - Add 2,500+ deterministic fuzz cases proving: (a) ZERO emitted ZIP member paths contain traversal, illegal Windows/POSIX characters, reserved device names, trailing dots/spaces, BiDi overrides, or length > 180, (b) case-insensitive uniqueness holds 100% across adversarial Arabic/Latin duplicate batches, and (c) exact leading zeros in IDs survive path planning untouched! Keep heavy fuzz timeouts `>= 180_000 ms`.
   - **Strict Entry JS Budget**: Keep largest entry JS strictly `< 274 kB raw / 85.8 kB gzip` and idle routes at `0` PDF/QR/font JS!

2. **Worker B (`archive-path-studio-ui`, worktree `wt-m32-web`)**:
   - **Lazy-Loaded Archive Path & Filename Preview Control** inside Output Settings (EN & `/ar/` RTL, strictly 5 routes):
     - Folder pattern builder chips (`{{Department}}`, `{{Date}}`, `{{ID}}`), `Preserve Arabic` vs `ASCII-safe` mode selector, live preview of first 5 sanitized ZIP paths + warning count when sanitization or collision suffixing occurred!
   - Keep `0` outbound requests, `0` console errors, `0` idle PDF/QR/font JS requests, `0` mobile overflow at `390px`, and WCAG AA contrast!

3. **Worker C (`release-docs-v3.2`, worktree `wt-m32-docs`)**:
   - Bump `package.json` & `package-lock.json` cleanly to `3.2.0`, update bilingual `CHANGELOG.md`, `README.md`, `docs/subsystems/pdf-engine.md`, and `docs/subsystems/cli-automation.md` (zero fake claims!).
   - Verify `npm run verify:release` (default + strict-origin), `npm run generate:fixtures -- --check`, strictly 5 routes, `THIRD_PARTY_NOTICES.md`, `.github/workflows/ci.yml`, and `fixtures/.gitattributes` wildcard rules intact!

4. **Worker D (`qa-adversarial`, independent `DOER != CHECKER`)**:
   - After Lead merges A–C into `main`, run full independent verification:
     - `npm run typecheck`, `npm test`, `npm run test:fuzz` (>= 67,500 cases, 0 discarded), `npm run generate:fixtures -- --check`, `npm run verify:pixels` (PyMuPDF 4× 0-clipping across all prior + M32 cases), `npm run build`, `npm run verify:release` (default + strict-origin, entry JS `< 274 kB / 85.8 kB gzip`!)
     - Real CLI subprocess check for `--folder-pattern` + adversarial Windows-reserved/BiDi/case-colliding roster proving clean ZIP extraction safety (`exit 0`) and invalid traversal template rejection (`exit 2`, `0` files)!
     - `npm run test:e2e` (real Microsoft Edge desktop `1440x900` + mobile `390x844`): preserve 100% of M1–M31 scenarios + M32 folder pattern builder, live sanitized path preview, downloaded ZIP member verification, and EN + `/ar/` RTL checks!
     - Save screenshots under `docs/reports/screenshots/m32/` (`desktop-m32-path-studio-en.png`, `desktop-m32-path-studio-ar.png`, `mobile-m32-path-studio.png`).
     - Update `LESSONS.md`, promote any `Seen >= 3` rules into `docs/code-standards.md`, remove `D:\workspace\vibe_coding\sites\.arabiform-wt\`, and commit `docs/reports/M32-verification.md` on clean `main`.

Hard constraints: keep all caches/tmp/worktrees strictly on `D:` (protect `C:` free space); ZERO external runtime requests; ZERO fake claims; keep `fixtures/.gitattributes` wildcard rules intact.
