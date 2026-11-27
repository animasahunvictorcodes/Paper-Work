# Paper Work - Standard Process Contracts & Definition of Done

> Standard operating contracts for core user journeys, performance budgets, error recovery paths, and Mascot behaviors in Paper Work.

---

## 1. Production Definition of Done (P1)

Every feature, tool, and standard user process in Paper Work MUST satisfy the following checklist before it is considered production-ready:

1. **Dual Connectivity**: Works 100% reliably both online and offline (no external network dependencies or font CDNs).
2. **Responsive Matrix**: Fully functional across phone (320px–430px), tablet (768px–1024px), and desktop ($1024px–2560px$) viewports.
3. **Fluidity Budgets**: Adheres to frame budgets ($\le 50$ms input latency, $\le 5\%$ dropped frames during gestures, INP $\le 200$ms).
4. **Accessibility (WCAG 2.2 AA)**:
   - 44px minimum touch targets on mobile touch surfaces (32px on desktop pointer).
   - Full keyboard navigation (Tab/Shift+Tab/Enter/Space/Escape/Arrows).
   - Screen-reader progress announcements (`aria-live="polite"` / `aria-live="assertive"`).
   - High-contrast text ($\ge 4.5:1$ normal, $\ge 3:1$ UI boundaries and large text).
5. **UI State Contract**: Provides distinct Loading, Empty, Error, and Success states with an explicit recovery action.
6. **Data Integrity & Safety**:
   - Original file is never mutated; non-destructive edits in memory.
   - Undo/Redo supported for all reversible document operations.
   - Entry logged to the Changes panel with human-readable summary.
   - Every exported PDF is verified in-place by opening with PDF.js before user handover.
7. **Resilience & Bounds**: Gracefully handles bad/corrupt inputs, out-of-memory warnings, and low-end device limits (Lite mode).
8. **Automated Verification**: Covered by unit tests, touch emulation tests, and UI integrity audits.
9. **On-Brand Copy & Voice**: Adheres to the Personality Standard (dry, clear, helpful; serious mode on security/errors; no emojis).
10. **Documentation**: Documented in `docs/PROCESSES.md`, `docs/MOBILE_QA.md`, and the on-device self-test.

---

## 2. Standard Process Contracts (P2)

### 2.1 Process: Open File
- **Trigger**: Tap "Open PDF", drag-and-drop onto workspace, choose file from picker, or select sample document.
- **Steps**:
  1. User selects or drops file.
  2. Main thread validates MIME type (`application/pdf`, `image/*`) and file size.
  3. PDF array buffer sent to PDF.js worker; background skeleton renders immediately.
  4. Page 1 parsed, dimensions and rotation extracted, first canvas renders.
  5. Document title set in top bar; thumbnail generator starts in background idle time.
- **Success Criteria**: First page is visibly rendered and interactive; total page count displayed; undo history initialized.
- **Time Budget**:
  - Sample file: $\le 400$ms to first visible page.
  - 10 MB PDF: $\le 1200$ms to first visible page.
- **Failure Modes**:
  - Corrupt PDF / invalid header.
  - Password-protected PDF.
  - Memory allocation failure on giant documents.
- **Recovery Action**: Clear error card displayed: "What happened: Unable to parse document. Why: File is corrupted or incomplete. What to do: Select a valid PDF or try opening in Safe mode."
- **Automated Tests**: `src/__tests__/corpus_integration.test.ts`, `src/__tests__/editor.test.ts`.
- **Clip Reaction**: `file-opened` (Clip gives a brisk nod: "Document loaded. All on your device, zero uploads.").

---

### 2.2 Process: Render & Navigate
- **Trigger**: Scroll viewport, pinch-to-zoom, tap page thumbnail, or tap previous/next page pills.
- **Steps**:
  1. Viewport calculates visible page indices and virtual scale transform.
  2. High-DPI canvas rendered for current page; neighboring pages prefetched in idle time.
  3. Page pill updates with current page index (`Page X of Y`).
