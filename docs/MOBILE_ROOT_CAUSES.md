# Paper Work - Mobile Root Causes & Defect Evidence (Requirement 1.4)

> Detailed technical analysis of every failing or sub-optimal mobile interaction: exact symptom observed, root cause identified, architectural fix applied, and code/test evidence.

---

## 1. Mascot (Clip) Drag Failure & Off-Screen Drift

- **Symptom**: On mobile devices, dragging the Mascot companion (Clip) was erratic or unresponsive; Clip could be dragged outside the visible viewport or beneath the bottom navigation bar; releasing a drag occasionally triggered the Mascot Quick Actions menu.
- **Root Cause**:
  1. The drag handler lacked standard `setPointerCapture(pointerId)`, causing pointer events to be lost when the user's finger moved rapidly outside the avatar element bounds.
  2. The position was unconstrained by safe-area insets or UI bars, allowing Clip to become occluded behind the top bar or bottom navigation sheet.
  3. No drag distance threshold was applied: any tap release after minor finger jitter was treated as a drag, or conversely, a drag release fired a click event opening the menu.
  4. Missing edge-docking logic left Clip floating in the center of the viewport, obstructing document reading.
- **Fix Applied**:
  - Implemented explicit pointer capture in `PhoneClipAvatar.tsx`.
  - Added an 8px drag threshold (`dragRef.current.hasMoved`): releases under 8px open Quick Actions; releases over 8px commit a drag and suppress the click event.
  - Implemented automatic snap-to-edge calculation on pointer up:
    - If `curX < (window.innerWidth - 56) / 2`, snaps to **Left Edge** (`12px`).
    - Otherwise, snaps to **Right Edge** (`window.innerWidth - 68px`).
  - Clamped vertical position safely within `[56, window.innerHeight - 120]`.
  - Added smooth CSS transition (`transition: isDragging ? 'none' : 'left 0.25s cubic-bezier(0.2, 0.8, 0.2, 1), top 0.25s ease-out'`) and `localStorage` position persistence.
- **Evidence**:
  - Implementation: `src/components/phone/PhoneClipAvatar.tsx` (Lines 102–135).
  - Test Suite: `src/__tests__/round10_mobile_mascot_flicker.test.ts`.

---

## 2. Inability to Rename Documents on Mobile

- **Symptom**: Mobile users had no mechanism to rename their document prior to export, leaving all saved files with either the original name or generic defaults.
- **Root Cause**:
  - The document title was rendered as a static, read-only text container in `PhoneTopBar.tsx`. Desktop double-click and F2 keyboard shortcuts were inaccessible on touchscreens.
- **Fix Applied**:
  - Added an accessible edit pencil button (`<Edit2 />`) directly on the file chip in `PhoneTopBar.tsx`.
  - Created an accessible mobile dialog with a 16px input (preventing iOS Safari viewport zooming), autofocus, text selection, and Save/Cancel buttons meeting the 44px touch target standard.
  - Added "Rename Document" to the mobile Quick Actions bottom sheet palette (`PhoneQuickActionsSheet.tsx`).
- **Evidence**:
  - Implementation: `src/components/phone/PhoneTopBar.tsx` (Lines 55–148), `src/components/phone/PhoneQuickActionsSheet.tsx` (Lines 45–78).
  - Test Suite: `src/__tests__/round10_phase_m3.test.ts`.

---

## 3. Viewport Panning Swallowing Object Placement & Handle Touches

- **Symptom**: Tapping the canvas to place a signature, text box, or shape frequently failed; attempting to resize or drag an annotation was swallowed by viewport canvas panning.
- **Root Cause**:
  - In `PhoneCanvasViewport.tsx`, the single-pointer down handler unconditionally captured pointer events for canvas pan manipulation (`singlePointerStartRef.current = { x, y }`), preventing pointer events from propagating to child elements in `AnnotationLayer.tsx`.
