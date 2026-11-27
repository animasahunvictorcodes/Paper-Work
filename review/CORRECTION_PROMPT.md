# Builder Correction Prompt — Paper Work UI/UX Audit Fixes

Apply targeted fixes to resolve all verified S0, S1, and S2 issues identified in the independent UI/UX review (`review/REVIEW_REPORT.md`). Preserve Paper Work's visual identity (warm paper tokens, Bricolage Grotesque + Inter Variable, serious zero-egress engineering tone, Clip mascot) and verify fixes cleanly with Playwright + production builds.

## Priority 0 — Release Blockers (S0)
1. **Fix Offline PWA Chunk Serving & Mascot Error Boundary Safety (`UX-001`)**:
   - Inspect `public/sw.js` and `scripts/inject-sw-precache.mjs`: reloading `/editor` offline currently fails 11 lazy JS chunks (`PhoneShell`, `SettingsModal`, `SmartRedactModal`, `OcrModal`, etc.) with `503 Service Unavailable`, and precaching skips `/cmaps/`. Ensure every lazy chunk and `/cmaps/` asset is reliably matched in `sw.js` (`caches.match(event.request, { ignoreSearch: true })` / path normalization) so opening `/editor` offline, clicking `Try a sample`, annotating, and exporting PDF succeeds cleanly with zero `503`s.
   - Update `SettingsModal` (`Storage & Data` tab) so `"Ready Offline"` and `"Standard Glyphs & CMaps: Cached"` reflect real `caches` inspection rather than hardcoded `"Cached"` labels.
   - Ensure `<ErrorBoundary>` renders inside `<MascotProvider>` (or error fallback components avoid throwing `useMascot must be used within MascotProvider` when a child crashes).
2. **Eliminate SSR Prerender Hydration Mismatches (`UX-002`)**:
   - Fix `React error #418` and `#423` on `/editor`, `/about`, `/clip-lab`, and mobile `/merge-pdf` (`dist/editor/index.html` SSR Suspense bailout `<!--$!-->` and pre-hydration `window.innerWidth`/`localStorage` branching). Defer client-only shell/theme/device checks until post-mount `useEffect` and avoid prerendered Suspense mismatch.
3. **Fix Tablet (`768x1024`) Top Bar Overflow (`UX-003`)**:
   - Prevent desktop top bar from pushing `Changes` and `Export PDF` off the right edge at `768px` width (`417`). Either keep compact/mobile-friendly top navigation below `lg` (`1024px`) or wrap/collapse secondary controls so `Export PDF` and `Changes` stay visible inside `768px`.

## Priority 1 — High-Impact UX & Accessibility Fixes (S1)
4. **Fix Missing `accent-contrast` Token & Contrast Failures (`UX-012`, `UX-013`)**:
   - Add `accent-contrast` / `accent.contrast` (`#ffffff`) to `tailwind.config.js` so `text-accent-contrast` buttons (`PhoneContextBar` `Draw`, `New Signature`, `2.5 px`, `Place in Center`) stop rendering dark `#171614` on `#c53a27` (`3.45:1` fail -> `>= 4.5:1`).
   - Fix dark-mode contrast: use `#e0533f` (`accent-dark`) instead of `#c53a27` for small accent text/links on `#0e0d0c` (`3.71:1`), replace `text-paper-500` on dark surfaces (`2.60:1`) with `paper-300`/`paper-400`, replace `text-paper-400` on light surfaces (`2.52–2.87:1`) with `paper-500`/`paper-600`, and darken emerald/amber ink inside tinted badges (`>= 4.5:1`).
5. **Fix Modal Focus Traps, Focus Rings & Critical/Serious Axe Violations (`UX-017`)**:
   - Add focus trapping and proper focus restoration to `ExportModal` and all modals/sheets (`Tab` must not reach obscured background controls). Add visible `focus-visible:ring-2` styling to `exportFileNameInput` and `Header` `Tools` button.
   - Replace invalid `role="region" aria-modal="false"` on `PhoneBottomSheet` with a valid landmark/dialog pattern.
   - Remove nested interactive elements (`Unfold Clip's corner` inside `Clip` button, nested `MoreSheet` controls), align `aria-label` values with visible button text, make canvas `.overflow-auto` scrollable via keyboard (`tabIndex={0}`), add an `<h1>` in Editor view, and fix skipped heading levels on `/merge-pdf`, `/about`, and `/404`.
