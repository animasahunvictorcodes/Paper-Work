# Paper Work — Manual QA Test Runbook & Matrix
**Status**: Release Verification
**Document Version**: 1.1.0
**Target Viewports & Environments**: Desktop Safari, iOS Safari, Android Chrome, Adobe Acrobat Pro / Reader

---

## 1. Manual Verification Checklists

### Test M.1: Adobe Acrobat Pro / Reader Conformance (External Viewer Integrity)
*Purpose: Verify that exports produced by Paper Work render, print, and navigate identically in Adobe Acrobat.*
1. Open Paper Work at `https://paperwork.app/editor` (or local build).
2. Open a test PDF with rotated pages (Page 1: 0°, Page 2: 90°, Page 3: 180°, Page 4: 270°).
3. Add a rectangle annotation, a freehand signature, a tight text edit, and a page number on each rotated page.
4. Export the PDF ("Screen quality").
5. Open the exported PDF in **Adobe Acrobat Reader** or **Acrobat Pro**.
6. **Pass Criteria**:
   - Page rotations match the screen visual orientation.
   - Text edits sit cleanly on the baseline without clipping adjacent lines.
   - Annotations and signatures appear right-side up relative to the rotated page view.
   - Page numbers appear in the requested margin without overlap.
   - In Acrobat: File $\to$ Properties shows author/title metadata stripped (if redacted) or clean producer `Paper Work (Local In-Browser)`.

### Test M.2: iOS Safari 16+ & iPadOS Verification (Mobile WebKit Bounds)
*Purpose: Verify canvas memory limit enforcement and virtual keyboard sheet behavior on real Apple touch hardware.*
1. On an iPhone (iOS 16, 17, or 18) in Safari, navigate to `https://paperwork.app/editor`.
2. Upload a multi-page PDF (or tap "Try a sample").
3. Select the **Edit Text** tool.
4. Verify the bottom peek bar opens without covering >30% of the screen.
5. Tap on a text line to edit. The `TextEditModal` bottom sheet expands.
6. Tap the text area to trigger the software keyboard.
7. **Pass Criteria**:
   - The sheet smoothly docks directly above the virtual keyboard via `visualViewport` tracking (no jump behind the keyboard).
   - Zoom in/out via pinch-to-zoom on the PDF canvas works smoothly without rubber-banding page reloads.
   - Tapping Export invokes `navigator.share` (iOS native share sheet) with the suggested filename `${name}-edited.pdf`.

### Test M.3: Desktop Safari Storage Persistence & ITP Inactivity
*Purpose: Verify that Safari does not discard IndexedDB sessions unexpectedly.*
1. In macOS Safari (v17+), open Paper Work.
2. Load a 10-page document and make 3 edits.
3. Verify in Safari Web Inspector $\to$ Storage $\to$ IndexedDB that `paperwork_orig_...` and `paperwork_autosave_edits` records are present.
4. Verify that `navigator.storage.persisted()` returns `true` (persistent storage granted).
5. Reload the browser tab: verify that the "Restore previous session" toast appears with correct page count and annotations.

### Test M.4: Real Device Hardware Back Button & Swipe Navigation
*Purpose: Verify that Android system back button or iOS edge-swipe gestures close modals/sheets rather than navigating away from the editor.*
1. On an Android phone with Chrome, open a document and open the "Page Organizer" or "TextEditModal".
2. Tap the Android system Back button (or perform the back gesture).
3. **Pass Criteria**:
   - The active bottom sheet or organizer modal closes.
   - The document remains open in the editor (the browser does not navigate away to the previous site).

### Test M.5: Redaction Security Audit via `pdftotext` CLI
*Purpose: Rigorously verify that redacted text is completely eliminated from underlying binary streams.*
1. In Paper Work, open a document containing sensitive text (e.g. `CONFIDENTIAL_ACCOUNT_9942`).
2. Draw a redaction box over the sensitive text.
3. Export the PDF.
4. Run in terminal:
   ```bash
   pdftotext exported-edited.pdf - | grep "CONFIDENTIAL_ACCOUNT_9942"
   ```
