# Stage A11-QA Independent Acceptance Report · ArabiForm v4.0.0

- **Repository**: `D:\workspace\vibe_coding\sites\arabiform` (`otiapois/arabiform`)
- **Stage A11-UI Base Commit**: `a83997089271edaf8faf916ed418dcda0b77a9cf` (`a839970`)
- **Package Version**: `4.0.0`
- **Protected Invariant**: `HEAD:fixtures/.gitattributes` blob SHA-1 `16687c743d52cd6832cb834023e0b8160b38bf1e` (verified untouched)
- **Worktree Hygiene**: `.arabiform-wt` absent; default `'/'` build restored cleanly.

## 1. README 5-Second Buyer Pain-Router Polish

Applied `README-Router-Patch-Spec.md` Part 1 cleanly across both tracked READMEs (`README.md` EN + `## العربية`, `README.zh-CN.md`):
- Added above-the-fold 5-second job-router table linking all live `v4.0.0` routes (including `/ar/saudi-nitaqat-calculator/` and `/ar/arabic-purchase-order-payslip-pdf/`).
- Collapsed dense multi-clause technical catalogs into `<details>` blocks while keeping all deep-dive sections and anchors intact.
- Replaced developer-config leak (`"Checkout and contact destinations are unset by default"` / AR & ZH equivalents) with an honest **Free DIY (MIT) vs. Optional Custom Setup** block.
- Removed all stale `"becomes active after v4.0.0 is deployed"` disclaimers; verified `0` stale-string hits across `README.md` and `README.zh-CN.md`.
- Kept all independent non-HRSD/Qiwa, non-ZATCA Phase 2, and `±1` day tabular Hijri disclaimers explicit.

## 2. Independent Verification Matrix

| Gate | Command / Scope | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | **PASS** (`0` errors) |
| Deterministic Fixtures | `node scripts/generate-fixtures.mjs --check` | **PASS** (`41` synthetic fixtures verified) |
| Core Runtime Boundary | `tests/core/runtime-boundary.test.ts` | **PASS** (`CORE_SCAN = 0`) |
| Unit + Fuzz + Native CLI | `npx vitest run --maxWorkers=2` | **PASS** **52/52** files, **515/515** tests, **87,471** fixed-seed `fast-check` cases (`0` discarded, `0` failed, `735.56s`) |
| Pixel-Level 4× Rendering | `npm run verify:pixels` (PyMuPDF 1.26.7) | **PASS** `118` fills, `637` ink-bearing widgets, all **10** MENA starters (`20` rows, `334` ink-bearing widgets, 31-day attendance grid), `0` clipped ink pixels, `0` outside-change pixels |
| Stage A11-UI Edge E2E Evidence | `docs/reports/A11-UI-verification.md` + `S1..S4` `read_file` visual re-audit | **PASS** `302/302` unique scenarios verified (`0` regressions, `0` outbound, `0` console errors, `0` overflow); all 4 screenshots `S1..S4` independently re-verified via `read_file` |

## 3. 3-Mount Release Bundle & Security Verification (`15` Routes)

All 3 mounts verified with `npm run build && npm run verify:release` (`0` inline `<style>`, `0` external CSS, strict `worker-src 'self'; connect-src 'none'` CSP, `6` entry-free static landings with `0 B` client JS including `/ar/arabic-purchase-order-payslip-pdf`, Tafqeet entry `2,170 B / 1,032 B` gzip, and Saudi EOSB / Hijri / Saudi Nitaqat standalone shells `8,303 B / 3,333 B` gzip `<= 12 kB`):

| Mount | Origin | Largest Entry JS (Raw / Gzip) | Budget (`< 248,000 B` / `< 78,000 B`) |
|---|---|---|---|
| Default (`/`) | `https://arabiform.example` | `247,918 B` / `77,447 B` | **PASS** |
| GitHub Pages (`/arabiform/`) | `https://otiapois.github.io` (strict) | `247,956 B` / `77,456 B` | **PASS** |
| Subpath (`/tools/arabiform/`) | `https://www.smartbiocreator.top` (strict) | `247,974 B` / `77,465 B` | **PASS** (`+0 B` raw vs `a839970`) |

Default `'/'` build restored cleanly before tagging `v4.0.0`.