- **Fix Applied**:
  - Added interactive element inspection in `PhoneCanvasViewport.tsx`:
    ```typescript
    const isInteractive = Boolean(
      targetEl?.closest('[data-annotation="true"], [data-handle="true"], [data-interactive="true"], button, input, textarea, select, [contenteditable="true"]')
    );
    ```
  - When `isInteractive` is true, the viewport yields pointer capture and skips single-finger canvas panning (`singlePointerStartRef.current = null`), allowing annotations and transform handles to receive full pointer streams.
  - Implemented direct tap-to-place logic: when `pendingSignature` is active, tapping the canvas directly normalizes coordinates and places the signature annotation at the tap position.
- **Evidence**:
  - Implementation: `src/components/phone/PhoneCanvasViewport.tsx` (Lines 110–165), `src/components/editor/AnnotationLayer.tsx` (Lines 85–160).
  - Test Suite: `src/__tests__/round10_phase_m3.test.ts`, `src/__tests__/phase3_annotate_edit.test.ts`.

---

## 4. Unreliable Page Reordering & Organization on Touch

- **Symptom**: Dragging page thumbnails to reorder pages was laggy, erratic, or impossible on low-end mobile devices and Safari iOS.
- **Root Cause**:
  - The thumbnail organizer relied on desktop HTML5 Drag and Drop events (`dragstart`, `dragover`, `drop`), which are poorly supported or completely absent in mobile WebKit and mobile Chrome.
- **Fix Applied**:
  - Enhanced `PhonePagesSheet.tsx` with dedicated, touch-first action buttons directly on every page card:
    - **Move Up** (`<ArrowUp />`): Moves the page one position earlier.
    - **Move Down** (`<ArrowDown />`): Moves the page one position later.
    - **Rotate 90°** (`<RotateCw />`): Rotates the individual page.
    - **Delete Page** (`<Trash2 />`): Deletes page with an immediate Undo toast notification.
  - Added global "Rotate All", "Merge PDF", and "Split" controls in the top sheet action bar.
- **Evidence**:
  - Implementation: `src/components/phone/PhonePagesSheet.tsx` (Lines 120–245).
  - Test Suite: `src/__tests__/round10_phase_m3.test.ts`.

---

## 5. Mobile Export Blocked by Asynchronous Share / Popup Blockers

- **Symptom**: Exporting on iPhone Safari frequently failed silently or resulted in blocked download warnings; calling `navigator.share` after PDF compilation threw a `NotAllowedError`.
- **Root Cause**:
  - Browsers enforce a strict security policy: `navigator.share` and programmatic blob downloads must be triggered by an active user gesture (transient activation). Because PDF generation involves asynchronous WebAssembly/worker compilation that takes 400ms–2000ms, the initial tap gesture token expires before export completes.
- **Fix Applied**:
  - Restructured `ExportModal.tsx`: after the PDF is verified in memory, the user is presented with a clear Export Result screen with a primary **"Save / Share PDF"** button.
  - Tapping this button invokes `navigator.share({ files: [file] })` synchronously within the fresh tap gesture, opening the native iOS Files / Android share sheet with 100% reliability.
- **Evidence**:
  - Implementation: `src/components/editor/ExportModal.tsx` (Lines 210–260), `src/services/pdfExporter.ts` (Lines 365–385).
  - Test Suite: `src/__tests__/round10_phase_m3.test.ts`.

---

## 6. PWA Web Share Target & Offline Launching Failures

- **Symptom**: Sharing PDFs or photos into Paper Work from external apps failed or showed 404; launching the app in Airplane mode failed to display the editor.
- **Root Cause**:
  - The Service Worker lacked POST request interception for `/editor` with multipart form data (Web Share Target Level 2).
  - The caching manifest did not pre-cache all required lazy chunks, workers, and fonts for immediate offline execution.
- **Fix Applied**:
  - In `public/sw.js`: added POST interceptor for `/editor` and `/editor/` matching `share_target`. Extracted incoming files into CacheStorage `paperwork-shared-files`, broadcasted `SHARED_FILES_READY` to active window clients, and redirected (HTTP 303) to `/editor?shared=true`.
  - In `src/pages/EditorPage.tsx`: added file listeners on mount, on `visibilitychange`, and on message events to ingest shared files immediately.
  - Enhanced offline navigation handler to serve pre-cached `editor/index.html` on failed network navigations.
