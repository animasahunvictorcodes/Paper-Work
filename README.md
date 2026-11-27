# Paper Work - Private, In-Browser PDF Studio

Paper Work is a web-based PDF editor with a pre-rendered marketing site and a unified client-side editor application.

Everything runs entirely in the browser using WebAssembly and HTML5 Canvas. No documents are ever uploaded to a server, no user accounts are required, and the application functions offline.

## Core Features
1. **Page Organizer:** Thumbnail grid with drag-and-drop reordering, 90° rotations, duplication, deletion, multi-file merging, range splitting, and page cropping.
2. **Annotation Studio:** Freehand draw, highlighter, text placement, geometric shapes (rectangle, line, arrow), image stamping, and undo/redo.
3. **Sign & Fill:** Draw signatures, type cursive styling, upload signature photos, save across session, and add date and initials stamps.
4. **Text Correction:** Detects existing text lines from the PDF.js layer, overlays matched whiteout masking, and redraws typography.
5. **Watermark & Page Numbers:** Text or image watermarks with angle and opacity control. Page numbering with custom positions and offsets.
6. **True Redaction:** Burns redaction rectangles permanently into canvas pixels on export, flattening sensitive pages so underlying text cannot be selected or recovered.
7. **Smart Compression:** Light, Balanced, and Strong presets with live before-and-after byte reporting and percentage saved.
8. **Format Conversion:** Convert JPG, PNG, and WebP images to PDF with A4, Letter, and margin controls. Export PDF pages to high-resolution PNG or JPG with multi-page ZIP downloads.
9. **Password Unlock:** Local client-side decryption of encrypted PDFs with clean password prompts.

## Supported Browser Matrix & Platform Requirements (Requirement P4.2)

Paper Work is built on standard web platform primitives (WebAssembly, HTML5 Canvas, Web Workers, IndexedDB). It is actively tested and supported on:

| Platform | Supported Browsers | Minimum Version | Notes & Hardware Protections |
|---|---|---|---|
| **Desktop Windows / macOS / Linux** | **Google Chrome** | Latest 2 versions | Full feature set, File System Access API support |
| **Desktop Windows / macOS / Linux** | **Microsoft Edge** | Latest 2 versions | Full feature set, Chromium engine parity |
| **Desktop Windows / macOS / Linux** | **Mozilla Firefox** | Latest 2 versions | Full feature set; fallback from FSAA to standard download |
| **Desktop macOS** | **Apple Safari** | Latest 2 versions (v17+) | Full feature set; persistent storage requested on load |
| **Mobile iOS / iPadOS** | **Apple Safari** | **iOS 16.0+** | Single-canvas clamping ($\le 16\text{M}$ px) to prevent WebKit OOM; visualViewport-aware sheets |
| **Mobile Android** | **Google Chrome** | Latest 2 versions | Hardware back button closes sheets via history state; memory-aware render concurrency |

### Feature Detection & Fallback Strategy
At application startup, `BrowserFeatureDetector` validates environmental capabilities:
- **WebAssembly (`wasm`)**: Required for parsing and rasterization. If absent, user is notified that the browser cannot execute local PDF operations.
- **Web Workers**: Required for off-main-thread search and rendering.
- **IndexedDB**: Crash-safe two-phase autosave. If unavailable (e.g. strict private browsing), session persists safely in memory with an informative status chip.
- **OffscreenCanvas & createImageBitmap**: Used when available for accelerated rendering; gracefully falls back to main-thread DOM Canvas and Image elements on older engines.
- **Web Locks API**: Multi-tab execution coordination; falls back to `BroadcastChannel` in `tabSync.ts`.
- **Canvas Dimensions**: iOS Safari imposes a hard memory ceiling (~16 million pixels). All canvas allocations in `pdfRenderer.ts` are automatically scaled and clamped via `clampFactor = Math.sqrt(16_000_000 / (w * h))` to prevent browser tab termination.

## Tested & Supported Limits (Large Documents)
- **Desktop (Chrome, Firefox, Safari, Edge):**
  - **Tested capacity:** Up to 1,500 pages and 100MB file size tested and stable.
  - First-page render under 3 seconds; continuous scrolling with virtualized windowing and LRU byte-bounded caching.
- **Mobile (iOS Safari / Android Chrome):**
  - **Recommended limits:** Up to 300 pages and 30MB file size.
  - Hardware memory constraints on mobile browsers are strictly protected.
- **Automatic Large Document Mode:**
  When a document exceeds 300 pages (or 50MB on desktop, 100 pages / 30MB on mobile/touch):
  1. **Single-Page Viewing:** Continuous scrolling is locked to single-page mode to prevent multiple heavy page canvases from remaining resident in memory.
  2. **Bounded Virtualization:** Thumbnail windowing operates with a tight overscan buffer (2 items instead of 4).
  3. **LRU Eviction by Bytes:** Memory is capped (thumbnails: 40MB desktop / 25MB mobile; main canvas: 120MB desktop / 60MB mobile) with automatic bitmap closing (`bitmap.close()`) and canvas buffer zeroing.
  4. **Render Scheduler Priority Queue:** Visible pages get high priority; fast scrolling pauses background thumbnails with a 100ms calm debounce.
  5. **Mascot Eye-Tracking Throttle:** Clip's ambient eye-tracking is paused during intensive tasks to preserve 100% of the main thread for document operations.

## Tech Stack
- **Framework:** React 18 + Vite 5 + TypeScript + Tailwind CSS
- **Routing:** React Router 6 (with SSG pre-rendering via `ReactDOMServer.renderToString`)
- **PDF Engine:** `pdfjs-dist` (local worker bundled in `/pdf.worker.min.mjs`, no CDN) + `pdf-lib`
- **State Management:** Zustand
- **Autosave:** IndexedDB via `idb-keyval`
- **Icons:** `lucide-react` (vector icons only, zero emojis)
- **Archive:** `jszip`