5. **Pass Criteria**:
   - Command returns 0 results (empty grep match).
   - Opening the PDF in Acrobat and searching for `CONFIDENTIAL_ACCOUNT_9942` returns "Text not found".

### Test M.6: Top Bar Priority Collapse & OS Scaling / Browser Zoom Audit (P2.1, P2.9)
*Purpose: Verify that the top bar never clips the Export button at intermediate viewport widths (especially ~1310px), at 100%/125%/150% OS scaling, and at 200% browser zoom.*
1. Open the editor on desktop Chrome or Edge.
2. Open DevTools responsive device mode and test widths:
   - 1920px: All primary tool tabs show icon + label; view toggles, search, help, zoom, page nav, undo/redo visible.
   - 1536px: Tool tabs show active label; all controls visible.
   - 1440px: View toggles remain visible; tool tabs collapse to active-only label.
   - 1366px: View toggles collapse into More; search and help visible.
   - **1310px (Critical check)**: Tool tabs collapse to icon-only. Export button has >120px clearance. No clipping of "Export PDF" or button edges.
   - 1280px: Help collapses into More; zoom popover visible.
   - 1100px: Zoom collapses into More; page nav visible.
   - 1024px: Page nav collapses into More / bottom bar; Export button remains fully visible with minimum 96px width.
3. Set OS Display Scaling to 125% and 150%: repeat resize sweep; verify no horizontal overflow or clipped buttons.
4. Press `Ctrl +` until browser zoom reaches 200%: verify layout gracefully reflows into compact/mobile mode without clipping Export.

### Test M.7: Thumbnail Sidebar Card Overlap & Rapid Scrolling under 1,300+ Pages (P2.5)
*Purpose: Verify that the virtualizer never produces overlapping thumbnail cards and follows active page state.*
1. Load a 1,300+ page test PDF.
2. Open the left Thumbnails sidebar (`PanelLeft` button).
3. Cycle thumbnail sizes: S $\to$ M $\to$ L. Verify card heights update without overlapping.
4. Rapidly drag the scrollbar to Page 600, then Page 1300. Verify placeholder cards calculate proper height and render lazily on scroll stop.
5. With the viewport at Page 1, click "Jump to Page" (`Ctrl+G`) and enter `850`.
6. Verify:
   - Sidebar follows page navigation.
   - If user scrolls thumbnail list manually, auto-scroll pauses for 3 seconds.
   - A floating "Current page (p. 850)" pill appears when the active page is offscreen, clicking it immediately centers the active page thumbnail.

### Test M.8: Standard PDF Annotations Interoperability in External Viewers (Acrobat, Preview, Safari) (P3.3)
*Purpose: Verify that real PDF annotations exported with standard appearance streams render, print, and can be selected/commented in Apple Preview, Adobe Acrobat Reader, and Safari PDF viewer.*
1. In Paper Work, open a test PDF and add:
   - Yellow text highlight on a paragraph
   - Underline on a heading
   - Red freehand ink stroke (with pen smoothing)
   - Rectangle shape with border and semi-transparent fill
   - Sticky note with text "Review by Friday"
   - Text box with styled note
   - "APPROVED" preset stamp
2. Export the PDF **without** flattening (default "Standard Annotations").
3. Also export a second copy with "Flatten annotations into page" enabled.
4. Open the first unflattened PDF in **Apple Preview (macOS)**:
   - Verify highlights, underlines, rectangles, and sticky notes are visible.
   - Click the sticky note: verify Preview's native note popover opens with "Review by Friday".
   - Select the highlight: verify Preview's inspector allows changing annotation color or deleting it.
5. Open the unflattened PDF in **Adobe Acrobat Reader**:
   - Open the "Comments" panel (`Comments` tool).
   - Verify every annotation is listed in the comment hierarchy with timestamp and type.
   - Verify shapes and ink render crisp vector paths with `/AP` appearance streams.
