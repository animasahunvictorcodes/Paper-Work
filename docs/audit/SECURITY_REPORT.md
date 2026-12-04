# Paper Work — Security & Privacy Report (Phase 2 Reaudit)

## 1. Privacy & Network Isolation
- **Zero-Egress Verification**: Audited `fetch`, `XMLHttpRequest`, `sendBeacon`, and `WebSocket` across `src/`. `networkMonitor.ts` intercepts outgoing requests to confirm `0 B` transmitted; no user document bytes or Clip interactions leave the browser.
- **Content Security Policy**: Enforced via `index.html`, `public/.htaccess`, and `public/_headers` (`default-src 'self'; connect-src 'self' blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'`). `pdfProcessor.worker.ts` is bundled as a self-origin ES module asset compatible with `worker-src 'self'`.
- **DOM / XSS Hygiene**: Re-scanned `src/` (`Select-String`): `0` `dangerouslySetInnerHTML`, `0` `.innerHTML =`, `0` `eval(`, `0` `new Function(`, and `0` `new WebSocket` sinks.
- **Upload Validation**: `FileValidator` checks `%PDF-` magic bytes, enforces `16M px` / `50 MB` bounds, and blocks `.svg` uploads (`image/svg+xml`).

## 2. PDF Redaction & Sanitization
- **Redaction (`PdfExporter.exportPdf`)**: Redacted pages are rasterized into pixel buffers with black boxes baked in (permanent removal of underlying vector text), and `OpenAction`, `AA`, `JavaScript`, `OCProperties` (hidden layers), `Metadata` (XMP), `PieceInfo`, `Info` fields, and `EmbeddedFiles` are scrubbed.

## 3. PDF Cryptography (`PasswordProtectService`)
- **Primary Encryption Standard**: PDF 2.0 Standard Security Handler Revision 6 (`V=5`, `R=6`, `/CFM /AESV3`, 256-bit AES-CBC):
  - **Key Derivation**: ISO 32000-2 Algorithm 2.B (`computeR6Hash`), minimum 64 rounds of AES-128-CBC over `(password || K || U)`*64 + SHA-256/384/512 selection.
  - **Randomness**: `crypto.getRandomValues` for 32-byte `fileKey`, 8-byte validation/key salts, 4-byte `/Perms` nonce, 16-byte `/ID`, and per-object/string 16-byte AES-CBC IVs.
  - **Backward Compatibility**: Retains `algorithm: 'rc4-128'` (`V=2`, `R=3`) encryption option and vector decryption support for `V=1/2/4/5` (`R=2/3/4/6`).

## 4. Dependency Security (`npm audit --omit=dev`)
- **Status**: **0 vulnerabilities** (`0 info`, `0 low`, `0 moderate`, `0 high`, `0 critical`) across 33 production dependencies after upgrading `react-router-dom` to `^7.18.7`.
