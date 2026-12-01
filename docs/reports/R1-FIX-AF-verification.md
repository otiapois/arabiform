# ArabiForm v4.4.1 — Wave R1-FIX-AF Verification Report

- **Date**: 2026-12-01
- **Base Commit**: `73a71a036b33bd7fcc3b2b9ddca74c426032490d` (`v4.4.0`)
- **Release Version**: `4.4.1` (`package.json`)
- **Audit Reference**: `docs/qa-pm/06-Codex全库深度代码审查报告.md` (§ ArabiForm, lines 128–249)
- **Scope**: Exclusive to `sites/arabiform` (`AF-R1-01` through `AF-R1-15`: `6 P0 / 7 P1 / 2 P2`)
- **Fixtures Guard**: `HEAD:fixtures/.gitattributes` = `16687c743d52cd6832cb834023e0b8160b38bf1e` (unchanged)

---

## 1. 15 / 15 Audit Closure Table

| ID | Severity | Root Defect | Fix Implemented | Regression Proof |
|---|---|---|---|---|
| `AF-R1-01` | P0 | EOSB deductions subtracted in preview (`14,500.00`) but dropped on PDF export (`15,000.00`) | Added exact SAR `eosbDeductions` parsing & net subtraction (`Amount` + `Tafqeet`) in `buildMenaPdf`; upgraded `computeLiveEosb` to exact BigInt rational halala math with fail-closed validation on invalid/excess deductions | `r1-audit-fixes.test.ts` (`AF-R1-01`: real PDF `Amount === '14500.00'` & matching net `Tafqeet`; excess `15001.00` rejected `negative-net-pay`) |
| `AF-R1-02` | P0 | Header-only blank custom template exported built-in quotation with fabricated `$1000`/`$2000`/`Client`/terms | Added dedicated `buildBlankCustomPdf` + `{ kind: 'blank' }` request rendering strictly saved `sections` & entered `values` (EN/AR/ZH); updated `SimpleDocPreview` & `SimpleHomeShell` to remove `en-quotation` fallback | `r1-audit-fixes.test.ts` (`AF-R1-02`) + Edge E2E `p2-simple-default.spec.ts` (`Audit Header` PDF verified via PyMuPDF with zero fabricated numbers/terms) |
| `AF-R1-03` | P0 | Switching stamp files could embed stale previous stamp PNG or silently export `hidden` on failure | Added monotonic `stampTokenRef` & `stampState` (`idle/loading/ready/error`) in `SimpleHomeShell.tsx`; immediately invalidates prior PNG on new file/sample/`removeBg` toggle and fail-closes download until current image is ready | `r1-audit-fixes.test.ts` (`AF-R1-03`) + Edge E2E `p2-simple-default.spec.ts` (image mode with no image blocks download with `0` downloads and visible error) |
| `AF-R1-04` | P0 | Substring column matching bound `Paid` to `ID`, rewrote `rowNumber = idx + 2`, guessed positionally, ignored sheet warnings | Created `src/web/p2/simple-batch-helpers.ts` (`planUploadedMapping`: Pass 1 unique normalized exact match → Pass 2 unique known alias → Pass 3 optional suggestion requiring explicit confirmation; preserves `sourceRowNumber` & blocks mapped warnings) | `r1-audit-fixes.test.ts` (`AF-R1-04`: `Paid,ID,Name` maps `ID -> ID`, positional sets `needsConfirmation: true`, `sourceRowNumber` & mapped warning blocking verified) |
| `AF-R1-05` | P0 | Blank cells in mapped batch columns skipped field writes, leaking Sample A's value into Sample B's PDF | Implemented explicit 3-state blank handling in `buildUploadedBatchResult`: mapped non-empty writes value; mapped blank writes `""` on clearable text fields (clearing `/V` & `/AP`) or blocks non-clearable fields (`cannot-clear`); unmapped prefilled fields surfaced in pre-export notice | `r1-audit-fixes.test.ts` (`AF-R1-05`: real filled PDF for Row 3 reads back `Reference === ''`, checkbox blank returns `cannot-clear`, `OfficeCode` listed in `unmappedFieldsWithValue`) |
| `AF-R1-06` | P0 | Naive `.tsv` `split('\t')` broke quoted tabs (`"North\tSouth"`), multiline fields, and row numbers | Extended `readRoster` (`src/core/roster/index.ts`) to parse `.tsv` via PapaParse with `delimiter: '\t'` and fail-closed column checks; removed naive split branch in `SimpleBatchTab.tsx` | `r1-audit-fixes.test.ts` (`AF-R1-06`: `"North\tSouth"` preserved, `sourceRowNumber: 4` preserved after blank line, malformed extra column rejected) |
| `AF-R1-07` | P1 | Commercial preview used float `Math.round` + `\|\| 1` (`$1.15` vs PDF `$1.16`; `qty=0` masked as `1`) | Upgraded `computeTemplateSummary` to invoke lazily loaded `planCommercialDocument` directly plus exact BigInt `roundHalfUp` SSR fallback; flags `qty <= 0` / invalid decimals cleanly in result card, preview (`—`), and submit validation | `r1-audit-fixes.test.ts` (`AF-R1-07`) + Edge E2E `p2-simple-default.spec.ts` (`1.005 × 1.00 @ 15%` displays `$1.16`; `qty=0` displays `—` + invalid banner) |
| `AF-R1-08` | P1 | Arabic preview used browser `Intl` Umm al-Qura causing 1–2 day drift vs PDF offline Hijri converter | Removed `Intl.DateTimeFormat` from `formatHijriPreview`; lazily loaded `gregorianToHijri` in `SimpleHomeShell.tsx` and passed it to `SimpleDocPreview` for 1:1 parity with exported PDF | `r1-audit-fixes.test.ts` (`AF-R1-08`: `2026-10-01` & `2026-11-30` preview == PDF `{{HijriDate}}`) + Edge E2E `p2-simple-default.spec.ts` (`١٩ جمادى الآخرة ١٤٤٨ هـ`) |
| `AF-R1-09` | P1 | Replacing sheet or clicking Restart mid-export could apply stale sheet or trigger stale download | Bound every `ingestPdf`, `ingestSheet`, `handleSampleBatch`, `handleRestart`, mapping change, and `handleDownload` to monotonic `batchRevision` (checked after every `await` and immediately before `saveP2Download` / `onStatus`) + `activeDownloadId` | `r1-audit-fixes.test.ts` (`AF-R1-09`) |
| `AF-R1-10` | P1 | Built-in `zh-receipt` untouched default `'林晓雯'` contained `'雯'`, missing from bundled subset font | Replaced default `payer` & `signerLeft` in `zh-receipt` with font-covered `'林晓梅'`; verified all 15 `BUILTIN_TEMPLATES` untouched defaults export cleanly | `r1-audit-fixes.test.ts` (`AF-R1-10`: all 15 built-in templates untouched defaults PASS) + Edge E2E `p2-simple-default.spec.ts` (`zh-receipt` PDF text contains `林晓梅`) |
| `AF-R1-11` | P1 | Custom AcroForm/flat PDF failed with `unsupported-glyph` on CJK values despite bundled CJK font | Added `fallback?: Font` to `createShaper` and `cjkFallbackFont?: Uint8Array` to `PreflightOptions`; `buildCustomPdf` lazily loads CJK font only when CJK glyphs are present, preserving Arabic + Latin + CJK mixed shaping | `r1-audit-fixes.test.ts` (`AF-R1-11`: pure CJK `张三` and mixed `مرحبا 张三` read back cleanly; `loadCjkFont` not called for pure Latin/Arabic) |
| `AF-R1-12` | P1 | Scanned/flat PDF modal showed 6 grey placeholder bars instead of Page 1, and box placement was click-only | Rendered real Page 1 via lazy `openPreviewDocument` onto `<canvas data-testid="p2-custom-pdf-canvas">` honoring `CropBox` & `rotation`, outlined real AcroForm page-1 widgets via `sourceToDisplay`, added keyboard "Add field box" button, Arrow-key nudge, `Delete` key removal, and Label/X/Y/W/H/Remove inspector | Edge E2E `p2-simple-default.spec.ts` (real rendered `<canvas data-rendered="true">`, keyboard Add box, inspector Label/X/W edits, Delete box verified on desktop + 390px mobile) |
| `AF-R1-13` | P1 | Simple batch merged custom AcroForms with raw `copyPages`, leaving orphan `/Widget`s without `/AcroForm` | Exported `createP2MergedPdf` / `createP2MergedDownload` detecting interactive `/AcroForm`/`/Widget` PDFs and routing them through `appendFlattenedForm`, while cleanly copying flat pages; unified all merged exports in `SimpleBatchTab.tsx` | `r1-audit-fixes.test.ts` (`AF-R1-13`: 2-page merged AcroForm has `0` `/AcroForm`, `0` `/Widget`s, and intact `Sample A` / `Sample B` appearances) |
| `AF-R1-14` | P2 | Cold English `/` footer button "Full advanced workbench" lacked `data-testid`/`id`, dropping first click | Added `data-testid="p2-footer-adv-link"` (and card `data-testid`s) in `SimpleHomeShell.tsx` so `startup.ts` `captureSimpleClick` boots `SimpleHomeApp` and replays the very first click (`+0 B` cold JS, `checkInternalLinks` clean) | Edge E2E `p2-simple-default.spec.ts` (cold `/` first click on `p2-footer-adv-link` navigates directly to `?mode=advanced`) |
| `AF-R1-15` | P2 | Batch UI advertised `.xls` in `accept` and trilingual copy while `readRoster` strictly rejected `.xls` | Removed `.xls` from `roster-upload` `accept` and `batchSheetHint`/`batchBadSheet` across EN/AR/ZH-CN; added explicit `.xls` guidance (`batchLegacyXlsError`) telling users to save as `.xlsx` or `.csv` | `r1-audit-fixes.test.ts` (`AF-R1-15`) + Edge E2E `p2-simple-default.spec.ts` (`.xls` upload rejected with explicit guidance) |