- **Success Criteria**: Page changes without flicker or white flash; zoom scale smoothly tracks pinch gesture.
- **Time Budget**: Page change visual response within $\le 100$ms; high-res paint complete within $\le 250$ms.
- **Failure Modes**: Heavy vector graphics causing canvas render timeout.
- **Recovery Action**: Degrade resolution to $1\times$ and retry with simplified rendering pipeline.
- **Automated Tests**: `src/__tests__/coordinates.test.ts`, `src/__tests__/round10_phase_m0.test.ts`.
- **Clip Reaction**: Ambient idle; silent during rapid scrolling.

---

### 2.3 Process: Organize Pages (Reorder, Rotate, Split, Merge, Delete)
- **Trigger**: Open Pages sheet, tap "Move Up", "Move Down", "Rotate", "Split", "Merge PDF", or "Delete".
- **Steps**:
  1. User interacts with page control.
  2. In-memory page order array, rotation map, or page deletion list is updated.
  3. FLIP animation slides thumbnail tiles into new layout.
  4. Changes entry logged; Undo button becomes active.
- **Success Criteria**: Page sequence or rotation immediately reflects change; undo returns exact previous state.
- **Time Budget**: UI re-layout within $\le 80$ms; no main thread lockup.
- **Failure Modes**: User attempts to delete all pages.
- **Recovery Action**: Prevent deletion of final page: "A document must contain at least one page."
- **Automated Tests**: `src/__tests__/round10_phase_m3.test.ts`, `src/__tests__/round7_size_fidelity.test.ts`.
- **Clip Reaction**: `page-reordered` ("Pages reorganized. Undo is always available.").

---

### 2.4 Process: Annotate (Ink, Shapes, Text Box, Sticky Note, Highlight)
- **Trigger**: Select "Annotate" tool, pick sub-tool (Pen, Highlighter, Rectangle, Circle, Text, Note), draw or tap canvas.
- **Steps**:
  1. Canvas enters annotation mode; single pointer events route directly to annotation canvas.
  2. Pointer move records strokes with rAF smoothing (or drag-creates shape bounding box).
  3. On pointer release, annotation committed to active page annotation state.
  4. Changes entry recorded with Undo/Redo capability.
- **Success Criteria**: Stroke follows finger with zero visible delay; handles appear around selected object.
- **Time Budget**: Touch response $\le 50$ms; stroke commit $\le 16$ms.
- **Failure Modes**: Palm touch detected or second finger pinch starts.
- **Recovery Action**: Palm rejection cancels stray single touches when multi-touch pinch starts.
- **Automated Tests**: `src/__tests__/phase3_annotate_edit.test.ts`, `src/__tests__/coordinates.test.ts`.
- **Clip Reaction**: "Annotation added. Tap it anytime to move or resize."

---

### 2.5 Process: Sign and Fill
- **Trigger**: Tap "Sign", draw signature or choose saved signature, tap canvas or tap "Place on document".
- **Steps**:
  1. Signature pad captures vector curves with smooth cubic Bezier interpolation.
  2. Signature converted to transparent SVG/PNG annotation object.
  3. Placed at tap coordinates or page center with 44px drag handles.
  4. Floating object toolbar displays Delete, Duplicate, and Resize controls.
- **Success Criteria**: Signature sharp at all zoom levels; draggable and resizable via touch handles.
- **Time Budget**: Placement feedback $\le 60$ms; pad stroke latency $\le 16$ms.
- **Failure Modes**: Signature pad closed without saving.
- **Recovery Action**: Retain draft stroke data until explicitly cleared with "Clear" button.
- **Automated Tests**: `src/__tests__/round10_phase_m3.test.ts`, `src/__tests__/editor.test.ts`.
- **Clip Reaction**: `signature-placed` ("Signed. Ready to export whenever you are.").

---

### 2.6 Process: Edit Text (In-Place Line Editing)
- **Trigger**: Select "Edit Text" tool, tap any text line on the page.
- **Steps**:
  1. PDF text content analyzed at touch coordinates using PDF.js text layer.
  2. Target text line selected with highlight bounding box; camera zooms comfortably.
  3. Text edit dialog/sheet opens with 16px input (preventing iOS zoom), pre-filled with text.
  4. User edits text and taps "Apply".
  5. Vector font text replacement rendered in-place; original text concealed via matching patch.