6. Open the second flattened PDF in Acrobat / Preview:
   - Verify all markings render identically, but are non-interactive page content.

### Test M.9: Background Tab Battery Throttling & Visibility Lifecycle (P4.4)
*Purpose: Verify that minimizing the window or switching tabs completely suspends animation loops, eye-tracking, and render schedulers.*
1. Open the editor on desktop or mobile device.
2. Open Chrome Task Manager (`Shift + Esc`) and locate the Paper Work tab process (observe CPU usage: ~0.0% when idle).
3. Switch to another browser tab or minimize the browser window.
4. Keep the tab in the background for 60 seconds.
5. **Pass Criteria**:
   - Tab process CPU usage remains at exactly 0.0% (no CPU spikes or background timer wakeups).
   - In DevTools Performance panel: zero timer firings (`Timer Fired`) while `document.hidden` is `true`.
   - Switching back to the tab immediately resumes natural blinking and scheduler queue without state loss or UI freezes.

### Test M.10: cPanel Post-Deployment Smoke Test & Instant Rollback (P5.2)
*Purpose: Verify live deployment health on cPanel and validate one-step rollback from backup.*
1. Build and upload release package `paperwork-v1.1.0.zip` to cPanel document root.
2. Backup existing document root to `public_html_bak`.
3. Extract new release ZIP.
4. Execute smoke script:
   ```bash
   node scripts/smoke-test.mjs https://your-domain.com
   ```
5. **Pass Criteria**:
   - All 9 health checks pass (`✓ PASS`):
     - Landing page loads with pre-rendered SEO and `viewport-fit=cover`.
     - Editor shell returns HTTP 200.
     - Tool pages return pre-rendered HTML without client re-render flicker.
     - Nonexistent routes return genuine HTTP 404 with custom `404.html`.
     - `sitemap.xml` and `robots.txt` are accessible and valid.
     - Service worker (`sw.js`) and manifest (`manifest.json`) load without cache errors.
     - RFC 9116 `.well-known/security.txt` is served.
6. Verify rollback readiness:
   - Rename `public_html` to `public_html_test` and `public_html_bak` to `public_html`.
   - Reload browser: verify previous version serves immediately without downtime.
   - Restore `public_html` when verified.

### Test M.11: Smart Redact Pattern Detection on Real Phone & Adobe Acrobat Verification (Bundle B1)
*Purpose: Verify that pattern matches accurately blackout target text and that exported pages contain zero residual text in Adobe Acrobat.*
1. On iPhone or Android phone, open Paper Work and load a contract containing emails, phone numbers, and SSNs.
2. Open the Quick Actions sheet (or Redact tool) and tap **Smart Redact (Patterns)**.
3. Select preset "Email Addresses", verify match list displays detected emails.
4. Tap "Jump" on a match: verify canvas centers on the matched page.
5. Tap "Mark for Redaction" (padding 2pt). Verify redaction blackout boxes appear on canvas.
6. Export PDF. Open in Adobe Acrobat Reader.
7. Press `Ctrl+F` and search for the redacted email address.
8. **Pass Criteria**:
   - Search returns "No matches found".
   - Selecting text across the redacted region selects nothing (page is clean raster image).
   - Hidden layers (`OCProperties`) and XMP metadata stream are completely absent in Acrobat Document Properties.

### Test M.12: Target-Size Compress Downsampling & Flattening Prompt on Safari/Chrome (Bundle B2)
*Purpose: Verify space breakdown visualization, target size ladder execution, and honest flattening prompt.*
1. Load an image-heavy PDF (e.g. 8 MB).
2. Open Compress tool -> tap **Target Size Mode**.
3. Verify space breakdown bar accurately reflects image, font, and vector proportions.
4. Select preset "1 MB". Tap "Compress to Target Size".
5. Verify progress indicator updates smoothly without freezing UI.
6. Toggle "Sample Page Preview" between "Original" and "Compressed": verify 100% zoom comparison.
7. Set target size to an unreachable value without flattening (e.g. 50 KB on a vector text document).
8. **Pass Criteria**:
   - System presents honest warning: *"Best possible without flattening text: X MB. Allow flattening to go smaller (text becomes non-selectable image)?"*.
   - Output PDF opens cleanly in PDF.js and Safari without corruption.

