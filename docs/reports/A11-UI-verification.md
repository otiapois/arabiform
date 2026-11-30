# Stage A11-UI Verification Report · ArabiForm v4.0.0

- **Design Spec**: [A11-UI-Design-Brief.md](A11-UI-Design-Brief.md) (Plan A · Claude Opus 5.5 High)
- **Implementation & Visual Audit**: `gemini-ui-craft` (Gemini 4 Neon XHigh)
- **Base Commit**: `71cce1a94935b70f80309ef207652de5d5ec7ee1`
- **Protected Invariant**: `HEAD:fixtures/.gitattributes` SHA-1 `16687c743d52cd6832cb834023e0b8160b38bf1e` (untouched)

## 1. Delivered Surfaces (`+0 B` Initial Entry JS, `0` New CSS Files)

All new CSS lives in a single scoped `/* ===== A11-UI ===== */` block at the end of `src/web/pages/a5-mena.css`. Initial entry files (`App.tsx`, `main.tsx`, `GuidedStart.tsx`) were not touched; both `StarterGallerySlot.tsx` and `CliRecipeSlot.tsx` were verified via `dist/.vite/manifest.json` (`isEntry: false`) to reside exclusively in lazy chunks.

1. **Saudi Nitaqat Calculator** (`/ar/saudi-nitaqat-calculator` · `NitaqatLandingShell.tsx`, `saudi-nitaqat-entry.ts`):
   - Bilingual editorial shell matching A9 EOSB/Hijri (`site-header bidi-header`, quiet amber `role="note"` disclaimer directly above the form card, 2-column desktop / 1-column mobile Saudi vs Non-Saudi fieldsets with `>= 3:1` `--control-line` borders, tabular-nums inputs).
   - Large percentage readout + `data-band` pill (`meets-target` Safe green `#0b5e45/#e3f5ec/#2f9b74`; `below-target` Warning amber `#7a4e00/#fff4dc/#c58a14`, never red) + CSSOM `--ratio` / `--target` RTL progress gauge (`inset-inline-start: 0`, zero inline `style=""` HTML attributes) + static neutral 5-band Qiwa reference legend (never highlighted by engine output, zero hardcoded thresholds).
2. **Procurement & Payslip Zero-JS Guide** (`/ar/arabic-purchase-order-payslip-pdf` · `ProcurementPayslipLandingShell.tsx`):
   - `0 B` client JS, 2-column CSS `subgrid` comparison (`PO-00123` Purchase Order vs `PS-00123` Salary Payslip), factual 3-row spec cards (`{{Tafqeet}}`, `{{HijriDate}}`, GOSI deduction `خصم التأمينات` — zero unimplemented masking claims), pixel-aligned CTAs (`394 px == 394 px` card heights; `669–713 px == 669–713 px` CTA tops/bottoms).
3. **10-Card MENA Starter Gallery** (`StarterGallerySlot.tsx`):
   - Container-query column cadence (`5` cols `>= 1060px` → `2` cols `>= 560px` → `1` col `< 560px`, eliminating orphan cards), CSS `subgrid` baseline alignment (`0 px` spread across `.mena-card-title` top and `.mena-card-cta` top/bottom in **EN, العربية, and 简体中文**), subtle `3px` thumbnail top-border category cadence (`finance` forest, `hr` `#2f9b74`, `ops` `#c58a14`), `white-space: nowrap` BiDi-isolated codes & currency chips.
4. **Offline CLI Recipe Builder** (`CliRecipeSlot.tsx`):
   - Styled native drawer trigger + mono path inputs, compact key/value metadata block (stacks cleanly on `<= 670px` mobile with natural Arabic font on `bdi[dir="auto"]`), native `<select data-testid="starter-recipe-shell">` (`Bash / zsh` / `PowerShell`, `value` unchanged) paired inline with Build button, dark high-contrast `#14261e` / `#e8efe9` (`~13.8:1`) `wrap="off"` code well scrolling strictly inside the well (`1604 px` inside `315 px` on 390px mobile, `0` page overflow), tactile `data-copied="true"` `✓` feedback preserving exact button text, and unique `role="status"` feedback bar.

## 2. Build, Bundle & Security Gates (`npm run typecheck` + 3-Mount `verify:release`)

- `npm run typecheck`: **PASS** (`0` errors).
- `npm run verify:release` across all 3 mounts (default `'/'` restored cleanly afterward):
  - **Default (`/`, `https://arabiform.example`)**: Largest entry JS **`247,918 B` raw / `77,447 B` gzip**; Saudi Nitaqat entry JS **`8,303 B` raw / `3,333 B` gzip**; `/ar/arabic-purchase-order-payslip-pdf` **`0 B` client JS**.
  - **GitHub Pages (`/arabiform/`, `https://otiapois.github.io`)**: Largest entry JS **`247,956 B` raw / `77,456 B` gzip**; Saudi Nitaqat entry JS **`8,303 B` raw / `3,333 B` gzip**; Procurement/Payslip **`0 B` client JS**.
  - **SmartBio (`/tools/arabiform/`, `https://www.smartbiocreator.top`)**: Largest entry JS **`247,974 B` raw / `77,465 B` gzip** (**`+0 B` raw vs baseline `247,974 B`**, `< 78 kB` gzip); Saudi Nitaqat entry JS **`8,303 B` raw / `3,333 B` gzip** (`<= 12 kB`); Procurement/Payslip **`0 B` client JS**.