## Architecture & Privacy Model
- **Zero Server Uploads:** The application has no backend processing service. Documents are loaded into the browser's local memory sandbox.
- **Pre-rendered Static HTML (SSG):** All 14 tool pages and marketing pages are compiled to static `.html` files at build time with dedicated `<title>`, `<meta name="description">`, Open Graph tags, and JSON-LD structured data. Search engine bots receive complete, semantic HTML.
- **Code-splitting:** Heavy PDF libraries (`pdfjs-dist`, `pdf-lib`) are lazy-loaded exclusively on the `/editor` route, ensuring high Lighthouse scores on landing and tool pages.

## Development

```bash
# Install dependencies
npm install --legacy-peer-deps

# Start local dev server
npm run dev

# Start mobile-testing dev server (HTTPS on LAN with @vitejs/plugin-basic-ssl)
npm run dev:mobile

# Start production preview server over HTTPS on LAN
npm run preview:mobile
```

### Testing on a Phone

To test on real mobile hardware (e.g. Android Chrome or iOS Safari):

1. **Option A: USB Reverse Port Forwarding (Recommended for Android)**
   - Connect your phone via USB with USB Debugging enabled.
   - Run: `adb reverse tcp:5173 tcp:5173`
   - Open `http://localhost:5173` in mobile Chrome on your device.
   - *Note:* `localhost` is treated as a secure context by the browser, enabling all crypto, storage, and service worker capabilities without SSL certificate warnings.
2. **Option B: Secure Local LAN with HTTPS**
   - Run `npm run dev:mobile` (or `npm run preview:mobile` for production testing).
   - Access the displayed LAN IP (e.g., `https://192.168.1.x:5173`) on your phone.
   - Accept the self-signed certificate in the browser.
3. **Option C: Secure HTTPS Tunnel (Cloudflare Tunnel)**
   - Run `cloudflared tunnel --url http://localhost:5173`
   - Note: If using a custom tunnel hostname, ensure Vite allows the host via `server.allowedHosts`.
4. **Option D: Production Deployed HTTPS Site**
   - Open your deployed HTTPS domain (e.g. `https://paperwork.app`).

> [!IMPORTANT]
> The dev server is slower than the production build and performance must be judged on the production build (`npm run build && npm run preview:mobile`). The Vite development server (`npm run dev`) runs unminified React with hot module reloading.

## Production Build & Static Pre-Rendering

```bash
# Typecheck, bundle client, compile server bundle, and pre-render all static pages
npm run build
```

This generates:
- `dist/index.html` (Landing page with pre-rendered content)
- `dist/editor/index.html` (Client-side editor shell)
- `dist/[tool-slug]/index.html` (Static HTML for all 14 tools)
- `dist/how-it-works/index.html`, `dist/faq/index.html`, etc.
- `dist/404.html` (Custom error page)
- `dist/sitemap.xml` & `dist/robots.txt`
- `dist/.htaccess` (Production Apache/cPanel rules)

## Deployment to cPanel / Apache

1. Run `npm run build` locally.
2. Open cPanel File Manager or connect via SFTP.
3. Upload the contents of the `dist/` directory directly into your domain root (usually `public_html/`).
4. Ensure the `.htaccess` file is uploaded. It handles:
   - HTTPS enforcement
   - www to non-www redirection
   - Gzip compression (`mod_deflate`)
   - Asset cache expiration headers (1 year for hashed JS/CSS, 10 minutes for HTML)
   - Proper MIME types for `.mjs` scripts (required for the PDF.js worker)
   - Genuine 404 status codes for missing routes (no blanket SPA catch-all)
5. **Deploying Updates & Manifest Reinstallation**:
   - To update the deployed app, upload the updated `cpanel-paperwork.zip` and extract directly into `public_html/`.
   - The service worker discovers the new version automatically via the `no-cache` policy on `sw.js`.
   - *Note on Manifest Changes:* When changing PWA manifest entries (such as `share_target`, `shortcuts`, or icons), Android's operating system caches the original intent registration. Users should uninstall and reinstall the PWA once from Chrome to register the updated OS share filters.

## Progressive Web App (PWA), Offline & Web Share Target

- **HTTPS Mandatory**: Service Workers, CacheStorage, and the Web Share Target API strictly require a secure context (HTTPS or localhost). They do not activate over insecure plain HTTP.
- **Offline Reliability**: The service worker precaches all editor assets, WebAssembly modules, PDF.js web workers, self-hosted variable fonts, standard CMaps, and application chrome at build time. The app launches instantly from cache without network connectivity.
- **Web Share Target (Android)**: When Paper Work is installed on Android via Chrome, it registers as an OS Share Target (`action: /share-target`, POST, multipart/form-data). Sharing a PDF or images directly from Files, WhatsApp, or email opens them immediately in the editor.
- **iPhone / iOS Note**: iOS Safari does not support the Web Share Target API. iPhone users should install via Safari's *Share > Add to Home Screen*, and open PDFs using the prominent *Open PDF* button which links directly to the native iOS Files picker. Note that on iOS, installed Home Screen web apps maintain isolated sandbox storage separate from Safari browser tabs.

## Mascot & Tone
- **Mascot:** **Clip**, a minimalist flat paper sheet character with a folded corner and 4 states: `idle`, `working`, `happy`, and `confused`.
- **Tone:** Dry, confident, plain English, respectful of user privacy.
