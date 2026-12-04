# Paper Work — Fixes Implemented (Phase 1 & Phase 2)

## Phase 2 Implementations

### 1. React Router v7 Security Upgrade (`DEP-001`)
- **Files**: `package.json`, `package-lock.json`, `src/entry-server.tsx`, `src/pages/ThirdPartyLicensesPage.tsx`
- **Root Cause**: `react-router-dom@^6.28.0` depended on `react-router` (`6.0.0–7.18.2`), carrying 2 `npm audit --omit=dev` advisories (`GHSA-x8j4-g9rr-8j87`, `GHSA-7m2v-44vx-v55w`, `GHSA-wrjc-x8rr-h8h6`, `GHSA-337j-9hxr-rhxg`).
- **Fix**: Upgraded `react-router-dom` to `^7.18.7`, updated `StaticRouter` import in `src/entry-server.tsx` from `react-router-dom/server` to `react-router-dom`, and updated the displayed version in `ThirdPartyLicensesPage.tsx`.
- **Verification**: `npm audit --omit=dev --json` reports `0` vulnerabilities; `npm run verify` and `test:s0` verified all 30 prerendered routes + 4 app shells with `0` hydration errors.

### 2. PDF 2.0 AES-256 Revision 6 Encryption (`CRYPTO-001`)
- **Files**: `src/services/passwordProtectService.ts`, `src/__tests__/bundle_c_pro_tools.test.ts`
- **Root Cause**: Previous encryption used legacy RC4-128 (`V=2, R=3`).
- **Fix**: Implemented ISO 32000-2 Section 7.6.4 Revision 6 (`V=5, R=6`, `/CFM /AESV3`):
  - Algorithm 2.B key derivation (`computeR6Hash`) with 64+ rounds of AES-128-CBC + SHA-256/384/512 selection (`mod 3`).
  - `/U` (48 bytes), `/UE` (32 bytes), `/O` (48 bytes), `/OE` (32 bytes), and `/Perms` (16 bytes AES-256-ECB of permissions + `'Tadb'`).
  - AES-256-CBC stream and string encryption with random 16-byte IV per object/string via Web Crypto `crypto.subtle`.
  - Preserved `algorithm: 'rc4-128'` (`V=2, R=3`) backward compatibility.

### 3. Vector-Preserving PDF Unlocking & Editor Integration (`PDF-001`)
- **Files**: `src/services/passwordProtectService.ts`, `src/pages/EditorPage.tsx`, `src/__tests__/bundle_c_pro_tools.test.ts`
- **Root Cause**: `unlockPdf()` rasterized pages into JPEGs, losing selectable text, rotation, links, and metadata. Additionally, `EditorPage.tsx` failed to retain `pdfBytes` in `loadFile` when `pdfRenderer.loadDocument` threw `PasswordException`, causing `handleUnlock()` to be a no-op on newly imported encrypted PDFs.
- **Fix**:
  - Implemented `unlockPdfVectorDirect()` supporting direct object/stream decryption for `V=5/R=6` (AES-256-CBC), `V=4/R=4` (AES-128-CBC & RC4-128), and `V=1/2` (`R=2/3` RC4-40/128), stripping `/Encrypt` and preserving vector text, embedded images, page rotation, hyperlinks, and metadata.
  - Added `unlockPdfDetailed()` returning `{ pdfBytes, mode: 'vector' | 'raster-fallback', warning? }` so unsupported structures fall back safely without silent failure.
  - Added `pendingEncryptedFileRef` in `EditorPage.tsx` so `handleUnlock` retains and decrypts imported encrypted PDFs cleanly and preserves the encrypted file on wrong-password attempts.

### 4. Dedicated PDF Web Worker Offloading (`PERF-001`)
- **Files**: `src/workers/pdfProcessor.worker.ts`, `src/services/pdfWorkerClient.ts`, `src/services/passwordProtectService.ts`, `src/services/pdfExporter.ts`, `vite.config.ts`
- **Fix**: Created `pdfProcessor.worker.ts` (bundled as ES module worker via `worker: { format: 'es' }` in `vite.config.ts`) and `pdfWorkerClient.ts` using `Transferable` `ArrayBuffer` transfers, progress callbacks, `AbortSignal` cancellation (with worker termination), and automatic in-process fallback when `Worker` is unavailable.

### 5. Browser-Level Unlock & Firefox E2E Suite (`TEST-001`, `TEST-002`)
- **Files**: `e2e/phase2_firefox_unlock.mjs`, `package.json` (`test:phase2`)
- **Fix**: Implemented full browser-level AES-256 encryption -> wrong-password rejection -> vector unlock -> canvas render -> export -> passwordless reopen -> `pdfjs-dist` selectable-text verification across Chromium and WebKit, plus Firefox suite probing.

---

## Phase 1 Implementations (Retained & Re-verified)
- `SEC-001`, `DATA-001`, `PERF-001` (bounded undo/redo `15`/`35` with `structuredClone`), `PWA-001` (`paperwork-v1.1.1` + `.htaccess` `sw.js` `no-cache`), `IMG-001` (Sobel scanner + Clean B&W + `balanced` JPEG recompression), `A11Y-001` (`UnlockModal` dialog ARIA + `44px` targets), `XSS-001` (DOM-safe SW toast), and `UI-001` (typography & `CustomCursor`).