- **Evidence**:
  - Implementation: `public/sw.js` (Lines 42–130), `src/pages/EditorPage.tsx` (Lines 128–175).
  - Test Suite: `src/__tests__/phase1_security_integrity.test.ts`.

---

## 7. Heavy Monospace Typography Causing Truncation & Visual Fatigue

- **Symptom**: Buttons, tabs, and status pills truncated on narrow mobile screens (320px–390px); interface felt sterile like a terminal rather than an intuitive creative document tool.
- **Root Cause**:
  - Monospace characters occupy uniform 0.6em character cells, consuming ~35% more horizontal width than proportional typefaces for identical words.
  - 630 instances of `font-mono` were scattered across UI chrome elements.
- **Fix Applied**:
  - Implemented two-family proportional typography system: self-hosted `Inter Variable` (UI and body) and `Bricolage Grotesque Variable` (headings and stamp badges).
  - Monospace was strictly restricted to 4 sanctioned technical cases (keycaps, regex inputs, diagnostics, docs code).
  - Replaced fixed widths with fluid rem units and `tabular-nums` for counters and page numbers.
- **Evidence**:
  - Implementation: `docs/TYPE_AUDIT.md`, `scripts/check-type-system.mjs`, `public/fonts/fonts.css`.
  - Quality Gate: `npm run check:type` (68 authorized monospace occurrences, 0 violations).

---

## 8. Placing & Moving Objects on Touchscreens (Phase 2.1)

- **Symptom**: Tapping to place a signature, text box, or shape lacked visual feedback; resizing small annotations failed due to missed touch targets; two-finger pinch to resize was unsupported; moving objects near screen edges couldn't scroll the canvas; contextual action bar occluded annotations near the top edge.
- **Root Cause**:
  - Transform handles were hardcoded to 8px–10px (`w-2.5 h-2.5`), failing the 44px WCAG touch target guideline.
  - No touch tracking existed for multi-pointer pinch gestures on individual annotations.
  - Canvas edge proximity did not trigger automated viewport panning.
  - The floating annotation toolbar was statically positioned above the bounding box, disappearing off-screen or covering the object when `y < 0.12`.
- **Fix Applied**:
  - Expanded touch hit envelopes on all 8 resize handles to $\ge 44$px (`min-h-[44px] min-w-[44px]`) while preserving sleek 8px visible handles.
  - Implemented ghost preview box tracking pointer coordinates during tap-to-place for signatures and shapes.
  - Added multi-touch pinch-to-resize gesture tracking in `AnnotationLayer.tsx` using two simultaneous pointer streams with center-point anchoring.
  - Added viewport edge auto-panning with hysteresis (triggers at 35px from edge, stops outside 50px).
  - Implemented collision-aware toolbar positioning that dynamically flips below the object when `primarySelectedAnno.y < 0.12`.
- **Evidence**:
  - Implementation: `src/components/editor/AnnotationLayer.tsx` (Lines 110–280), `src/components/editor/SignaturePad.tsx`.
  - Test Suite: `src/__tests__/round13_phase2_mobile_functions.test.ts` (Tests 1–6).

---

## 9. Mobile Text Editing & Freehand Annotation Inaccuracies (Phase 2.2)

- **Symptom**: Clicking a text line on mobile opened an edit modal without centering the active line; virtual keyboards obscured active text inputs; iOS Safari automatically zoomed into inputs causing disorienting layout shifts; freehand drawing suffered from accidental palm touches and jagged strokes.
- **Root Cause**:
  - Input font size was `text-sm` (14px); iOS Safari enforces auto-zoom on `<input>` and `<textarea>` elements with `font-size < 16px`.
  - Modals lacked awareness of `window.visualViewport` resize/scroll events caused by software keyboards.
  - Stroke handlers accepted every touch event irrespective of contact surface area or palm contact radius.
