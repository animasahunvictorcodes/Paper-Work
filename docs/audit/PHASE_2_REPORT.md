# Paper Work — Phase 2 Engineering Report

## 1. Issues Investigated & Resolved

| ID | Issue | Resolution | Verification |
| :--- | :--- | :--- | :--- |
| **DEP-001** | React Router v6 security advisories (`1 high`, `1 moderate`) | Upgraded `react-router-dom` to `^7.18.7`; updated `StaticRouter` import in `src/entry-server.tsx` and version display in `ThirdPartyLicensesPage.tsx`. | `npm audit --omit=dev --json` -> `0` vulnerabilities; 30 prerendered routes + 4 shells verified with `0` hydration errors. |
| **CRYPTO-001** | Legacy RC4-128 (`V=2, R=3`) encryption | Implemented PDF 2.0 AES-256 Standard Security Handler Revision 6 (`V=5, R=6`) with ISO 32000-2 Algorithm 2.B, `/CFM /AESV3`, `/UE`, `/OE`, `/Perms`, and Web Crypto AES-256-CBC object/stream encryption; retained `rc4-128` compatibility. | Vitest (`bundle_c_pro_tools.test.ts`) + Chromium & WebKit E2E (`test:phase2`) verified `pdfjs-dist` user/owner open and wrong-password rejection. |
| **PDF-001** | Raster-only PDF unlocking (`unlockPdf`) + lost state in `EditorPage` | Implemented `unlockPdfVectorDirect()` + `unlockPdfDetailed()` (`mode: 'vector' \| 'raster-fallback'`) and fixed `EditorPage.tsx` `pendingEncryptedFileRef` so imported encrypted PDFs unlock in-place without losing the file on wrong password. | Vitest verified selectable text, `90°` rotation, vector paths, links, and metadata; Chromium & WebKit E2E verified non-blank canvas, export, passwordless reopen, and `pdfjs-dist` text extraction. |
| **PERF-001** | Heavy PDF crypto & serialization on main thread | Created `src/workers/pdfProcessor.worker.ts` and `src/services/pdfWorkerClient.ts` with `Transferable` `ArrayBuffer`s, progress callbacks, `AbortSignal` cancellation, and automatic fallback. Configured `worker: { format: 'es' }` in `vite.config.ts`. | Production build bundled `pdfProcessor.worker-*.js` into SW precache (`242`–`243` assets); `AbortSignal` cancellation unit test + browser E2E passed. |
| **TEST-002** | Missing browser-level PDF unlocking E2E tests | Created `e2e/phase2_firefox_unlock.mjs` (`npm run test:phase2`) covering full encrypt -> wrong password -> unlock -> render -> export -> reopen -> text verification. | Passed on **Chromium** (`chromium-1243`) and **WebKit** (`webkit-2359`). |
| **TEST-001** | Missing Firefox E2E coverage | Added Firefox suite to `e2e/phase2_firefox_unlock.mjs` and attempted `npx playwright install firefox`. | **Environmental Limitation**: Local `firefox-1543` rejects `playwright@1.65.1` `Browser.setDownloadOptions.legacyInterceptor`; `firefox-1572` CDN download stalled at `0%`. |

## 2. Encryption Implementation Details (`PasswordProtectService`)
- **Algorithm 2.B (`computeR6Hash`)**: Truncates UTF-8 password to 127 bytes, initializes `K = SHA-256(pass || salt || U)`, and executes >= 64 rounds of `AES-128-CBC-NoPad(K[0..15], K[16..31], (pass || K || U)*64)` followed by SHA-256 / SHA-384 / SHA-512 based on `bigEndian128(E[0..15]) % 3`, stopping when `round >= 64` and `E[last] <= round - 32`.
- **Keys & Dictionaries**: Generates 32-byte random `fileKey`, 8-byte validation/key salts for `/U` and `/O`, encrypts `fileKey` into `/UE` and `/OE` (AES-256-CBC zero IV, no padding), builds `/Perms` (16-byte AES-256-ECB of permissions + `'Tadb'` + 4-byte nonce), and encrypts all indirect object streams and strings with `16-byte random IV || AES-256-CBC(fileKey, IV)`.

## 3. Browser Compatibility & Test Summary
- `npm run verify`: **PASS** (33/33 Vitest files, 411/411 tests, `tsc --noEmit`, Vite build, 30 prerendered routes + 4 shells, `check:budgets`).
- `npm run test:clip1`–`test:clip4`: **PASS** (`4x CPU throttle max rAF delta = 17.1ms`).
- `npm run test:s0`: **PASS** (Chromium & WebKit, 243 offline cached items, 0 failed reqs, 33 routes + dark theme 0 hydration errors).
- `npm run test:phase2`: **PASS** on Chromium & WebKit; Firefox skipped due to `firefox-1543` binary protocol mismatch.

## 4. Remaining Limitations & Outstanding Risks
- **Firefox E2E Execution**: Requires a CI or local environment with `firefox-1572+` (`npx playwright install firefox`) to execute the Firefox branch of `e2e/phase2_firefox_unlock.mjs`.
- **Encrypted Object Streams (`/ObjStm`)**: Third-party PDFs that store catalog/page objects inside encrypted `/ObjStm` streams automatically fall back to `unlockPdfRasterFallback()` (`mode: 'raster-fallback'`) with a console warning.