- **Success Criteria**: Clean typography replacement; matching font size and baseline position.
- **Time Budget**: Edit sheet open $\le 150$ms; preview update while typing $\le 16$ms.
- **Failure Modes**: Scanned document with no selectable text.
- **Recovery Action**: Suggest OCR: "This text appears to be part of an image. Run Scan & OCR to make it editable."
- **Automated Tests**: `src/__tests__/phase3_annotate_edit.test.ts`.
- **Clip Reaction**: "Text updated. Changes are saved non-destructively."

---

### 2.7 Process: Redact
- **Trigger**: Select "Redact" tool, drag redaction rectangle over sensitive data, or choose Smart Redact.
- **Steps**:
  1. User draws redaction box or chooses pattern (PII, SSN, email, phone).
  2. Redaction areas marked with terracotta outline preview.
  3. On export, deep vector scrub completely strips underlying text, paths, and images in redaction box.
  4. Solid opaque black box burned into page content stream.
- **Success Criteria**: Underlying text is 100% removed from PDF stream (not just covered with black box).
- **Time Budget**: Box placement $\le 50$ms; deep vector purge during export $\le 400$ms.
- **Failure Modes**: Attempting to redact non-vector flattened pixels.
- **Recovery Action**: Inform user that raster image pixels will be permanently masked with opaque black pixels.
- **Automated Tests**: `src/__tests__/bundle_b_smart_redact_compress.test.ts`, `src/__tests__/phase1_security_integrity.test.ts`.
- **Clip Reaction**: Serious mode active ("Permanent redaction. Text in these boxes will be completely purged upon export.").

---

### 2.8 Process: Compress
- **Trigger**: Select "Compress PDF" tool, choose compression preset (Extreme, Recommended, Less) or enter target size.
- **Steps**:
  1. PDF stream parsed; font duplicates, unused metadata, and orphan objects identified.
  2. Images re-encoded with quality/resolution scaling according to target.
  3. Pre-flight breakdown visualizes byte distribution (Images, Fonts, Content, Metadata).
  4. Compressed PDF generated and verified.
- **Success Criteria**: File size reduced with verified byte savings; output stays readable.
- **Time Budget**: Analysis breakdown $\le 300$ms; compression pass $\le 1500$ms for 5 MB document.
- **Failure Modes**: PDF is already maximally compressed.
- **Recovery Action**: Display honest breakdown: "This PDF is already highly compressed. Further reduction would cause significant image degradation."
- **Automated Tests**: `src/__tests__/bundle_b_smart_redact_compress.test.ts`.
- **Clip Reaction**: "Compressed. Saved X% without sending a byte over the wire."

---

### 2.9 Process: Convert (Image to PDF, PDF to Image, Text to PDF)
- **Trigger**: Choose conversion tool from launcher, or drop JPG/PNG/TXT files into workspace.
- **Steps**:
  1. Files validated; images decoded using browser canvas engine.
  2. For Image-to-PDF: Creates new PDF document; embeds images with original aspect ratios.
  3. For PDF-to-Image: Renders pages at selected DPI (150/300 DPI) and zips images.
- **Success Criteria**: Accurate dimensional mapping; high-fidelity output.
- **Time Budget**: $\le 400$ms per image page.
- **Failure Modes**: Giant high-megapixel phone photos exceeding canvas limits.
- **Recovery Action**: Downsample image long-edge to 2400px before embedding.
- **Automated Tests**: `src/__tests__/round11_phase_a.test.ts`, `src/__tests__/round11_phase_b.test.ts`.
- **Clip Reaction**: "Converted cleanly. No external software required."

---

### 2.10 Process: Scan & OCR
- **Trigger**: Tap "Scan Document" or "Run OCR" on an image or scanned PDF.
- **Steps**:
  1. Camera feed opened (or image selected); document corners detected.
  2. Perspective transform un-warps page into flat rectangular document.
  3. Adaptive thresholding and contrast enhancement applied.
  4. OCR worker extracts word boxes; creates invisible selectable text layer at exact coordinates.
