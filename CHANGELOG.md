# Changelog

All notable changes to **Paper Work** (mascot: Clip) are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.1.0] - 2026-11-23 — Production Hardened Release

### Phase 1: Data Integrity, Security & Hostile File Protection (P0)
- **Centralized Coordinate Engine**: Built `src/services/coordinates.ts` with bidirectional transformation (`screenToPdfPoint`, `pdfToScreenPoint`, `screenToPdfRect`, `pdfToScreenRect`) correctly handling 0°, 90°, 180°, 270° rotations, CropBox offsets, and MediaBox origins (<1 pt measured deviation).
- **In-Place Export Pipeline**: Modified only changed pages in memory, reusing original PDF object streams without cloning overhead.
- **Redaction Scrubbing**: Guaranteed permanent redaction destroying underlying text; scrubs `/OpenAction`, `/AA`, `/Names/JavaScript`, `/OCProperties`, `/Metadata`, and `/EmbeddedFiles`.
- **Pre-Flight File Validation**: Magic-byte verification (`%PDF-`, authentic PNG/JPEG/WebP); explicit rejection of SVG to prevent XSS/XML attacks; 16MP image decoding ceiling; detection of cryptographic digital signatures (`/ByteRange`, `/Sig`).
- **Two-Phase Crash-Safe Autosave**: Two-phase commit mechanism (`paperwork_autosave_temp` -> verified -> commit to primary) with schema versioning.
- **Multi-Tab Mutual Exclusion**: BroadcastChannel coordination preventing concurrent edit collisions with "Take Over" or "Open Separately" options.
- **Strict Content Security Policy (CSP)**: Sandboxed zero-egress policy blocking external network requests. Real live bytes-sent counter (`0 B sent`).

### Phase 2: UI/UX Fixes, Icon System & State Hardening (P1)
- **Toolbar Priority Collapse Engine**: Responsive ResizeObserver collapse preventing toolbar clipping on intermediate screens (~1310px); guaranteed min-width on Export button (`min-w-[96px] sm:min-w-[110px] shrink-0`).
- **One Control Per Function**: Removed duplicate zoom steppers and view mode menus from status bar; consolidated "Add text box" into canonical sticky tool banner.
- **Unified Icon System**: Created `src/components/common/iconMap.tsx` mapping all 18 actions to distinct semantic Lucide icons; verified with zero icon collisions in unit tests.
- **Virtualized Thumbnail Sidebar**: Fixed-height placeholders with lazy real-height measurement; 3-second manual pause on auto-scroll; floating "Current page (p. X)" button.
- **Organize Panel Layout**: Reordered hierarchy to prioritize action controls (Selected pages -> Split & extract -> Add pages).
- **Changes Audit Modal**: Grouped changes by page with type badge, summary, Jump to page, and per-item Revert.

### Phase 3: Annotate and Edit Text Upgrade (P1)
- **Shared Canvas Object Engine**: 8-handle bounding box resizing with Shift aspect-ratio lock; rotation handle with Shift 15°/45° snap; marquee multi-selection; arrow key nudging (1 pt / 10 pt Shift); z-order manipulation (`bringForward`, `sendBackward`); lock toggles; page edge/center snapping guides.
- **Annotate Tools & Palm Rejection**: Pen tool with pointer events, pressure tracking, coalesced events, and Ramer-Douglas-Peucker (RDP) point reduction (>66% point reduction, curve deviation <0.002); whole-stroke collision eraser; text-aware highlight quadpoints; sticky notes with interactive comment popup; preset stamps (`APPROVED`, `DRAFT`, `CONFIDENTIAL`).
- **Standard PDF Annotations on Export**: Writes real PDF annotations (`/Highlight`, `/Underline`, `/StrikeOut`, `/Ink`, `/Square`, `/Circle`, `/Line`, `/FreeText`, `/Text`, `/Stamp`) with `/AP << /N >>` Form XObject appearance streams and `/F 4` (Print flag); optional "Flatten annotations into page" checkbox.
- **Edit Text Hardening**: Text styling (underline, text alignment: left/center/right); "Match style" eyedropper copying detected font/size/color; "Remove text" whiteout mask; IME composition support (`onCompositionStart`, `onCompositionEnd`), plain-text paste filter, native spellcheck, and 5,000 char length limit.
- **Find & Replace**: Worker-backed search with Before -> After diff preview, per-match checkboxes, Replace All capped at 200 matches/batch, and cancelable `AbortController`.
- **Sign & Fill Disclosure**: Plainly discloses that drawn or typed signatures are electronic visual marks, not certificate-based PKI digital signatures.

### Phase 4: Mobile, Browsers & Performance Budgets (P1/P2)
- **Hardware Back & Swipe Navigation**: Built `src/services/modalHistory.ts` intercepting `popstate` to close open sheets/modals in LIFO order instead of navigating away.
- **Safe-Area Insets & Pull-to-Refresh Guard**: Added `viewport-fit=cover` in `index.html`; safe-area variables in `index.css`; `overscroll-behavior-y: none` preventing accidental data loss on mobile.
- **Single-Canvas Memory Clamping**: Automatically clamps canvas allocations in `pdfRenderer.ts` to $\le 16\text{M}$ pixels to prevent WebKit memory crashes on iOS Safari.
- **Supported Browser Matrix & Feature Detection**: Documented in `README.md`; built `BrowserFeatureDetector` checking `wasm`, `offscreenCanvas`, `createImageBitmap`, `webWorkers`, `indexedDB`, `webLocks`, `fileSystemAccess`.
- **Route-Level Bundle Budgets**: Entry JS $\le 480$ KB, Lazy Editor chunk $\le 480$ KB, CSS $\le 100$ KB, SSG HTML $\le 120$ KB, enforced in CI via `npm run check:budgets`.
- **Battery & Thermal Throttling**: Added `visibilitychange` listeners to pause Clip animations, idle timers, and render scheduler when `document.hidden` is true; 0 uncontrolled `setInterval` loops in codebase.

### Phase 5: Verification, CI & cPanel Deployment (P0/P1)
- **10-Fixture Integration Corpus**: Scripts and tests in `scripts/generate-fixtures.mjs` and `corpus_integration.test.ts` covering rotated pages, CropBox, signed PDFs, AcroForms, scanned images, huge pages ($10,000 \times 10,000$ pt), non-Latin scripts, 100+ annotations, and corrupt file fuzzing.
- **Unified Verify Script**: `npm run verify` runs typecheck, test, build, and budget guard in one deterministic command.
- **GitHub Actions CI**: Automated CI pipeline running `verify` on Ubuntu.
- **Hardened cPanel `.htaccess`**: MIME types (`.mjs`, `.wasm`, `.webmanifest`), HSTS, `sw.js` no-cache rule, immutable asset caching, and genuine 404 error handling.
- **Post-Deploy Smoke Script**: `scripts/smoke-test.mjs` validating live deployments with 9 health checks.
