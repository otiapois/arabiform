# Option A — Wave A2 (`ArabiForm v3.6.0`): Strict Non-UI Infra Split (Codex) + Buyer-Grade UI Craft (Antigravity Gemini)

> **Repo Root**: `D:\workspace\vibe_coding\sites\arabiform`
> **Worktree Base**: `D:\workspace\vibe_coding\sites\.arabiform-wt\`
> **Baseline**: Verified `v3.5.0` (Cross-Batch Signed Archive Ledger, Dual Pre-Export Health Check Print + 10-Point Mixed-Bidi Guard, Statement Pack, Zero-Friction M31 UX & GitHub Pages, PyMuPDF 4× `0` clipping).
> **HARD OWNERSHIP SPLIT (User 2026-11-30 01:57 — NON-NEGOTIABLE)**:
> - **Stage A2-Infra (Codex ONLY — ZERO UI / CSS / Visual Design!)**: Codex builds ONLY the non-UI engineering plumbing: lazy-chunk slimdown (`< 248 kB` raw / `< 78 kB` gzip, `0` PDF/HarfBuzz/QR JS on idle routes), `src/web/commercial-config.ts` typed data contract, 7-route `scripts/prerender.mjs` + `scripts/verify-release-bundle.mjs` SEO plumbing (`canonical`, reciprocal `hreflang="en"/"ar"/"x-default"`, `FAQPage` + `SoftwareApplication` JSON-LD, `sitemap.xml`), shareable Before/After BiDi & Print Diagnostic Summary export helper, 3-language docs sync, and full unit/fuzz/PyMuPDF/CLI checks. **Codex is STRICTLY FORBIDDEN from inventing visual designs, writing marketing CSS, or cramming extra UI boxes!**
> - **Stage A2-UI (Antigravity Gemini 4 Neon ONLY)**: After Codex cleanly closes Stage A2-Infra and removes `.arabiform-wt`, our Gemini UI worker designs and crafts 100% of the visual components, typography, spacing, Arabic RTL polish, 390px mobile layout, workbench toolbar de-clutter ("More Tools" fold), the 2 EN/AR pain-point landing page pairs (`/arabic-pdf-bidi-preflight` ↔ `/ar/arabic-pdf-bidi-preflight` and upgraded `/arabic-pdf-form-filler` ↔ `/ar/pdf-mail-merge` with above-the-fold 1-click stress/synthetic demos), and the calm Free vs Pro / Custom Template comparison card — and verifies EN desktop, AR RTL desktop, and 390px mobile screenshots via `read_file`!
> - **Stage A2-QA (`af-m31-release`)**: Full independent Layer-3 PM acceptance (visual audit, entry JS `< 248 kB / 78 kB` gzip, `verify:pixels`, `vitest`, `verify:release`, full serial Edge E2E, bilingual Release `v3.6.0`, GitHub Pages + CI GREEN, SmartBio bundle staging).

---

## Stage A2-Infra — Codex Scope (Strictly Non-UI Engineering & Tests)

Act as **Lead Orchestrator** (`gpt-6.2-sol`) using isolated git worktrees under `D:\workspace\vibe_coding\sites\.arabiform-wt\`:

1. **Worker A (`a2-slimdown-and-commercial-core`, worktree `wt-a2-core`)**:
   - Audit entry imports & lazy-load low-frequency milestone panels/helpers (`M16–M35` secondary drawers & exporters) so largest initial entry JS drops to **`< 248,000 B` raw / `< 78,000 B` gzip** while idle landing routes load **`0` PDF/HarfBuzz/QR JS**!
   - Keep `src/core/` 100% browser/DOM/network-free (`CORE_SCAN = 0`).
   - Add typed `src/web/commercial-config.ts` (`proCheckoutUrl: string | null`, `customTemplateContactUrl: string | null`, `contactEmail: string | null`, Free / Pro / Custom Arabic PDF Template definitions with transparent monthly-equivalent anchor numbers; ZERO fake Stripe links or fake ratings!).
   - Add pure zero-DOM helper for a clean downloadable shareable **Before / After BiDi & Print Diagnostic Summary** (strict CSP offline HTML + JSON, zero scripts/external URLs).

2. **Worker B (`a2-seo-prerender-plumbing`, worktree `wt-a2-seo`) — NO VISUAL CSS DESIGN!**:
   - Extend `scripts/prerender.mjs`, `scripts/verify-release-bundle.mjs`, and router config cleanly for the exact **7 static routes**:
     - `/`
     - `/arabic-pdf-form-filler` (`en`) ↔ `/ar/pdf-mail-merge` (`ar`)
     - `/arabic-pdf-bidi-preflight` (`en`) ↔ `/ar/arabic-pdf-bidi-preflight` (`ar`)
     - `/preserve-leading-zeros-pdf`
     - `/privacy-and-proof`
   - Emit exact `<link rel="canonical" ...>`, reciprocal `<link rel="alternate" hreflang="en" ...>`, `hreflang="ar"`, `hreflang="x-default"` (honoring `SITE_URL` & `VITE_BASE` subpath builds!), `lang="ar" dir="rtl"` on `/ar/*`, `FAQPage` + `SoftwareApplication` JSON-LD (zero fake ratings!), and updated `sitemap.xml`!
   - Expose clean headless mount slots / minimal unstyled semantic shells (`src/web/pages/BidiPreflightLandingShell.tsx`, `src/web/components/PricingComparisonSlot.tsx`, `src/web/components/MoreToolsMenuSlot.tsx`) wired to the real 1-click mixed-Bidi stress sample & workbench actions so **Antigravity (Gemini)** can craft 100% of the visual design & CSS in Stage A2-UI!
   - **DO NOT rewrite global visual styles or add unrequested UI cards!**

3. **Worker C (`a2-docs-v3.6`, worktree `wt-a2-docs`)**:
   - Bump `package.json` & `package-lock.json` cleanly to `3.6.0`, update bilingual `CHANGELOG.md`, add `docs/subsystems/commercial-and-seo.md`, and sync BOTH `README.md` (EN + `## العربية`) and `README.zh-CN.md` (`English · العربية · 简体中文` switcher + live Pages URL + links to EN/AR landing routes; zero fake claims!).
   - Verify `npm run generate:fixtures -- --check`, `THIRD_PARTY_NOTICES.md`, `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, and `fixtures/.gitattributes` wildcard rules intact.

4. **Worker D (`qa-adversarial-infra`, independent `DOER != CHECKER`)**:
   - Verify on merged `main`:
     - `npm run typecheck`, `npm test` (unit + full existing `75,000+` fuzz + new 7-route SEO/hreflang/canonical/commercial-config tests PASS!),
     - `npm run generate:fixtures -- --check`, `npm run verify:pixels` (PyMuPDF 4×, `0` clipping),
     - `npm run build` + `npm run verify:release` (default + strict-origin + subpath `/arabiform/` & `/tools/arabiform/`, restoring default `'/'` build, entry JS **`< 248,000 B` raw / `< 78,000 B` gzip**!),
     - Existing Edge E2E scenarios still pass + minimal functional smoke on `/arabic-pdf-bidi-preflight` & `/ar/arabic-pdf-bidi-preflight` (`canonical`, `hreflang`, `dir="rtl"`, 1-click stress demo hook, `0` outbound, `0` console errors),
     - Remove `D:\workspace\vibe_coding\sites\.arabiform-wt\`, commit cleanly on `main` (marking Stage A2-Infra ready for Gemini Stage A2-UI takeover!).

Hard constraints: keep all caches/tmp/worktrees on `D:`; ZERO external runtime requests (`connect-src 'none'`); ZERO fake Stripe links, fake ratings, or third-party tracking scripts; **ZERO Codex visual/CSS styling redesign!**; keep `fixtures/.gitattributes` wildcard rules intact.
