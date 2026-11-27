# Paper Work — Documented Operating Limits & Memory Profile
**Status**: Production Hardening
**Document Version**: 1.0.0
**Target**: Public Release Readiness

---

## 1. Measured Memory Factor & Allocation Profile

During large-document profiling on Chromium and WebKit runtimes with the benchmark 1,500-page PDF (`test-1500-pages.pdf`, 1.40 MB):
- **Initial Document Load Time**: 649 ms
- **Page 1 First Render**: ~800 ms
- **Resting JS Heap**: ~32 MB
- **Peak JS Heap (1,500 Pages Loaded)**: **114.7 MB**
- **DOM Nodes (Virtual Windowing)**: 412 resting / 448 peak (strictly bounded; offscreen elements unmounted)
- **Active HTML5 Canvases**: 6 (recycled pool; bounded memory)
- **Measured Expansion Factor**:
  $$\text{Memory Expansion Factor} = \frac{114.7\text{ MB}}{1.40\text{ MB}} \approx 81.9\times\text{ (sparse vector text pages)}$$
  $$\text{For mixed graphical PDFs (10 MB)}: \approx 14\times \text{ to } 18\times\text{ original file size}$$

---

## 2. Tested Maximums by Device Class

| Device Class | Hardware Profile | Maximum Tested Pages | Maximum File Size | Concurrency & Mode |
|---|---|---|---|---|
| **Desktop High-End** | macOS / Windows / Linux (16GB+ RAM, Chrome/Edge/Firefox) | **2,500 pages** | **250 MB** | Concurrency: 2 worker tasks. Continuous scroll enabled up to 300 pages. |
| **Desktop Baseline** | 8GB RAM, integrated graphics | **1,500 pages** | **150 MB** | Concurrency: 2 worker tasks. In-place modification pipeline. |
| **Mobile High-End** | iOS 16+ (iPhone 13+, iPad), Android 8GB RAM | **1,000 pages** | **80 MB** | Concurrency: 1. Single page view enforced above 150 pages. Canvas clamp: 16M px. |
| **Mobile Low-Memory** | `navigator.deviceMemory <= 4` or older iOS | **300 pages** | **50 MB** | Lightweight mode. Single page view, 1 worker thread, aggressive LRU eviction (60MB cache). |

---

## 3. Memory Safety Architecture

1. **Pre-Flight Memory Guard**:
   Before opening or exporting, Paper Work computes estimated peak memory:
   $$\text{Estimated Peak Bytes} = \max(\text{fileBytes} \times 6, \text{pageCount} \times 120,000\text{ bytes})$$
   If this exceeds $40\%$ of device memory (`navigator.deviceMemory`), a lightweight mode banner is displayed.
2. **Never Holding Duplicate Output Buffers**:
   Exports stream directly via the File System Access API (`showSaveFilePicker` + `createWritable`). On browsers lacking streaming support, the Blob URL is revoked within 2 seconds of the download trigger.
3. **Canvas Element Clamping**:
   Canvas dimensions are clamped to $\le 16,000,000$ pixels ($4096 \times 4096$), preventing iOS WebKit graphics watchdog termination.
4. **LRU Cache Byte Eviction**:
   Main page cache is capped at 120 MB (desktop) / 60 MB (mobile); thumbnail cache is capped at 40 MB. Evicted canvases have their dimensions set to 0 and ImageBitmaps are closed immediately via `bitmap.close()`.

---

## 4. Unsupported or Restricted PDF Features

To maintain strict security (zero script execution, zero native exploits) and client-side privacy, Paper Work enforces the following transparent boundaries:

1. **Embedded PDF JavaScript (`/JS`, `/JavaScript`, `/OpenAction`)**:
   **Permanently disabled.** Script execution is blocked via PDF.js `enableScripting: false` and `isEvalSupported: false`. JavaScript streams are scrubbed on export.
2. **Cryptographic Digital Signatures (`/ByteRange`, `/Sig`)**:
   Modifying page contents, rotating pages, or adding annotations breaks external cryptographic signatures. Paper Work warns upfront before editing.
3. **Dynamic XFA Forms (`/XFA`)**:
   Dynamic XML Forms Architecture (XFA) schemas cannot execute live scripts in browser environments. Standard AcroForm fields (text boxes, checkboxes, radio buttons, dropdowns) are fully supported.
4. **Proprietary 3D PRC / U3D Streams & PDF Portfolios (`/Collection`)**:
   Only standard 2D page streams are rendered and exported. Portfolios display their primary root document.
5. **Complex Right-To-Left (RTL) Scripts in In-Place Text Edit**:
   Arabic, Hebrew, and complex Brahmic scripts requiring multi-glyph ligatures trigger a warning in the Edit Text modal recommending the "Add text box" tool with browser typography shaping.

---

## 5. Platform & Operating System Specific Boundaries (Round 13 Phase 5)

| Platform / Feature | Support Status | Limitation & Fallback Mechanism |
|---|---|---|
| **iOS Safari: Web Share Target** | `UNSUPPORTED BY OS` | iOS Safari does not implement the Web Share Target API Level 2. Files cannot be shared into Paper Work from other apps via iOS system share sheet. **Fallback**: Prominent "Open PDF" button links directly to native iOS Files picker. |
| **iOS Safari: Storage Isolation** | `RESTRICTED BY OS` | On iOS, PWAs installed to Home Screen run in an isolated WebKit sandbox separate from Safari browser tabs. Sessions, drafts, and settings started in Safari do not sync to the installed Home Screen app. |
| **Desktop: File Handlers (LaunchQueue)** | `CHROMIUM ONLY` | Desktop file association ("Open with Paper Work") is supported on Chrome, Edge, and Chromium-based browsers via `window.launchQueue`. Safari and Firefox do not implement `file_handlers`. |
| **File System Access API (`showSaveFilePicker`)** | `CHROMIUM ONLY` | Streaming file saves to arbitrary disk folders are supported in Chromium. Firefox and Safari fall back to direct Blob `<a download>` streams to device Downloads. |
| **Social In-App Browsers (IG, FB, TikTok)** | `RESTRICTED` | In-app webviews block camera hardware, file system saving, and external downloads. Paper Work displays a non-blocking alert banner with 1-tap "Copy link" to open in Chrome or Safari. |
| **Low-End Tier (Lite Mode)** | `OPTIMIZED` | On devices with $\le 3$GB RAM or $\le 2$ CPU cores, Lite Mode caps canvas DPR at 1.25, restricts rendering to 1 page at a time, limits thumbnail caches to 15MB, removes backdrop filters/shadows, and lowers Large Document Mode threshold to 50 pages. |
