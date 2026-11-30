# Option A — Wave A9 (`ArabiForm v3.9.0`): Vault-Goldmine Saudi End-of-Service & Hijri Date Companion Funnels + Settlement & Warehouse Starter PDF Templates (Codex Infra + Gemini UI Split)

> **Repo Root**: `D:\workspace\vibe_coding\sites\arabiform`
> **Worktree Base**: `D:\workspace\vibe_coding\sites\.arabiform-wt\`
> **Baseline**: Verified `v3.8.0` (Web Worker non-blocking batch PDF/ZIP engine, live `EN / العربية / 简体中文` UI switcher, Auto-Tafqeet + 6 MENA starter templates, `< 248 kB / 78 kB` gzip entry JS).
> **Vault-Verified High-Volume MENA Traffic Magnets (`ai-overseas-vault-audit.md`)**:
> 1. **Saudi End-of-Service Benefit Estimator (`حاسبة نهاية الخدمة` SA V=18,100/KD15)** — Massive Saudi HR intent that directly feeds into ArabiForm's **Final Settlement Voucher PDF (`مخالصة نهاية خدمة`)** with automatic Arabic Tafqeet (`تفقيط`) amount-in-words!
> 2. **Offline Hijri ↔ Gregorian Date Converter (`محول التاريخ` / `تحويل التاريخ من هجري الى ميلادي` SA V=27,100/KD20)** — Massive Saudi daily administrative intent that also unlocks an automatic **`{{HijriDate}}`** computed token inside ArabiForm's batch CSV→PDF mail merge!
> 3. **2 New Bilingual MENA Starter AcroForm Templates**:
>    - **`eosb-settlement` (`مخالصة نهاية خدمة / Final Settlement Voucher`)** — auto-populated directly from the End-of-Service Estimator + Auto-Tafqeet!
>    - **`delivery-note` (`سند تسليم / اذن صرف مخازن / Warehouse Delivery Note`)** — zero-setup logistics/warehouse starter PDF template!

## Hard Ownership Split (NON-NEGOTIABLE)
- **Stage A9-Infra (Codex CLI ONLY — ZERO CSS/Visual Design, `css_diff=0`)**:
  - Keep ALL existing tracked `.css` files byte-for-byte unchanged (`css_diff=0`); add ZERO new `.css` files.
  - Keep `fixtures/.gitattributes` wildcard rules intact (`16687c743d52cd6832cb834023e0b8160b38bf1e`).
  - Use isolated parallel worktrees under `D:\workspace\vibe_coding\sites\.arabiform-wt\` (`wt-a9-core`, `wt-a9-web`, `wt-a9-docs`, plus independent DOER != CHECKER `qa-adversarial-infra`).
  - **Deliverables**:
    1. **Pure Zero-DOM Saudi End-of-Service Estimator (`src/core/calculators/saudi-eosb.ts`)**:
       - Exact integer-halala (`SAR`) calculation implementing standard Saudi Labor Law Articles 84 & 85 tiers:
         - Contract expiry / employer termination (Art. 84): `0.5 × monthlyWage` per year for first 5 years + `1.0 × monthlyWage` per year thereafter (pro-rated to exact calendar days).
         - Employee resignation (Art. 85): `0` if `< 2` years; `1/3` of Art. 84 if `2 <= years < 5`; `2/3` if `5 <= years < 10`; `100%` if `>= 10` years.
       - Automatically pairs the result with `formatArabicTafqeet(...)` (`SAR` words) + explicit honest disclaimer (*"Estimation aid based on Saudi Labor Law Articles 84–85; confirm official payout via HRSD / Qiwa"*).
       - 1-click data handoff helper converting the calculation into a ready-to-fill `eosb-settlement` single-row payload for ArabiForm's batch/single PDF generator + CLI `--mode saudi-eosb`!
    2. **Pure Zero-DOM Deterministic Hijri ↔ Gregorian Converter (`src/core/calculators/hijri-converter.ts`)**:
       - Exact zero-DOM, zero-network tabular/Kuwaiti-algorithm Hijri ↔ Gregorian converter (`1900–2100`) returning ISO Gregorian, formatted Arabic Hijri (`١٥ رمضان ١٤٤٨ هـ`), numeric Hijri (`1448-09-15`), weekday in EN/AR, and explicit ±1 day moon-sighting note; PLUS automatic `{{HijriDate}}` computed mail-merge token (`YYYY-MM-DD` CSV column → Arabic Hijri string) + CLI `--mode hijri-date`!
    3. **2 Additional Built-In Bilingual MENA Starter Templates (`src/core/templates/mena-starters.ts`)**:
       - `eosb-settlement` (`مخالصة نهاية خدمة`) and `delivery-note` (`سند تسليم / اذن صرف مخازن`) with bundled Noto Arabic/Latin fonts, matching synthetic bilingual CSV rosters, and PyMuPDF 4× `0` clipped ink pixels verified!
    4. **2 High-Volume Arabic RTL SEO Routes (`scripts/prerender.mjs`, `scripts/verify-release-bundle.mjs`, `sitemap.xml`, `canonical`, `SoftwareApplication` JSON-LD zero fake ratings, `0 B` idle PDF/HarfBuzz JS, heaviest entry JS `< 248,000 B` raw / `< 78,000 B` gzip across all 3 mounts)**:
       - `/ar/saudi-end-of-service-calculator-pdf` (`dir="rtl" lang="ar"`)
       - `/ar/hijri-gregorian-date-converter-pdf` (`dir="rtl" lang="ar"`)
       - Expose minimal unstyled lazy semantic shells (`SaudiEosbLandingShell.tsx`, `HijriDateLandingShell.tsx`) wired cleanly to core hooks!
    5. **Fuzz Expansion to `84,000+` Fixed-Seed Cases (`0` discarded)** covering Saudi Art. 84/85 boundary thresholds (`729/730/731` days, `5y`, `10y`, integer halala monotonicity), Hijri↔Gregorian bijective round-trip (`1900–2100`), and PyMuPDF 4× `0` clipping across ALL starter templates!
    6. Bump `package.json` to `3.9.0`, sync `README.md` (EN + `## العربية`) & `README.zh-CN.md`, verify `CORE_SCAN=0`, `typecheck`, `generate:fixtures -- --check`, `verify:pixels`, `vitest`, 3-mount `verify:release` (`< 248 kB / 78 kB` gzip, restoring default `'/'`), serial Edge E2E (all prior tests retained + A9 smokes), remove `.arabiform-wt`, leave `main` clean (`css_diff=0`).
- **Stage A9-UI (Antigravity Gemini 4 Neon ONLY)**:
  - Crafts crisp RTL editorial UI/CSS for both Saudi HR/Date companion calculators with 1-click handoff into the Settlement Voucher / Delivery Note PDF workbench, visually verified via `read_file` across desktop EN, desktop AR RTL, and 390px mobile screenshots!
- **Stage A9-QA (`af-m31-release`)**:
  - Full independent Layer-3 PM acceptance, bilingual Release `v3.9.0`, GitHub Pages + Linux CI GREEN, SmartBio staging!

Hard constraints: ALL caches/tmp/worktrees on `D:`; ZERO outbound requests (`connect-src 'none'`); ZERO official-government/ZATCA/HRSD affiliation claims; `fixtures/.gitattributes` intact; `css_diff=0` for Codex.
