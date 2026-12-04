# Paper Work — Project Architecture (Updated Phase 2)

## 1. System Overview & Tech Stack
- **Frontend**: React 18 (`react@18.3.1`), TypeScript (`5.6.3`), Tailwind CSS (`3.4.15`), React Router v7 (`react-router-dom@7.18.7`), Zustand (`zustand@5.0.1`).
- **PDF & Document Engines**:
  - `pdf-lib@1.17.1` (PDF assembly, vector edits, AcroForms, Bates stamping, PDF 2.0 AES-256 `R=6` & RC4-128 encryption/decryption).
  - `pdfjs-dist@4.10.38` (Web Worker PDF parsing, text extraction, page rendering).
  - `src/workers/pdfProcessor.worker.ts` + `src/services/pdfWorkerClient.ts` (Dedicated ES Web Worker for AES-256 encryption, vector decryption, compact PDF optimization, and `OffscreenCanvas` image recompression with `Transferable` `ArrayBuffer`s and `AbortSignal` cancellation).
  - `jszip@3.10.1`, `idb-keyval@6.2.1`.
- **Build & Prerendering**: Vite (`5.4.11`, `worker: { format: 'es' }`), `lightningcss`, SSR static prerendering (`scripts/prerender.mjs` generating 30 marketing/tool routes + 4 app shells), Service Worker precache injection (`scripts/inject-sw-precache.mjs`).

## 2. Module Dependency Map

```
index.html / main.tsx (SW registration + ReactDOM hydrate/render)
  └─ App.tsx (MascotProvider, CustomCursor, ErrorBoundary, Routes via react-router-dom v7)
       ├─ Marketing Pages (LandingPage, ToolPage, FaqPage, PrivacyPage, ...)
       ├─ Clip 2.0 Companion (src/clip/)
       └─ EditorPage.tsx / PhoneShell.tsx (lazy chunk)
            ├─ store/editorStore.ts (Zustand state + bounded undo/redo)
            ├─ services/pdfRenderer.ts (PDF.js worker + BoundedLRUCache)
            ├─ services/pdfExporter.ts ──► services/pdfWorkerClient.ts ──► workers/pdfProcessor.worker.ts
            ├─ services/passwordProtectService.ts (AES-256 R=6, RC4-128, vector unlock) ──┘
            ├─ services/documentScanner.ts (Sobel corner detect + integral-image Clean B&W)
            └─ services/autosave.ts (IndexedDB drafts via idb-keyval)
```

## 3. Document Import, Processing & Export Pipeline
1. **Import**: `FileValidator` checks `%PDF-` magic bytes, rejects SVG uploads, and enforces image bounds (`16M px`, `50 MB`). Encrypted PDFs are retained in `pendingEncryptedFileRef` while `UnlockModal` prompts for the password.
2. **Unlock**: `passwordProtectService.unlockPdfDetailed()` authenticates via `pdfjs-dist`, decrypts PDF objects/streams directly in `pdfProcessor.worker.ts` (`mode: 'vector'`), strips `/Encrypt`, and preserves selectable text, images, rotation, links, and metadata (with safe raster fallback for unsupported structures).
3. **Export**: `PdfExporter.exportPdf()` assembles pages, rasterizes redacted pages (scrubbing `OpenAction`, `AA`, `JavaScript`, `OCProperties`, `Metadata`, `EmbeddedFiles`), offloads compact optimization to `pdfProcessor.worker.ts`, and verifies output via `pdfjs-dist`.

## 4. Offline & Privacy Architecture
- **Zero-Egress**: Strict CSP (`default-src 'self'`, `connect-src 'self' blob:`, `worker-src 'self' blob:`).
- **Offline**: `public/sw.js` (`paperwork-v1.1.1`) precaches 242–243 assets including `pdfProcessor.worker` and `pdf.worker`.