### Test M.13: Clean Document Sanitizer & Verification of Stripped Metadata in Acrobat (Bundle B3)
*Purpose: Verify complete scrubbing of Info dictionary, XMP, attachments, JavaScript, and external links.*
1. Load a PDF containing metadata (Author, Title, Subject, Keywords), bookmarks, and external URL hyperlinks.
2. Open Quick Actions -> tap **Clean Document (Sanitize)**.
3. Verify checklist detects each item category with correct count.
4. Select "Producer Tag: Paper Work", check "External Website Links", and uncheck "All Annotations".
5. Tap "Sanitize & Download".
6. Open exported file in Adobe Acrobat Pro:
   - File -> Properties -> Description: verify Author, Subject, Keywords are wiped; Producer reads "Paper Work".
   - File -> Properties -> Additional Metadata (XMP): verify raw XMP packet is completely removed.
   - Hyperlinks in text are inert (clicking them does not navigate to external URLs).

### Test M.14: Multi-Page Document Scanner with Live Camera & Perspective Rectification (Bundle A1)
*Purpose: Verify multi-page document scanning, camera permissions, automatic corner detection, manual drag adjustment, enhancement filters, and multi-page batch compilation on iOS Safari and Android Chrome.*
1. On iPhone Safari or Android Chrome, navigate to `https://paperwork.app/editor`.
2. Tap the camera icon in the top toolbar or open Quick Actions -> **Scan Document (Camera)**.
3. Grant camera permission when prompted.
4. Point camera at a paper document on a contrasting surface (e.g. white sheet on a dark table).
5. Verify quadrilateral corner detection overlay highlights document edges with magnetic snap.
6. Tap **Capture Page**. The perspective rectification screen appears showing the 4 corner handles.
7. Drag a corner handle: verify smooth 60fps tracking with touch magnification loupe.
8. Cycle enhancement filters:
   - **B&W Adaptive**: verify crisp black ink on clean white background with shadows removed.
   - **Grayscale**: verify smooth 256-tone representation.
   - **Color**: verify balanced saturation and contrast.
   - **Original**: verify unenhanced capture.
9. Tap **Keep & Add Another Page**.
10. Capture a second page, apply filter, and tap **Finish & Open in Editor**.
11. **Pass Criteria**:
    - The editor opens a 2-page PDF document.
    - Page dimensions match standard aspect ratios (e.g. A4 / Letter portrait).
    - Canvas navigation between Page 1 and Page 2 is responsive and crisp.

### Test M.15: Self-Hosted Offline OCR & Searchable PDF in Adobe Acrobat / Apple Preview (Bundle A2 & A3)
*Purpose: Verify 100% on-device OCR text extraction, invisible text layer injection at exact coordinates, and native text selection in external PDF viewers.*
1. Load a scanned PDF or multi-page image document into Paper Work.
2. Open Quick Actions -> **Recognize Text (OCR)**.
3. Verify privacy notice: *"100% On-Device OCR: Text recognition executes entirely inside your browser. No files or images are sent to any server."*
4. Select scope: "All Pages (Pages 1 - N)". Tap **Start Optical Recognition**.
5. Observe progress indicator. Verify Abort/Cancel button cleanly terminates processing if clicked.
6. When complete, inspect the OCR results sheet/dialog:
   - Text viewer shows extracted text with confidence score badge (e.g. `92%`).
   - Tap **Copy Text**: verify text is copied to clipboard.
   - Tap **Download .txt**: verify text file downloads cleanly.
