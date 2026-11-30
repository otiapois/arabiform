# Option A — Wave A7 (`ArabiForm v3.8.0`): Web Worker Non-Blocking Batch PDF/ZIP Engine, Live 3-Language Web UI Switcher (`EN / العربية / 简体中文`) & Attendance/Leave MENA Starter Templates (Codex Infra + Gemini UI Split)

> **Repo Root**: `D:\workspace\vibe_coding\sites\arabiform`
> **Worktree Base**: `D:\workspace\vibe_coding\sites\.arabiform-wt\`
> **Baseline**: Verified `v3.7.0` (Option A Wave A5: `< 248 kB / 78 kB` gzip entry JS, Auto-Tafqeet `تفقيط الارقام`, 4 MENA Starter Templates `سند قبض` / `فاتورة ضريبية` / `عرض سعر` / `شهادة خبرة`, PyMuPDF 4× `0` clipping).
> **High-ROI Usability & Growth Goals (`v3.8.0`)**:
> 1. **Zero-Freeze Batch Rendering (Web Worker Pool + Live Progress & Cancel)**: Generating 50–200 Arabic HarfBuzz PDFs on the main thread can pause UI responsiveness. Move batch PDF shaping/filling + ZIP packaging into a clean dedicated Web Worker (`src/web/workers/batch-render-worker.ts`) with per-row progress events, instant Cancel button, memory-bounded chunking, and strict `worker-src 'self'; connect-src 'none'` CSP compliance!
> 2. **Full Live 3-Language Web UI Switcher (`English · العربية · 简体中文`)**: Lazy-loaded Chinese (`zh-CN`) UI dictionary alongside English and Arabic RTL (keeping entry JS strictly `< 248,000 B` raw / `< 78,000 B` gzip and `0 B` idle JS on landing routes!) so Chinese cross-border exporters serving MENA teams can also use ArabiForm natively in Chinese!
> 3. **2 Additional Vault-Verified MENA HR Templates + Arabic Landing Page** (completing the vault's top low-KD Saudi/Egypt HR cluster!):
>    - **Employee Attendance Sheet (`نموذج حضور وانصراف الموظفين` SA V=590/KD11, EG V=390/KD11)** — bilingual monthly attendance grid PDF AcroForm + CSV demo!
>    - **Official Leave Request Form (`نموذج طلب اجازة pdf` SA V=590/KD12 / 390/KD11)** — bilingual HR leave form AcroForm + CSV demo!
>    - Single focused Arabic landing route `/ar/arabic-hr-attendance-leave-pdf` (`dir="rtl" lang="ar"`, `0 B` idle JS, `canonical`, `SoftwareApplication` JSON-LD, `sitemap.xml`)!
> **HARD OWNERSHIP SPLIT (User 2026-11-30 01:57 — NON-NEGOTIABLE)**:
> - **Stage A7-Infra (Codex ONLY — ZERO UI / CSS VISUAL DESIGN, `css_diff=0`!)**:
>   1. Pure zero-DOM attendance & leave AcroForm template builders (`src/core/templates/mena-hr-starters.ts`) verified by PyMuPDF 4× (`0` clipped pixels!) + CLI `--starter-template attendance-sheet|leave-request`.
>   2. Web Worker batch PDF/ZIP engine (`src/web/workers/batch-render-worker.ts` + hook `useBatchRenderWorker.ts`) with live row progress, cancel handling, deterministic byte parity with sync batch renderer, and strict `worker-src 'self'; connect-src 'none'` compliance!
>   3. Lazy-loaded `zh-CN` UI dictionary (`src/web/i18n/zh-CN.ts`) wired into existing EN/AR switcher cleanly without inflating initial entry JS (`< 248,000 B` raw / `< 78,000 B` gzip across all 3 mounts!).
>   4. Expand fixed-seed fuzz to **`81,200+` cases (`0` discarded)** + update `prerender.mjs` & `verify-release-bundle.mjs` for 11 routes cleanly, bump `package.json` to `3.8.0`, sync `README.md` & `README.zh-CN.md`, verify `CORE_SCAN=0`, `typecheck`, `generate:fixtures -- --check`, `verify:pixels` (PyMuPDF 4× `0` clipping across all templates!), `verify:release` (3 mounts), Edge E2E (`0` outbound / `0` console errors), remove `.arabiform-wt`, leave `main` clean (`css_diff=0`)!
> - **Stage A7-UI (Antigravity Gemini 4 Neon ONLY)**: `gemini-ui-craft` crafts the live batch-render progress/cancel bar, crisp `EN / العربية / 中文` header switcher, expanded 6-template MENA gallery cards, and `/ar/arabic-hr-attendance-leave-pdf` Arabic RTL page, visually verified via `read_file` across EN/AR/ZH desktop & 390px mobile!
> - **Stage A7-QA (`af-m31-release`)**: Full independent Layer-3 PM acceptance + bilingual Release `v3.8.0` + Pages + CI GREEN + SmartBio staging!

Hard constraints: keep all caches/tmp/worktrees on `D:`; ZERO external runtime requests (`connect-src 'none'`); **ZERO Codex visual/CSS styling redesign (`css_diff=0`)!**; keep `fixtures/.gitattributes` wildcard rules intact.