- **Success Criteria**: Resulting PDF has selectable, searchable text aligned with the visual words.
- **Time Budget**: Perspective rectification $\le 200$ms; OCR processing $\le 1200$ms per page.
- **Failure Modes**: Camera permission denied or low-light blur.
- **Recovery Action**: Show manual image upload alternative and lighting tips.
- **Automated Tests**: `src/__tests__/bundle_a_scan_ocr.test.ts`.
- **Clip Reaction**: "Scanned and aligned. You can now search and copy text from this page."

---

### 2.11 Process: Export
- **Trigger**: Tap primary "Export" button in top bar or bottom context bar.
- **Steps**:
  1. Export modal displays file summary, page count, and editable file name.
  2. `pdfExporter` processes document in memory (fonts embedded once, annotations baked into PDF).
  3. In-place verification: Exported byte array is loaded into PDF.js to verify page count and validity.
  4. Result card displays final size, comparison to original, and action buttons.
- **Success Criteria**: Valid, uncorrupted PDF generated; byte size verified; post-export verification passes.
- **Time Budget**:
  - Small file (1–5 pages): $\le 600$ms.
  - Large file (100+ pages): $\le 2500$ms.
- **Failure Modes**: Verification failure (malformed PDF structure) or browser memory exhaustion.
- **Recovery Action**: Safe Mode export triggers automatically: downscales raster layers and retries.
- **Automated Tests**: `src/__tests__/round7_size_fidelity.test.ts`, `src/__tests__/coordinates.test.ts`.
- **Clip Reaction**: `export-success` ("DONE. Stamped, verified, and ready to save.").

---

### 2.12 Process: Rename
- **Trigger**: Tap file chip in mobile top bar, double-click chip on desktop, or select "Rename Document" in Quick Actions.
- **Steps**:
  1. Modal opens with 16px accessible input field, pre-selected text, and live `.pdf` preview.
  2. Input sanitizes illegal filesystem characters (`/ \ : * ? " < > |`).
  3. User presses Enter or taps "Save".
  4. Document filename state updates globally; changes reflected in top bar and export dialog.
- **Success Criteria**: Document name updated everywhere without losing unsaved changes.
- **Time Budget**: Dialog open $\le 80$ms; rename commit $\le 16$ms.
- **Failure Modes**: User enters empty string or reserved filesystem name.
- **Recovery Action**: Fall back to sanitized original filename or "document.pdf".
- **Automated Tests**: `src/__tests__/round10_phase_m3.test.ts`.
- **Clip Reaction**: "Renamed. It will save with this name."

---

### 2.13 Process: Download or Share
- **Trigger**: Tap "Save / Share PDF" on the export result card.
- **Steps**:
  1. Checks device capabilities (`navigator.canShare({ files })`).
  2. On mobile (iOS / Android), triggers native Web Share sheet within user gesture.
  3. If Web Share is unsupported or cancelled, falls back to direct browser blob download.
- **Success Criteria**: File opens in native iOS Files / Android share sheet or saves directly to Downloads.
- **Time Budget**: Action trigger $\le 50$ms from tap.
- **Failure Modes**: User cancels share sheet; browser blocks download.
- **Recovery Action**: "Save again" button remains active on export screen with direct download link.
- **Automated Tests**: `src/__tests__/round10_phase_m3.test.ts`.
- **Clip Reaction**: "Saved. Check your Downloads or Files app."

---

### 2.14 Process: Install (PWA)
- **Trigger**: Tap "Install App" button in Settings/More menu, or use browser install icon.
- **Steps**:
  1. On Android/Desktop: Listens to `beforeinstallprompt`, reveals Install button, triggers native prompt.
  2. On iOS: Displays step-by-step instruction sheet ("Tap Share, then Add to Home Screen").
  3. On successful install: `appinstalled` event caught, hides install buttons, updates diagnostics.