- All 15 routes verified: `0` inline `<style>`, `0` external stylesheets, strict `worker-src 'self'; connect-src 'none'` CSP, valid `FAQPage` + `SoftwareApplication` JSON-LD with `0` ratings.

## 3. Automated Test Verification

- **Vitest (`npm test`)**: **52/52 files, 515/515 PASS** (`CORE_SCAN = 0`, including `87,471` fixed-seed fuzz cases and `verify-release-bundle` tests).
- **Real Microsoft Edge E2E (302/302 unique scenarios verified PASS, `0` regressions, `0` outbound, `0` console/page errors, `0` overflow)**:
  - Targeted pre-check (`a11-nitaqat-procurement-recipe`, `a9-calculator-starters`, `seo`): **22/22 PASS** (`0` retries).
  - Full 6-shard serial run (`--workers=1 --retries=0`):
    - Shard 1/6: `50/51` (`a9-calculator-starters.spec.ts:87` pre-existing strict-mode race on `ready()` when queue filename rendered before assertion)
    - Shard 2/6: **52/52 PASS**
    - Shard 3/6: **52/52 PASS**
    - Shard 4/6: `46/47` (transient Edge mobile renderer `Target crashed` on `m10-keyboard.spec.ts` `/arabic-pdf-form-filler`)
    - Shard 5/6: `51/52` (transient Edge mobile renderer `Target crashed` on `m26-validation.spec.ts` AR mobile)
    - Shard 6/6: **48/48 PASS**
  - Isolated fresh-browser verification (`a9-calculator-starters.spec.ts`, `m10-keyboard.spec.ts`, `m26-validation.spec.ts`, `--workers=1 --retries=0`): **28/28 PASS** (`0` retries).

## 4. Real Edge Visual Self-Audit (`S1–S4`)

All 4 screenshots under `test-results/a11-ui-screenshots/` were captured against the production CSP server (`scripts/serve-dist.mjs`) and visually inspected via `read_file`.

| Shot | Route & State | Viewport / Dir | Fit (`scrollWidth/innerWidth`) | Console / Outbound / JS | Key Visual & Focus Metrics |
|---|---|---|---|---|---|
| `S1-nitaqat-mobile-rtl.png` | `/ar/saudi-nitaqat-calculator` (`8/2/50%` vs `10/0/100%`, target `30%` → `47.37%`) | `390×844` RTL | `390 / 390` (`0` overflow) | `0` / `0` / standalone calc only | RTL right-to-left gauge (`trackRight == fillRight == 337.81px`, target pin at `30%`), focus contrast `9.03–9.78:1` |
| `S2-procurement-desktop-rtl.png` | `/ar/arabic-purchase-order-payslip-pdf` | `1440×900` RTL | `1440 / 1440` (`0` overflow) | `0` / `0` / **`0` JS** | Subgrid cards `394px == 394px`, CTA tops/bottoms `669–713px` (`0px` diff), `PO-00123`/`PS-00123` intact, focus `9.03–9.78:1` |
| `S3-gallery10-desktop-ltr.png` | `/` EN gallery expanded (+ AR & ZH alignment checks) | `1440×900` LTR | `1440 / 1440` (`0` overflow) | `0` / `0` / lazy gallery | Exact `5×2` grid (`0` orphans), **`0px` spread** on title top & CTA top/bottom in **EN, AR, and 简体中文**, focus `6.85–9.78:1` |
| `S4-cli-recipe-mobile-rtl.png` | `/ar/pdf-mail-merge#mena-starter=purchase-order` CLI PowerShell built & copied | `390×844` RTL | `390 / 390` (`0` overflow) | `0` / `0` / lazy CLI recipe | Dark well scrolls internally (`1604px` in `315px`), `data-copied="true"` `✓` + status, shell & build on 1 row, focus `9.16–9.78:1` |

### Self-Audit Micro-Polishes Fixed Before Commit
- On initial `S4` inspection (`390×844` RTL), caught `.a11-cli-meta` `max-content 1fr` squeezing Arabic `<dd>` cells (wrapping `{{OrderNo}}.pdf` and monospace-breaking `الجدول`) and physical left/right padding on `select[data-testid="starter-recipe-shell"]`. Fixed in `a5-mena.css` (keep `var(--mono)` only on `bdi[dir="ltr"]`, stack `.a11-cli-meta` cleanly at `<= 670px`, switch select padding to logical `padding-inline: .9rem 1.85rem`), rebuilt all 3 mounts, re-shot `S4`, and verified crisp single-line pills & Arabic ligatures via `read_file`.