- **Fix Applied**:
  - Enforced `16px` font size (`text-base md:text-sm` / `text-base md:text-xs`) on all mobile text inputs, textareas, and selects.
  - Added smooth auto-scroll to center selected text lines on mobile viewports ($< 768$px) in `PageCanvas.tsx`.
  - Added `visualViewport` dynamic bottom padding in `TextEditModal.tsx` so active fields remain above the virtual keyboard.
  - Implemented palm rejection in `AnnotationLayer.tsx`: filtered pointer events where touch radius or contact width $> 24$px.
  - Added 2px minimum distance threshold and Catmull-Rom stroke smoothing for freehand pen and highlighter paths.
- **Evidence**:
  - Implementation: `src/components/editor/TextEditModal.tsx` (Lines 80–120), `src/components/editor/PageCanvas.tsx` (Lines 140–165), `src/components/editor/AnnotationLayer.tsx` (Lines 180–230).
  - Test Suite: `src/__tests__/round13_phase2_mobile_functions.test.ts` (Tests 7–10).

---

## 10. Page Organization, Deletion & Split Usability on Touch (Phase 2.3)

- **Symptom**: Page reordering in the grid organizer was cumbersome on touchscreens without accessible tap targets; deleting pages had no immediate undo recovery toast; split page range inputs gave no immediate feedback.
- **Root Cause**:
  - `PageGridOrganizer.tsx` was optimized for pointer drag-and-drop, lacking dedicated sequential reorder buttons.
  - Deletions lacked an integrated transient Undo action toast.
  - Split range input had no real-time parser to show live preview chips or validate invalid page ranges before submission.
- **Fix Applied**:
  - Added accessible Move Earlier (`<ChevronLeft />`) and Move Later (`<ChevronRight />`) buttons on each page card in `PageGridOrganizer.tsx`.
  - Implemented instant Undo toast on single and batch page deletions with full history rollback.
  - Implemented real-time range validation with parsed preview chips (`p.1, p.2, p.3, p.5`) and 16px input font in `OrganizePanel.tsx`.
- **Evidence**:
  - Implementation: `src/components/editor/PageGridOrganizer.tsx` (Lines 95–160), `src/components/editor/OrganizePanel.tsx` (Lines 110–170).
  - Test Suite: `src/__tests__/round13_phase2_mobile_functions.test.ts` (Tests 11–13).

---

## 11. Clip Mascot Draggable Edge-Snapping & Feedback (Phase 2.4)

- **Symptom**: Dragging Clip mascot was laggy, lacked clear carried state feedback, and left Clip floating randomly over page text when dropped.
- **Root Cause**:
  - `MobileClipCompanion.tsx` did not establish pointer capture on drag initiation.
  - Missing background dimming overlay made dragging feel ungrounded.
  - Lack of spring physics or edge-docking logic allowed Clip to cover document contents.
- **Fix Applied**:
  - Implemented `setPointerCapture` with 5px initiation deadband in `MobileClipCompanion.tsx`.
  - Added background dimming overlay (`bg-black/20 backdrop-blur-xs`) during active drag.
  - Added dynamic tilt/dangle rotation angle (`rotate(${dangleAngle}deg)`) and curious carried expression while dragged.
  - Clamped vertical movement to safe band between 56px and `window.innerHeight - 110px`.
  - Implemented release spring animation snapping Clip to the nearest horizontal screen edge (12px or `window.innerWidth - 68px`) with `cubic-bezier(0.175, 0.885, 0.32, 1.275)`.
- **Evidence**:
  - Implementation: `src/components/phone/MobileClipCompanion.tsx` (Lines 110–220), `src/components/mascot/useClipDraggable.ts` (Lines 60–100).
  - Test Suite: `src/__tests__/round13_phase2_mobile_functions.test.ts` (Tests 14–16).

---

## 12. In-App Browser Upload / Download / Camera Blockage (Phase 3.4)

- **Symptom**: Users opening Paper Work from links inside social media apps (Facebook, Instagram, TikTok, Snapchat, Line, WeChat) suffered from blocked downloads, non-responsive camera access, or blocked file pickers.
- **Root Cause**:
  - Social webviews restrict external file download intents, `showSaveFilePicker`, and Web Share Level 2 capabilities to prevent navigation out of their apps.