- **Success Criteria**: App launches in standalone window without browser URL bar; offline ready.
- **Time Budget**: Install prompt trigger $\le 100$ms.
- **Failure Modes**: Non-HTTPS context or missing service worker.
- **Recovery Action**: Diagnostics reports exact missing PWA requirement.
- **Automated Tests**: `src/__tests__/round10_phase_m0.test.ts`.
- **Clip Reaction**: `app-installed` ("Installed. Paper Work now lives on your home screen.").

---

### 2.15 Process: Offline Launch
- **Trigger**: Launch app while device is in Airplane mode or without network.
- **Steps**:
  1. Service Worker intercepts navigation request.
  2. Serves pre-cached `index.html` or `editor/index.html` instantly.
  3. App initializes without making any outbound network fetch.
  4. Subtle offline badge indicates offline-ready status in status bar.
- **Success Criteria**: Editor shell paints in under $\le 500$ms from cache; all offline tools fully operational.
- **Time Budget**: Cold start from cache $\le 600$ms.
- **Failure Modes**: Cache corrupted or cleared by OS storage pressure.
- **Recovery Action**: Clear outdated caches and reload on next connection.
- **Automated Tests**: `src/__tests__/phase1_security_integrity.test.ts`.
- **Clip Reaction**: "Offline and ready. Everything runs on your device anyway."

---

### 2.16 Process: Share-In (Web Share Target API)
- **Trigger**: User selects a PDF or image in another app and taps "Share -> Paper Work".
- **Steps**:
  1. OS posts multipart form data to `/editor` with `share-target=true`.
  2. Service Worker intercepts POST request, extracts files, and stores in CacheStorage.
  3. Broadcasts `SHARED_FILES_READY` to active clients and redirects (303) to `/editor?shared=true`.
  4. Editor receives files, converts images to PDF if needed, and opens document immediately.
- **Success Criteria**: Document shared from external app opens directly in editor without manual import.
- **Time Budget**: Handshake and document open $\le 800$ms.
- **Failure Modes**: Unsupported file MIME type or oversize payload.
- **Recovery Action**: Display alert: "Received unsupported file type. Please share a PDF or image."
- **Automated Tests**: Verified via unit & mock tests in service worker suite.
- **Clip Reaction**: `file-shared` ("File received from share. Opening now.").

---

### 2.17 Process: Settings & Storage
- **Trigger**: Tap "Settings" in top bar or bottom sheet.
- **Steps**:
  1. Displays Storage estimate (IndexedDB usage, autosave cache).
  2. Lists Device Tier (Auto, Standard, Lite) with manual toggle.
  3. Provides "Clear Local Data" button with confirmation.
- **Success Criteria**: Storage accurately measured; data wiped cleanly on user request.
- **Time Budget**: Storage calculation $\le 200$ms.
- **Failure Modes**: IndexedDB quota query denied.
- **Recovery Action**: Fall back to estimated cache sizes.
- **Automated Tests**: `src/__tests__/round10_phase_m0.test.ts`.
- **Clip Reaction**: "Your data stays yours. Clear it anytime."

---

### 2.18 Process: Error Recovery
- **Trigger**: Unhandled JS error, worker crash, or memory overflow.
- **Steps**:
  1. Error Boundary catches exception; prevents white-screen crash.
  2. Error classified into User Input, File Problem, Device Limit, or App Bug.
  3. Recovery card shows: "What happened, why, and what to do next" with a "Recover Session" button.
  4. Restore session loads last valid snapshot from IndexedDB autosave.
- **Success Criteria**: User never loses more than the last uncommitted stroke; clean app state restored.
- **Time Budget**: Error card display $\le 50$ms; session restoration $\le 500$ms.
- **Failure Modes**: Corrupt autosave state in storage.
- **Recovery Action**: "Start Fresh" button resets corrupted store and opens clean workspace.
- **Automated Tests**: `src/__tests__/phase1_security_integrity.test.ts`.
- **Clip Reaction**: Serious, calm, and supportive ("Something interrupted the operation. Your session has been restored.").
