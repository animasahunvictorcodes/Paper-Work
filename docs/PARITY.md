# Paper Work — Functional Parity Matrix

This matrix tracks **Paper Work's** client-side tool coverage against practical local PDF studio needs. Every tool runs 100% in the browser with zero uploads, no watermarks, no daily limits, and no accounts.

> **Honest Status Key**
> - **Parity**: Feature works locally at full practical quality matching the Round 16 target scope.
> - **Basic**: Works locally with clearly stated fidelity or structural limits.
> - **Different**: Accomplishes the goal using a different local-safe mechanism.
> - **Not feasible**: Cannot be reliably certified or run locally in a browser.
> - **Out of scope**: Explicitly excluded for this product release.

*Baseline speed column is populated from `bench/run-benchmarks.mjs` on this machine (Node/host tier; browser CPU-throttle tiers measured separately in Phase 0/5).*

---

## Organize

| Tool | Status | Current Local Approach | Known Differences / Gaps | Existing Tests | Measured Speed (Baseline) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Merge** | Parity | `pdf-lib` `copyPages` behind `PdfEngine` interface; multi-file drag/drop + per-file page ranges + image inputs via `imageToPdf.ts`. | Optional per-file bookmarks and form-field collision prefixing deferred. | `editor.test.ts`, `round16_parity_upgrades.test.ts`, `phase0_engine_contract.test.ts`, `phase1_organize_optimize.test.ts` | `merge_2x20p`: p50 `32.2 ms` / p95 `53.7 ms` |
| **Split** | Parity | Inline lazy quick-flow `/split-pdf` (`SplitQuickFlow.tsx`) with custom ranges, every-N pages, single pages, and ZIP bundling, plus editor `OrganizePanel`. | Bookmark split and approx-max-size split deferred. | `round13_phase2_mobile_functions.test.ts`, `phase1_organize_optimize.test.ts` | `split_200p_to_single`: p50 `371.0 ms` / p95 `444.2 ms` |
| **Remove pages** | Parity | Inline lazy quick-flow `/delete-pdf-pages` (`OrganizeQuickFlows.tsx`) with range/odd/even/all presets + editor multi-select delete. | Visual grid lives inside full editor (`Open in editor`). | `editor.test.ts`, `phase1_organize_optimize.test.ts` | Verified in Phase 1 |
| **Extract pages** | Parity | Inline lazy quick-flow `/extract-pdf-pages` (`OrganizeQuickFlows.tsx`) with range/odd/even/all presets + editor range extract. | Visual grid lives inside full editor (`Open in editor`). | `round16_parity_upgrades.test.ts`, `phase1_organize_optimize.test.ts` | Verified in Phase 1 |
| **Organize** | Parity | `PageThumbnails`, `PageGridOrganizer`, reorder, rotate, delete, duplicate, insert blank (`pageAnalysisService.ts`), add pages from another PDF. | Inline quick-flow page `/organize-pdf` hands off directly to full editor. | `editor.test.ts`, `round16_parity_upgrades.test.ts` | `delete_10p_from_1332p`: p50 `581.8 ms` / p95 `658.9 ms` |
| **Rotate** | Parity | Inline lazy quick-flow `/rotate-pdf` (`OrganizeQuickFlows.tsx`: 90/180/270°, all/odd/even/range) + editor rotation. | None for core rotation. | `coordinates.test.ts`, `phase1_organize_optimize.test.ts` | `rotate_1332p`: p50 `566.0 ms` / p95 `592.5 ms` |
| **Crop** | Basic | Inline lazy quick-flow `/crop-pdf` (`OrganizeQuickFlows.tsx`: % margins, all/odd/even/range, warning) + interactive 8-handle `CropOverlay` / `CropPanel` with live visual trim. | Default mode is non-destructive (`/CropBox` still keeps hidden content inside file). Permanent rasterized crop mode optional/future. | `round16_parity_upgrades.test.ts`, `phase1_organize_optimize.test.ts` | Verified in Phase 1 |
| **Page numbers** | Basic | Inline lazy quick-flow `/add-page-numbers` (`OrganizeQuickFlows.tsx`: position, start #, skip first page) + editor `StampsPanel` / `BatesNumberingModal.tsx` with collision guard. | Custom font picker lives in full editor. | `round11_phase_c.test.ts`, `phase1_organize_optimize.test.ts` | Verified in Phase 1 |
| **Flatten** | Parity | Inline lazy quick-flow `/flatten-pdf` (`OrganizeQuickFlows.tsx`) + `pdfExporter.ts` (`flattenAnnotations: true`). | Bakes forms/annotations into page content cleanly. | `round16_parity_upgrades.test.ts`, `phase0_engine_contract.test.ts` | Verified in Phase 1 |
| **Repair** | Basic | Inline lazy quick-flow `/repair-pdf` (`OrganizeQuickFlows.tsx`) + `PdfUtilitiesModal.tsx` tolerant `PDFDocument.load(..., { ignoreEncryption: true })` re-save. | Full cross-reference salvage report and render-to-images fallback deferred. | `corpus_integration.test.ts`, `phase1_organize_optimize.test.ts` | Verified in Phase 1 |

---

## Optimize

| Tool | Status | Current Local Approach | Known Differences / Gaps | Existing Tests | Measured Speed (Baseline) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Compress** | Basic | Inline lazy quick-flow `/compress-pdf` (`CompressQuickFlow.tsx`: Low/Recommended/Extreme levels, batch multi-file ZIP with savings) + `pdfProcessor.worker.ts` + `targetCompressService.ts`. | 8-bit Flate image downsampling & dedupe remain basic (`objectStreams` + OffscreenCanvas JPEG recompression). | `round7_size_fidelity.test.ts` | `optimize_save_30p_images`: p50 `79.0 ms` / p95 `206.5 ms` |
| **OCR (Searchable PDF)** | Basic | `offlineOcrService.ts` + `searchablePdfService.ts` + `OcrModal.tsx` (in-browser template OCR + invisible text layer). | Template matcher is Latin-only and lower accuracy on complex/skewed scans than Tesseract WASM. | `bundle_a_scan_ocr.test.ts` | Verified in unit tests |
| **Scan to PDF** | Basic | `documentScanner.ts` + `DocumentScannerModal.tsx` (camera capture, perspective quad correction, filters). | Requires HTTPS/secure context and camera permission; gallery fallback works offline. | `bundle_a_scan_ocr.test.ts` | Verified in unit tests |

---

## Convert to PDF

| Tool | Status | Current Local Approach | Known Differences / Gaps | Existing Tests | Measured Speed (Baseline) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Images to PDF** | Parity | Inline lazy quick-flow `/image-to-pdf` (`ImagesToPdfQuickFlow.tsx`: JPG, PNG, WebP, GIF first frame, BMP; reorder, fit/A4/Letter, margin, quality, single PDF or ZIP). | HEIC depends on native browser decoding. | `round16_parity_upgrades.test.ts` | Verified in Phase 2 |
| **Word (.docx) to PDF** | Basic | `convertToPdfService.ts` (`convertDocxToPdf`) + `/txt-to-pdf` lazy quick-flow: headings, paragraphs, bold/list hints, tables, fidelity report. | Legacy `.doc` rejected ("Save as .docx first"). Inline images, SmartArt, charts, equations, comments, and footnotes flagged in fidelity report. | `phase2_convert_to_pdf.test.ts` | Verified in Phase 2 |
| **CSV to PDF** | Basic | `convertToPdfService.ts` (`convertCsvToPdf`) + `/txt-to-pdf` lazy quick-flow: landscape paginated table, gridlines, repeated header row. | `.xlsx`/`.xls` multi-sheet parser and embedded charts/images deferred. | `phase2_convert_to_pdf.test.ts` | Verified in Phase 2 |
| **PowerPoint (.pptx) to PDF** | Out of scope (deferred) | Not built in this round. | `.pptx` slide layout rendering deferred; PDF-to-`.pptx` (Basic) is available. | N/A | N/A |
| **HTML / Markdown / Text to PDF** | Basic | `convertToPdfService.ts` + `/txt-to-pdf` lazy quick-flow: sandboxed HTML (strips scripts/iframes/styles), Markdown headings/lists/code, plain text with selectable PDF output. | External images/CSS positioning omitted; zero URL fetching. | `phase2_convert_to_pdf.test.ts` | Verified in Phase 2 |

---

## Convert from PDF

| Tool | Status | Current Local Approach | Known Differences / Gaps | Existing Tests | Measured Speed (Baseline) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **PDF to JPG / PNG** | Parity | Inline lazy quick-flow `/pdf-to-image` (`PdfToImageQuickFlow.tsx`: PNG/JPG, 72/150/300 DPI, ZIP) + editor `ConvertPanel.tsx`. | Background color option lives inside full editor. | `editor.test.ts` | Verified in Phase 3 |
| **PDF to Text / Markdown / HTML** | Basic | `convertFromPdfService.ts` + inline lazy quick-flow `/pdf-to-text` (`PdfToTextQuickFlow.tsx`: reading-order `.txt`, `.md` headings, escaped `.html`, scanned-page OCR notice). | Complex multi-column layouts may read out of order. | `phase3_convert_from_pdf.test.ts` | Verified in Phase 3 |
| **PDF to Word (.docx)** | Basic | `docxExporter.ts` + `/pdf-to-text` lazy quick-flow with scanned-page OCR notice & fidelity warning. | Layout differs from PDF; best for editable text reflow. | `round16_parity_upgrades.test.ts`, `phase3_convert_from_pdf.test.ts` | Verified in Phase 3 |
| **PDF to Excel (.xlsx / .csv)** | Basic | `docxExporter.ts` (`buildColumnAlignedCsv`) via `/pdf-to-text` quick-flow (`csv` output). | Multi-sheet `.xlsx` writer and heuristic table region detection deferred; emits column-aligned CSV. | `round16_parity_upgrades.test.ts`, `phase3_convert_from_pdf.test.ts` | Verified in Phase 3 |
| **PDF to PowerPoint (.pptx)** | Basic | `convertFromPdfService.ts` (`generateBasicPptxBytes`): one full-bleed PNG slide per page + extracted text in speaker notes. | Non-editable slide visuals (page image); labeled Basic. | `phase3_convert_from_pdf.test.ts` | Verified in Phase 3 |
| **PDF to PDF/A** | Not feasible | N/A | Cannot reliably certify ISO PDF/A conformance locally in the browser; intentionally not offered or claimed. | N/A | N/A |

---

## Edit and Sign

| Tool | Status | Current Local Approach | Known Differences / Gaps | Existing Tests | Measured Speed (Baseline) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Edit PDF (text + objects)** | Parity | `PageCanvas.tsx`, `AnnotationLayer.tsx`, `EditTextPanel.tsx`, `AnnotatePanel.tsx`, `pdfExporter.ts` (`/AP` streams, Bezier circle, arrows, ink, highlights, stamps, sticky notes). | Interactive URL/page links tool and dedicated standalone whiteout button can be added on top of existing redaction/rect tools. | `phase3_annotate_edit.test.ts`, `round16_parity_upgrades.test.ts` | Verified in unit tests |
| **Fill and sign** | Parity | `SignaturePad.tsx` (draw/type/upload, initials, check/cross/dot, optional IndexedDB persistence off by default), `FormBuilderModal.tsx`, AcroForm fill. | Visual signature only — **not** a certificate-based digital signature. | `editor.test.ts`, `round16_parity_upgrades.test.ts` | Verified in unit tests |
| **Watermark** | Parity | Inline lazy quick-flow `/watermark-pdf` (`WatermarkQuickFlow.tsx`: text, opacity, angle, size, all/odd/even/range) + editor `StampsPanel.tsx` / `pdfExporter.ts`. | Tiled & image watermark live inside full editor (`Open in editor`). | `editor.test.ts`, `phase4_edit_sign_security.test.ts` | Verified in Phase 4 |
| **Redact & Smart Redact** | Parity | `RedactPanel.tsx`, `SmartRedactModal.tsx`, `smartRedactService.ts` + rasterization & post-export verification. | Serious mode copy strictly enforced. | `phase1_security_integrity.test.ts` | Verified in unit tests |
| **Compare PDFs** | Parity | `ComparePdfModal.tsx` + `comparePdfService.ts` (text diff, visual heatmap, slider overlay, audit report export). | Verified on real multi-page PDFs. | `bundle_c_pro_tools.test.ts` | Verified in unit tests |
| **Protect & Unlock** | Parity (Web Crypto AES-256) | Inline lazy quick-flows `/protect-pdf` & `/unlock-pdf` (`SecurityQuickFlows.tsx`) + `passwordProtectService.ts` (AES-256 R=6 & RC4-128 encrypt + vector-preserving unlock in `pdfProcessor.worker.ts`). | Self-hosted `qpdf` WASM is not installed; native Web Crypto AES-256 R=6 passes full encrypt/unlock round-trip tests. | `bundle_c_pro_tools.test.ts`, `phase4_edit_sign_security.test.ts` | Verified in Phase 4 |
| **Metadata & clean-up** | Parity | `documentSanitizer.ts` + `CleanDocumentModal.tsx` (audit & strip XMP, Info, JS, hidden layers, attachments, annotations, bookmarks, thumbnails, links, title/author editor). | Verified in Phase 4 tests. | `phase1_security_integrity.test.ts`, `phase4_edit_sign_security.test.ts` | Verified in Phase 4 |

---

## Explicitly Out of Scope

| Feature | Status | Reason |
| :--- | :--- | :--- |
| Accounts / login | Out of scope | Zero-account local product. |
| Cloud storage import (Drive/Dropbox) | Out of scope | Requires third-party network access & OAuth. |
| Share links | Out of scope | Requires server upload & hosting. |
| Request-signature workflows | Out of scope | Requires backend mail/identity infrastructure. |
| External AI / cloud LLM | Out of scope | Violates zero-egress privacy contract. |
| Machine translation | Out of scope | Requires external APIs or huge model weights. |
| Workflow automation | Out of scope | Deferred. |
| URL-to-PDF | Out of scope | Browsers block cross-origin site fetching without a server proxy. |
| Certificate-based digital signatures (PKI/LTV) | Out of scope | Requires X.509 certificate chains / timestamp authorities. |
| PDF/A certification | Not feasible | Cannot certify ISO conformance locally without full validator suite. |
