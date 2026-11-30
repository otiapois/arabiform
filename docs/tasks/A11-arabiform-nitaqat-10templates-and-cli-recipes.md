# Option A — Wave A11 (`ArabiForm v4.0.0`): Vault-Goldmine Saudi Nitaqat Quick Estimator, 2 Procurement/Payroll MENA Starter PDF Templates (10-Template Complete Suite) & Offline Batch CLI Recipe Builder (Codex Infra + Gemini UI Split)

> **Repo Root**: `D:\workspace\vibe_coding\sites\arabiform`
> **Worktree Base**: `D:\workspace\vibe_coding\sites\.arabiform-wt\`
> **Baseline**: Verified `v3.9.0` (Auto-Tafqeet + Saudi EOSB + Hijri↔Gregorian + 8 MENA Starter Templates + Web Worker Batch PDF/ZIP + Live `EN / العربية / 简体中文` UI, `< 248 kB / 78 kB` gzip entry JS).
> **Vault-Verified Commercial & MENA HR Expansion (`ai-overseas-vault-audit.md`)**:
> 1. **Saudi Nitaqat Saudization Ratio Quick Estimator (`حاسبة نطاقات` SA V=3,600/KD17)**: High-intent Saudi HR utility calculating transparent Saudization percentage (counting full-time Saudi, partial/weighted rules clearly labeled as an estimation aid with official Qiwa/HRSD verification disclaimer!) + 1-click export to an ArabiForm **HR Compliance Summary / Payroll Roster PDF**!
> 2. **Completing the 10-Template Bilingual MENA Business Suite**:
>    - **`purchase-order` (`أمر شراء / Bilingual Purchase Order`)** — with Auto-Tafqeet total + supplier/item table + leading-zero PO number (`PO-00123`)!
>    - **`salary-payslip` (`كشف راتب / مفردات مرتب / Bilingual Salary Payslip`)** — basic + housing + transport − GOSI/deductions = net pay with automatic `{{Tafqeet}}` and `{{HijriDate}}`!
> 3. **Offline Batch CLI Recipe Builder**: Generates exact copy-paste `npx`/`node` ArabiForm CLI commands matching the user's currently selected starter template, `{{Tafqeet}}`/`{{HijriDate}}` tokens, and output naming pattern — zero external dependencies, ideal for monthly HR/finance automation!

## Hard Ownership Split (NON-NEGOTIABLE)
- **Stage A11-Infra (Codex ONLY — ZERO CSS/Visual Design, `css_diff=0`)**:
  - Keep ALL existing tracked `.css` files byte-for-byte unchanged (`css_diff=0`); add ZERO new `.css` files.
  - Keep `fixtures/.gitattributes` wildcard rules intact (`16687c743d52cd6832cb834023e0b8160b38bf1e`).
  - Use isolated parallel worktrees under `D:\workspace\vibe_coding\sites\.arabiform-wt\` (`wt-a11-core`, `wt-a11-web`, `wt-a11-docs`, plus independent DOER != CHECKER `qa-adversarial-infra`).
  - **Deliverables**:
    1. **Pure Zero-DOM Saudi Nitaqat Ratio Estimator (`src/core/calculators/saudi-nitaqat.ts`)**:
       - Exact rational/basis-point Saudization percentage calculation (`saudiCount`, `nonSaudiCount`, optional weighted categories clearly documented, transparent band preview with explicit non-official-Qiwa disclaimer!), plus 1-click roster summary export & CLI `--mode saudi-nitaqat`!
    2. **2 Additional Built-In Bilingual MENA AcroForm Starter Templates (`src/core/templates/mena-procurement-payroll.ts`)**:
       - `purchase-order` (`أمر شراء`) and `salary-payslip` (`كشف راتب / مفردات مرتب`) — bringing ArabiForm to **10 built-in zero-setup bilingual MENA AcroForm templates**, all verified `0` clipped ink pixels via PyMuPDF 4×, with matching synthetic bilingual CSV rosters & CLI `--starter-template purchase-order|salary-payslip`!
    3. **Pure Zero-DOM Offline CLI Recipe Builder (`src/core/cli/recipe-builder.ts`)**:
       - Produces shell-safe (POSIX + PowerShell) single-line CLI commands reflecting current template/currency/output naming options (strict allowlist escaping — zero shell-injection risk!).
    4. **2 High-Intent Arabic RTL SEO Routes (`scripts/prerender.mjs`, `scripts/verify-release-bundle.mjs`, `sitemap.xml`, `canonical`, `SoftwareApplication` JSON-LD zero fake ratings, `0 B` idle PDF/HarfBuzz JS, heaviest entry JS `< 248,000 B` raw / `< 78,000 B` gzip across all 3 mounts)**:
       - `/ar/saudi-nitaqat-calculator` (`dir="rtl" lang="ar"`, targeting `حاسبة نطاقات` SA 3.6k/KD17)
       - `/ar/arabic-purchase-order-payslip-pdf` (`dir="rtl" lang="ar"`, targeting `أمر شراء` + `كشف راتب / مفردات مرتب`)
       - Expose minimal unstyled lazy semantic shells (`NitaqatLandingShell.tsx`, `ProcurementPayslipLandingShell.tsx`, `CliRecipeSlot.tsx`) wired cleanly to core hooks!
    5. **Fuzz Expansion to `87,000+` Fixed-Seed Cases (`0` discarded)** covering Nitaqat ratio monotonicity & zero-denominator fail-closed, shell-safe CLI escaping against metacharacter injection, and PyMuPDF 4× `0` clipping across ALL 10 MENA starter templates!
    6. Bump `package.json` to `4.0.0`, sync `README.md` (EN + `## العربية`) & `README.zh-CN.md`, verify `CORE_SCAN=0`, `typecheck`, `generate:fixtures -- --check`, `verify:pixels`, `vitest`, 3-mount `verify:release` (`< 248 kB / 78 kB` gzip, restoring default `'/'`), serial Edge E2E (all prior retained + A11 smokes), remove `.arabiform-wt`, leave `main` clean (`css_diff=0`).
- **Stage A11-UI (Antigravity Gemini 4 Neon ONLY)**:
  - Crafts buyer-grade RTL Nitaqat Estimator, upgraded 10-card categorized MENA Starter Gallery (Finance / HR / Logistics tabs or clean 2-group layout), Copyable CLI Recipe card, and both new Arabic RTL landings (`< 248 kB / 78 kB` gzip), verified via `read_file` across 3 Edge screenshots!
- **Stage A11-QA (`af-m31-release`)**:
  - Full independent Layer-3 PM acceptance, bilingual Release `v4.0.0`, GitHub Pages + Linux CI GREEN, SmartBio staging!

Hard constraints: ALL caches/tmp/worktrees on `D:`; ZERO outbound requests (`worker-src 'self'; connect-src 'none'`); ZERO official Qiwa/HRSD/ZATCA affiliation claims; `fixtures/.gitattributes` intact; `css_diff=0` for Codex.