7. Tap **Make PDF Searchable**.
8. Export the resulting PDF.
9. Open the exported PDF in **Adobe Acrobat Reader** or **Apple Preview (macOS)**:
   - Select text directly over the scanned image: verify words highlight and can be copied.
   - Press `Ctrl+F` (or `Cmd+F` on macOS) and search for a word present in the scanned document.
   - Verify Acrobat/Preview highlights the exact word location on the page.
   - Paste copied text into a text editor: verify words match the visual document text without corruption.

### Test M.16: PDF Visual & Textual Diff Comparison in External Viewers (Bundle C1)
*Purpose: Verify side-by-side comparison, slider overlay diff, word-level text diff with deletions/additions, alignment across differing page counts, and export comparison report.*
1. In Paper Work, open an initial PDF document (e.g. Contract v1, 3 pages).
2. Open Toolbar -> More Tools -> **Compare PDFs** (or Quick Actions -> **Compare Documents**).
3. In the Compare modal, click **Choose Revised PDF** and upload an edited version (e.g. Contract v2, 4 pages with changed clause terms).
4. Switch between comparison view modes:
   - **Side by Side**: verify synchronous dual-pane scrolling and page alignment.
   - **Overlay Diff**: drag the diff slider handle left and right; verify pixel differences highlighted in magenta/cyan.
   - **Text Diff**: verify word-level additions highlighted in green (`+`) and deletions in red (`-`).
5. Verify differing page counts: page 4 shows "Added page in revised document".
6. Click **Export Diff Report**:
   - Verify downloaded report PDF contains metadata summary, change statistics, and annotated diff sheets.
   - Open report in Adobe Acrobat Reader: verify vector rendering, text crispness, and zero corruption.

### Test M.17: AcroForm Field Creation, Interactive Filling & Data Import/Export (Bundle C2)
*Purpose: Verify native interactive AcroForm field creation, form filling in Adobe Acrobat Reader and Apple Preview, and structured JSON/CSV data roundtripping.*
1. In Paper Work, open a non-interactive/flat application form PDF.
2. Open Toolbar -> More Tools -> **Make Fillable (Form Builder)**.
3. Add fields from the palette:
   - Add a **Text Field** for "Full Name" (set Required = true).
   - Add a **Checkbox** for "Agree to Terms".
   - Add a **Dropdown** for "Country" (options: "United States", "Canada", "United Kingdom").
   - Add a **Radio Group** for "Payment Method" (options: "Credit Card", "Wire Transfer").
4. Verify field inspector: edit name/key, default value, and required toggle.
5. Click **Apply Fields & Download Form**.
6. Open the resulting PDF in **Adobe Acrobat Reader** (Windows) and **Apple Preview** (macOS):
   - Verify purple/blue form field highlight bars appear.
   - Type "Jane Doe" into Full Name.
   - Check the Agree checkbox.
   - Select "Canada" from the Country dropdown.
   - Save the completed PDF from Acrobat.
7. In Paper Work Form Builder, open the "Data" tab and click **Export Form Data (JSON)** / **(CSV)**:
   - Verify exported JSON contains key-value pairs (`{ "fullName": "Jane Doe", "agreeTerms": true, "country": "Canada" }`).
   - Modify JSON values and click **Import Data**: verify fields populate with updated values.

### Test M.18: Bates Numbering & Legal Stamping with E-Discovery Index (Bundle C3)
*Purpose: Verify vector Bates numbering placement across 6 legal standard positions, zero padding, skip-cover filtering, legibility pill, and index CSV export.*
1. In Paper Work, load a 10-page legal discovery production document.
2. Open Toolbar -> More Tools -> **Bates Numbering** (or Quick Actions -> **Bates Stamping**).
3. Configure parameters:
   - Prefix: `CONF-LIT-`
   - Start Number: `1`
   - Digits (padding): `6` (preview displays `CONF-LIT-000001`)
   - Suffix: `-PROD`
   - Position: select **Bottom Right** (margin: 36pt).
   - Scope: select **Skip Cover Page (Pages 2-10)**.
   - Styling: select Font Size `10pt`, Opacity `100%`, Legibility Pill `White Background Pill`.
