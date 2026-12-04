# Paper Work — Test & Verification Report (Phase 2)

## 1. Static Checks, Build & Budgets (`npm run verify`)
- `check:units`: PASS (`0` `100vh`/`100vw` occurrences).
- `check:type`: PASS (`72` monospace occurrences across `11` allowlisted files).
- `check:personality`: PASS.
- `tsc --noEmit`: PASS.
- `vite build` + `prerender.mjs`: PASS (`30` prerendered marketing/tool routes + `4` static app shells + `dist/assets/pdfProcessor.worker-*.js` + `242`–`243` SW precached assets).
- `check:budgets`: PASS.

## 2. Unit & Integration Tests (Vitest)
- **Result**: **33/33 test files passed, 411/411 tests passed**.
- **Phase 2 Additions (`src/__tests__/bundle_c_pro_tools.test.ts`)**:
  - PDF 2.0 AES-256 Revision 6 (`V=5, R=6`) encryption + `pdfjs-dist` verification (no-password rejection, wrong-password rejection, user-password & owner-password decryption & text extraction, empty user password + owner restrictions).
  - Legacy RC4-128 (`V=2, R=3`) encryption & decryption compatibility.
  - Vector-preserving `unlockPdfDetailed()` on multi-page PDFs with selectable text, rotated pages (`90°`), vector shapes, hyperlink annotations, and metadata (`mode === 'vector'`).
  - Empty/corrupted PDF rejection and `pdfWorkerClient` `AbortSignal` cancellation (`'Operation cancelled'`).

## 3. End-to-End Browser Verification (Playwright)
- **`npm run test:s0`** (Chromium `1440x900`, `390x844` touch, `360x800` Android + WebKit `390x844`): PASS (`243` offline cached items, `0` failed reqs, `0` 503s; `33` routes + dark theme parity `0` hydration errors; `23`-width sweep `320–2560px` `0` overflow; real CDP touch flows; Web Share Target; chunk-failure ErrorBoundary).
- **`npm run test:clip1` – `test:clip4`**: PASS (`4x CPU throttle max rAF delta = 17.1ms`, keyboard nav, 200% text scale).
- **`npm run test:phase2`** (`e2e/phase2_firefox_unlock.mjs`):
  - **Chromium (`chromium-1243`)**: PASS — browser-level AES-256 `V=5, R=6` encryption via `pdfProcessor.worker.ts`, `UnlockModal` wrong-password rejection without document loss, vector unlock, non-blank canvas render, export, passwordless reopen, and `pdfjs-dist` selectable text verification (`0` pageerrors).
  - **WebKit (`webkit-2359`)**: PASS — full flow verified (`0` pageerrors).
  - **Firefox (`firefox-1543`)**: **SKIPPED (Environment Mismatch)** — local `firefox-1543` rejects `playwright@1.65.1` `Browser.setDownloadOptions.legacyInterceptor` (requires `firefox-1572`; `npx playwright install firefox` stalled at `0%` on CDN).
