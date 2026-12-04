# Paper Work — Future Recommendations (Post-Phase 2)

## 1. CI & Infrastructure
1. **Run Firefox E2E in CI (`TEST-001`)**: Execute `npm run test:phase2` in a CI runner with `playwright install firefox` (`firefox-1572+`) to complete 3-engine automated coverage (Chromium, WebKit, Firefox).
2. **Adobe Acrobat / PDFium Cross-Reader Spot Check**: Periodically validate generated `V=5, R=6` encrypted PDFs against desktop Adobe Acrobat Reader and Chrome PDFium alongside `pdfjs-dist`.

## 2. Architecture & Performance
1. **Full `targetDoc.save()` Offloading**: Move initial multi-page `PDFDocument.copyPages` + `save()` assembly into `pdfProcessor.worker.ts` for 500+ page merges to further reduce main-thread frame time.
2. **Encrypted `/ObjStm` Direct Unpacking**: Add `/ObjStm` stream parser support in `unlockPdfVectorDirect()` if users encounter third-party encrypted PDFs that wrap page/catalog objects inside encrypted object streams (currently handled safely via `raster-fallback`).

## 3. Product & SEO
1. **Secondary Label Polish**: Convert remaining `uppercase tracking-wider` secondary labels in `DiagnosticsPage.tsx` and `EditorPage.tsx` to sentence case.
2. **Google Search Console Indexing**: Submit `sitemap.xml` for `https://paper-work.indianibhoi.workers.dev/` and monitor coverage.