4. Inspect the live sample card: verify exact string format.
5. Click **Download Bates Index (CSV)**:
   - Verify CSV output contains columns `Page Number`, `Bates Number`, `File Name`, `Timestamp`.
   - Page 1 is unlisted or designated skipped; Page 2 maps to `CONF-LIT-000001-PROD`, Page 10 maps to `CONF-LIT-000009-PROD`.
6. Click **Apply Bates Stamping & Download PDF**.
7. Open the stamped PDF in Adobe Acrobat Pro:
   - Verify Page 1 has no stamp.
   - Verify Pages 2-10 have crisp vector text with white background pill preventing document text bleed.
   - Text is searchable via `Ctrl+F` in Acrobat.

### Test M.19: Password Protection, Encryption Handler & Permissions Challenge (Bundle C4)
*Purpose: Verify ISO 32000-1 /Encrypt dictionary generation, password verification prompt in Chrome/Safari/Acrobat, permission restrictions, and honest no-recovery notice.*
1. In Paper Work, open a sensitive financial report PDF.
2. Open Toolbar -> More Tools -> **Password Protect** (or Quick Actions -> **Protect with Password**).
3. Type a strong user password (`P@perW0rk2026!`). Verify entropy meter indicates "Strong".
4. Re-type password in Confirm field.
5. In Permissions options:
   - Toggle "Allow Printing" = OFF.
   - Toggle "Allow Copying Text & Images" = OFF.
   - Toggle "Allow Annotations" = ON.
6. Observe honest privacy statement: *"Paper Work uses standard client-side PDF encryption. If you lose or forget this password, there is NO recovery backdoor because no data is sent to any server."*
7. Click **Encrypt & Download PDF**.
8. Open the encrypted PDF in **Google Chrome**:
   - Chrome displays native password modal: *"This document is password protected. Please enter a password."*
   - Enter incorrect password: Chrome displays "Incorrect password".
   - Enter `P@perW0rk2026!`: document unlocks and displays immediately.
9. Open the encrypted PDF in **Adobe Acrobat Pro**:
   - Acrobat prompts for password; unlock it.
   - File -> Properties -> Security:
     - Printing: Not Allowed.
     - Content Copying: Not Allowed.
     - Commenting/Annotation: Allowed.
     - Security Method: Password Security.

### Test M.20: PWA Web Share Target & Mobile Share Sheet (Bundle D1)
*Purpose: Verify that sharing a PDF from native iOS Files or Android Files directly opens Paper Work editor with the document pre-loaded.*
1. Install Paper Work as a PWA on an Android or iOS device (or ChromeOS / Windows).
2. Open the device's native Files app or email client.
3. Long-press any PDF document and tap **Share**.
4. In the system share sheet, select **Paper Work**.
5. Verify the Service Worker intercepts the POST request, caches the file in CacheStorage (`paperwork-shared-files`), and redirects to `/editor?shared=true`.
6. **Pass Criteria**:
   - The editor loads and renders the shared PDF immediately without manual file selection.
   - The temporary cache entry is purged upon retrieval.

### Test M.21: PWA Install Prompt Flow & Offline Air-Gap Mode (Bundle D1)
*Purpose: Verify that install prompt only displays after 2 exports and that offline air-gapped operation functions with zero network egress.*
1. In a clean browser session (incognito or cleared storage), visit `https://paperwork.app`.
2. Verify NO install banner appears on first visit.
3. Open a sample PDF and export it (Export count = 1). Verify NO install banner appears.
4. Edit the PDF and export it again (Export count = 2).
5. Verify gentle PWA install banner appears at the bottom with message *"Work offline with zero app store installs"*.
6. Tap "Not Now" (dismiss): verify banner dismisses and does not reappear for 7 days.
7. Turn on **Airplane Mode** (sever all Wi-Fi and cellular connections).
8. Refresh `/editor`:
   - Verify offline badge appears: `[Offline Mode • Files stay on device]`.
   - Verify full editing, signing, annotations, redactions, and export operate seamlessly with zero errors.