6. **Fix Phone 200% Text Scale, Empty Restore Clipping & Overlay Collisions (`UX-004`, `UX-005`, `UX-006`, `UX-007`)**:
   - On `PhoneShell` at `200%` text size: let `PhoneTopBar` keep `Rename` and `Menu` non-overlapping (`16x44px` collision fix), switch `MoreSheet` from rigid `grid-cols-2 truncate` to responsive wrapping/`grid-cols-1` without truncating labels to single letters (`"C..."`), and make `ExportModal` flex-wrap & scroll vertically cleanly.
   - Fix `DropZone` empty-state centering so `"Restore unsaved session"` never clips under the sticky phone header.
   - Relocate the phone `"Offline Mode"` indicator so it does not cover `PhoneTopBar`'s file chip, `Changes`, or `Export`.
   - Ensure tapping Clip on phone opens **only** `PhoneQuickActionsSheet` (never `QuickActionsPalette` stacked simultaneously on top of it).
7. **Fix Selection Floating Toolbars, Phone Sheet Height/Navigation & Tour Placement (`UX-008`, `UX-009`, `UX-010`)**:
   - Render a **single** floating toolbar when a signature/annotation is selected (remove simultaneous duplicate toolbars), clamp its `x`/`y` strictly inside the visible canvas/viewport bounds so it never clips off-screen right on phone (`52`, `54`) or behind the desktop right panel (`156`).
   - Prevent `PhoneBottomSheet` from blocking `PhoneBottomNav` or let bottom-nav taps switch sheets directly; default `Signature Studio` to compact half height (`40dvh`) rather than covering the document canvas (`193`); make Annotate `PhoneContextBar` horizontally scrollable so `Options` isn't sliced off (`189`, `406`).
   - Add missing `Apply Crop` / `Reset` controls inside the desktop `Crop` properties panel (`CropPanel`); fix left thumbnail sidebar top offset under the `Large document` banner so `Select: All Odd Even` doesn't cover thumbnail #1 (`153`); prevent phone bottom toasts (`Received 1 file.`, `Undo`) from sitting on `< 1 / 2 >`; avoid positioning Clip directly over document body text; align mobile `PhoneSpotlightTour` popovers next to their highlighted targets.
8. **Enforce `>= 44x44px` Phone Touch Targets & Icon/Navigation Clarity (`UX-016`)**:
   - Expand hit targets to `>= 44x44px` for phone page `<`/`>` arrows, `1/2` pill, `Close`, `Rename`, `Changes`, `Export`, All Tools filter pills, and Diagnostics actions.
   - Replace shared `SlidersHorizontal` header icons on `Manage Pages`, `Annotation Tools`, and `Signature Studio` with each tool's distinct icon; keep top-bar tool labels or visible tooltips below `2xl` (`1310px`/`1366px`).

## Priority 2 — Consistency, Polish & Large-Doc Fluidity (S2)
9. **Fix Edge Overflow, Large Doc Phone Indicator & Text Line Bounds (`UX-011`)**:
   - Add `break-all` to `Will save as:` filename preview in `ExportModal`; constrain `edit-text` dashed overlays to page canvas width; surface a compact `Large Doc (1332p)` badge/banner on phones and allocate more width to the phone filename chip; add `shrink-0` to Error `Notice` icons; refine `+40%` text-expansion resilience on `PhoneBottomNav`.
10. **Enforce Red Accent, Typography, Copy & Fluidity Standards (`UX-014`, `UX-015`, `UX-018`)**:
    - Restrict red accent strictly to Export, active tool/selection, focus rings, and destructive confirms; unify feature modal widths and primary CTA color (`OCR`, `Smart Redact`, `Compare`, `Forms`).
    - Remove unauthorized `font-mono` from `About` and `Security Model` headings/eyebrows; replace `⚡` emoji in desktop footer with `<Zap />`; enforce `>= 12px` labels / `>= 14px` card descriptions and `tabular-nums` on counters; fix `"1 changes"`, raw `{total}`, `"99+"` cap, `"Requirement A9:"` text, `404` duplicated sentence, and duplicate desktop panel titles (`Compress`, `Convert`, `Watermark`, `Page numbers`).
    - Optimize `1,332`-page thumbnail scrolling (`scrollTop` batching / worker cancellation) and pinch-pan rendering to reduce `>33ms` dropped frames under throttled mobile CPUs.

## Acceptance Verification
After implementing fixes:
1. Run `npm run build` and verify zero `__review` leaks; test vanilla `/editor`, `/about`, `/merge-pdf` for zero React `#418`/`#423` errors.
2. Verify offline reload of `/editor` (mobile & desktop) opens Sample PDF, annotates, and exports with zero `503`/chunk/Mascot errors.
3. Re-run programmatic audits & screenshot verification across `phone-android`, `phone-iphone`, `tablet` (`768px`), and `desktop-m` (`light` & `dark`, `100%` & `200%`) confirming zero AA contrast fails, active dialog focus traps, single selection/quick-action overlays, and clean `review:pack` inspection.