- **Fix Applied**:
  - Added user-agent detection in `BrowserFeatureDetector` / `detectInAppBrowser` identifying common social webviews.
  - Built `InAppBrowserBanner.tsx` rendering an accessible, non-intrusive banner with a 1-tap "Copy link" button and toast guidance to open in Chrome or Safari.
- **Evidence**:
  - Implementation: `src/services/browserCapabilities.ts`, `src/components/common/InAppBrowserBanner.tsx`.
  - Test Suite: `src/__tests__/round13_phase3_files.test.ts` (Tests 9–13).

---

## 13. Platform-Specific Export & Download Failures on Touch Devices (Phase 3.2)

- **Symptom**: On iPhone Safari, standard file downloads occasionally failed or opened raw binary tabs without saving to iOS Files; on Android, calling Web Share unexpectedly prompted for app selection instead of directly saving to Downloads.
- **Root Cause**:
  - iOS Safari prioritizes the native system Share Sheet for file persistence ("Save to Files"), whereas Android Chrome prioritizes direct Blob downloads to the `Downloads` directory. Relying on a single uniform method caused cross-platform friction.
- **Fix Applied**:
  - Implemented platform order of preference in `PdfExporter.saveExportedBytes`:
    - iPhone (tab and installed): Web Share with File first (exposes "Save to Files"), with fallback download and destination guidance.
    - Android (tab and installed): Direct Blob download to device Downloads folder first, then Share.
    - Desktop: File System Access save picker where supported, with direct download fallback.
  - Provided three distinct, user-gesture-driven buttons on the export result card (Save, Share, Open in Tab) so the user is always in control and gesture tokens are fresh.
- **Evidence**:
  - Implementation: `src/services/pdfExporter.ts`, `src/components/editor/ExportModal.tsx`.
  - Test Suite: `src/__tests__/round13_phase3_files.test.ts` (Tests 14–17).

---

## 14. Document Renaming & Forbidden Character Failures (Phase 3.1)

- **Symptom**: Renaming a document on mobile or desktop with punctuation (e.g. `Invoice: 2026/11`) or Windows reserved names (e.g. `CON.pdf`) caused silent download failures or truncated exports.
- **Root Cause**:
  - Operating systems and web browsers reject filenames containing `/`, `\`, `:`, `*`, `?`, `"`, `<`, `>`, `|`, control characters, or reserved device names (`CON`, `PRN`, `AUX`, `NUL`, etc.).
- **Fix Applied**:
  - Created `sanitizeFileName` utility that strips forbidden characters, trims dots and spaces, collapses whitespace, ensures `.pdf` extension, caps length at 120 characters, appends `-document` to reserved device names, and provides explicit reasons to the user.
  - Integrated into mobile rename sheet (16px input with live preview), desktop chip double-click and F2 shortcut, Recent Files row renaming, and ExportModal file name field.
- **Evidence**:
  - Implementation: `src/utils/sanitizeFileName.ts`, `src/components/phone/PhoneTopBar.tsx`, `src/components/editor/EditorToolbar.tsx`, `src/components/editor/ExportModal.tsx`, `src/components/editor/RecentFilesModal.tsx`.
  - Test Suite: `src/__tests__/round13_phase3_files.test.ts` (Tests 1–8).

---

## 15. PWA Install Discovery & Platform Discrepancies (Phase 4.1 & 4.4)

- **Symptom**: Android users experienced abrupt or poorly timed install prompts; iPhone users could not discover how to install the app because iOS Safari provides no `beforeinstallprompt` API; users running the installed PWA continued to see redundant install buttons.
- **Root Cause**:
  - Safari and Chromium have fundamentally divergent PWA installation architectures. Chromium provides programmatic `beforeinstallprompt` control, whereas iOS Safari strictly requires user initiation via the native Share Sheet ("Add to Home Screen").
  - Lack of unified `display-mode: standalone` tracking resulted in install triggers remaining visible to already-installed users.