### Test M.22: Privacy-First Recent Files & 7-Day Auto-Purge / One-Click Wipe (Bundle D2)
*Purpose: Verify that recent files are OFF by default, store records only upon opt-in, auto-purge after 7 days, and offer one-click permanent wipe.*
1. Open Paper Work and open Toolbar -> More Tools -> **Recent Files & Storage**.
2. Verify "Remember recent files" switch is **OFF by default**.
3. Open 2 PDF files: verify Recent Files list remains completely empty.
4. Toggle "Remember recent files" to **ON**.
5. Open a document named `Quarterly_Report.pdf`.
6. Open Recent Files modal:
   - Verify `Quarterly_Report.pdf` appears with correct page count, byte size, and timestamp.
   - Click **Clear All History**: verify list clears immediately with zero traces.
7. Toggle switch back to **OFF**: verify all records and storage keys are wiped from IndexedDB.

### Test M.23: In-Session Version History Rollback & Storage Quota Warning (Bundle D2)
*Purpose: Verify in-session rollback to previous edits and storage quota visualization.*
1. In the editor, open a multi-page document.
2. Open Recent Files & Storage -> switch to **Version History** tab.
3. Enable in-session version tracking.
4. Perform document modifications:
   - Rotate Page 1 by 90 degrees.
   - Delete Page 2.
5. Open Version History tab: verify entries for each modification are listed with timestamps.
6. Click **Revert** on the original state checkpoint:
   - Verify canvas instantly reloads the unrotated, undeleted original PDF.
   - Toast confirms: *"Reverted to: Opened document"*.
7. Switch to **Storage Quota** tab:
   - Verify progress bar accurately indicates browser storage usage and quota.

### Test M.24: Multi-Language Switcher & Arabic Right-to-Left (RTL) Layout (Bundle D3)
*Purpose: Verify that all 10 supported languages render correct terminology and Arabic sets HTML dir="rtl" without layout breakage.*
1. Scroll to the footer on the landing page or editor.
2. Click the Language Picker (`Globe` icon).
3. Select **Español**:
   - Verify UI updates to Spanish ("Exportar PDF", "Herramientas", "Permanece en tu dispositivo").
4. Select **Deutsch**:
   - Verify UI updates to German ("PDF exportieren", "Werkzeuge", "Bleibt auf Ihrem Gerät").
5. Select **日本語**:
   - Verify UI updates to Japanese ("PDFを出力", "デバイス内で完結").
6. Select **العربية (Arabic)**:
   - Verify `<html dir="rtl" lang="ar">` is set on the document element.
   - Verify navigation bars, text blocks, badges, and action buttons flip right-to-left.
   - Verify no horizontal overflow or clipped text occurs in RTL mode.
7. Refresh page: verify language selection persists in `localStorage`.

### Test M.25: Trust & Compliance Page Audit (/privacy, /terms, /security-model, /faq) (Bundle D3)
*Purpose: Verify that all trust and legal pages adhere to the UI integrity standard with no horizontal scroll or truncated copy.*
1. Navigate to `https://paperwork.app/privacy`:
   - Verify sections covering 100% Client-Side Processing, Camera/OCR Sandbox, 7-Day Auto-Purge, and Zero Network Egress.
2. Navigate to `https://paperwork.app/security-model`:
   - Verify architecture diagram, active network interceptor explanation, CSP rules, and developer verification steps.
3. Navigate to `https://paperwork.app/faq`:
   - Click each FAQ accordion item: verify smooth expansion with Clip mascot reactions.
4. Navigate to `https://paperwork.app/terms`:
   - Verify terms of use and liability limitations.
5. Test all 4 pages on mobile viewport (320px width): verify zero horizontal scrolling and readable typography.