---

## 2. Verification Receipts

### 2.1 Typecheck, Fixtures & Vitest
- `npm run typecheck` (`tsc --noEmit`): **PASS (0 errors)**
- `node scripts/generate-fixtures.mjs --check`: **PASS (`Verified 41 synthetic fixtures`)**
- Non-fuzz Vitest (`npx vitest run --exclude tests/core/fuzz.test.ts` + updated `tests/core/verify-release-bundle.test.ts`):
  - **57 / 57 test files PASS, 466 / 466 tests PASS (0 failed)**
  - Includes `tests/core/r1-audit-fixes.test.ts` (`13/13 PASS`), `tests/core/runtime-boundary.test.ts` (`CORE_SCAN = 0`), `tests/core/p3-arabiform-guards.test.ts` (`5/5 PASS`), and `tests/core/verify-release-bundle.test.ts` (`15/15 PASS`).

### 2.2 Three-Mount Production Build & `verify:release`

| Mount (`VITE_BASE`) | Cold Entry JS (Raw / Gzip) | Budget (`<= 6,500 B / <= 2,600 B gz`) | Static Entry-Free Landings (`0 B` JS) | Status |
|---|---|---|---|---|
| `/arabiform/` | `5,999 B / 2,441 B gz` | PASS | `8 / 8` | PASS |
| `/tools/arabiform/` | `6,005 B / 2,444 B gz` | PASS | `8 / 8` | PASS |
| `/` (restored default) | `5,989 B / 2,436 B gz` | PASS | `8 / 8` | PASS |

### 2.3 Real Microsoft Edge E2E (`--workers=1`, Desktop `1440×900` + Mobile `390×844`)
- Command: `npx playwright test --workers=1 tests/e2e/p2-simple-default.spec.ts tests/e2e/i18n-deep-sweep.spec.ts tests/e2e/p25-certificates.spec.ts tests/e2e/p3-af.spec.ts tests/e2e/seo.spec.ts`
- Result: **40 / 40 PASS (0 failed, 2.2m)**
  - `GATE-I18N-DEEP` (`zh-CN` & `ar`, desktop + mobile): **0 untranslated English leaks**
  - Computed WCAG contrast guard (`/`, `ar`, `en`, `zh`, hover, batch, modal, MENA dialog, desktop + mobile): **PASS (`>= 7.0:1` primary AAA, `>= 4.5:1` all controls)**
  - Strict CSP `connect-src 'none'` & `worker-src 'self'`, `0` console/page/hydration/outbound/overflow errors: **PASS**