- **Fix Applied**:
  - Built unified install status engine in `pwaShareService.ts`: accurately detects `installed` (`(display-mode: standalone)` and `navigator.standalone`), `can-install` (captured deferred prompt), and `browser-only`.
  - Added calm, persistent install entry in `SettingsModal.tsx` (General tab) and `PhoneTopBar.tsx` (App Menu), completely hidden when already running in standalone mode.
  - On Chromium/Android: Tapping "Install" invokes native `deferredPrompt.prompt()`.
  - On iOS/Safari: Tapping opens an illustrated step-by-step guidance sheet detailing *Share > Add to Home Screen*.
- **Evidence**:
  - Implementation: `src/services/pwaShareService.ts`, `src/components/common/PwaInstallBanner.tsx`, `src/components/editor/SettingsModal.tsx`, `src/components/phone/PhoneTopBar.tsx`.
  - Test Suite: `src/__tests__/round13_phase4_install_offline_share.test.ts` (Section 4.4).

---

## 16. Web Share Target Level 2 Protocol & Ephemeral Cache Handoff (Phase 4.5)

- **Symptom**: Sharing PDFs or images into Paper Work from Android's system share sheet resulted in 404/405 routing errors, or lost shared files when opening the editor in a new window.
- **Root Cause**:
  - The Service Worker lacked a dedicated POST handler for `/share-target`, causing Apache/SPA routing to reject the incoming multipart form payload.
  - Client windows cold-starting cannot directly receive raw `File` objects through standard `postMessage` before React finishes hydration.
- **Fix Applied**:
  - Upgraded `public/sw.js` with an interceptor for `POST /share-target`.
  - Service worker parses multipart `formData`, extracts incoming files, generates a unique `shareId`, and stores raw files in an ephemeral `paperwork-shared-files` CacheStorage bucket with rich metadata headers (`X-Share-Id`, `X-File-Name`, `Content-Type`).
  - Worker issues an HTTP 303 redirect to `/editor?shared=<shareId>` and focuses/notifies existing client windows if open.
  - In `EditorPage.tsx`, on-mount listener extracts the shared files, announces *"Received N file(s)"*, automatically routes to the appropriate workflow (single PDF opens, multiple PDFs offer merge, images convert to PDF), and deletes the cached temporary files immediately for privacy.
- **Evidence**:
  - Implementation: `public/sw.js`, `src/services/pwaShareService.ts`, `src/pages/EditorPage.tsx`.
  - Test Suite: `src/__tests__/round13_phase4_install_offline_share.test.ts` (Section 4.5).

---

## 17. Incomplete Offline Precache & Airplane Mode Failures (Phase 4.2 & 4.3)

- **Symptom**: Launching Paper Work in Airplane Mode or on flaky networks caused blank white screens or failed worker compilation when attempting to load PDF.js web workers or custom fonts.
- **Root Cause**:
  - Static precache lists written manually in `sw.js` inevitably drifted from Vite's content-hashed chunk filenames (`EditorPage-[hash].js`, `index-[hash].css`, etc.), leaving essential lazy chunks un-cached.
- **Fix Applied**:
  - Built automated build-time precache generator `scripts/inject-sw-precache.mjs` integrated into `scripts/prerender.mjs`.
  - Scans `dist/` post-build, collects all hashed JS/CSS assets, WebAssembly binaries, PDF.js web workers, self-hosted fonts, standard CMaps, app icons, and HTML shells, injecting the complete deterministic list into `dist/sw.js`.
  - Configured navigation fallback in `sw.js` to serve cached `/editor` shell for all HTML routes when offline.
  - Added "Offline Readiness" checklist and "Make everything available offline" action in `SettingsModal.tsx` (Storage tab).
- **Evidence**:
  - Implementation: `scripts/inject-sw-precache.mjs`, `scripts/prerender.mjs`, `public/sw.js`, `src/components/editor/SettingsModal.tsx`.
  - Test Suite: `src/__tests__/round13_phase4_install_offline_share.test.ts` (Sections 4.2 & 4.3).


