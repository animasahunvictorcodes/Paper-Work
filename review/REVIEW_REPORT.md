# Paper Work — Independent UI/UX Review Report

- **Target**: Paper Work (`paper-work` v1.1.0), local production build (`vite build` + `scripts/prerender.mjs`) served via `vite preview` on `http://localhost:4173`.
- **Visual Inspection Method**: Every screenshot cited below was directly opened and visually inspected (including tall-page overlapping slices under `review/slices/`) and cross-checked against programmatic DOM/computed-style/contrast/axe/CDP/SW audits (`review/data/a1..a9.json`, `113` audited states, `448` captured screens + `147` tall slices). Zero mock screens were used; unreachable states are recorded in [MISSING.md](review/MISSING.md).
- **Headline Summary**: The marketing hero typography, forced-colors support, zero-egress CSP (`0` third-party requests, `0` CSP violations), custom self-hosted fonts (`Inter Variable` + `Bricolage Grotesque Variable`), and 1,332-page desktop canvas rendering are solid foundations. However, the production build currently ships **two release-blocking failures (S0)**: (1) **Offline PWA failure**: reloading `/editor` offline fails 11 lazy JS chunks with `503 Service Unavailable` from `sw.js` and throws `useMascot must be used within MascotProvider` to a blank white crash; and (2) **SSR React hydration mismatches (`#418` / `#423`)** across `/editor`, `/about`, and mobile `/merge-pdf`. On top of those, **missing `accent-contrast` token** breaks WCAG AA contrast (`3.45:1` black text on red buttons), **tablet (`768px`) cuts off `Export PDF` off-screen**, **200% phone scaling breaks TopBar & collapses More Sheet labels to single letters (`"C..."`, `"W.."`)**, and **overlay stacking/clipping** affects toolbars, offline pills, toasts, and Quick Actions on phones.

---

## What Works Well

1. **Zero Network Egress & CSP Enforcement (`A7`, `A9`)**: Across all `448` Tier 1 + Tier 2 captures and `113` programmatic audit runs, `thirdPartyCount` is `0` and `cspViolationCount` is `0`. Strict CSP (`default-src 'self'`, `object-src 'none'`) and self-hosted `.woff2` variable fonts (`Inter Variable`, `Bricolage Grotesque Variable`) load offline cleanly on every state (`0` fallback font hits in `a3_typography.json`).
2. **Forced-Colors High Contrast Resilience (`429_tier2_forced_colors_editor_forced_colors_phone-android_light`, `430_tier2_forced_colors_editor_forced_colors_desktop-m_light`)**: Under `forced-colors: active`, button borders, active tool indicators, thumbnail frames, and Floating Pill controls render legible high-contrast outlines without disappearing controls.
3. **Clear Redaction Safety & Export Progress Feedback (`146_editor_export_progress_40_desktop-m_light`, `154_tools_redact_3_boxes_desktop-m_light`, `343_desktop_tool_redact_desktop-m_dark`)**: The Redact panel displays an amber destructive permanence warning ("Pages with redactions become flat images on export. Hidden text can't be recovered") plus a per-page & document-wide jump index, and Export Progress clearly communicates step progress with Clip feedback and cancel action.
4. **Cohesive Editorial Brand Identity & Vector SVG Sharpness (`01_marketing_home_phone-android_light`, `25_marketing_home_desktop-m_light`, `433_tier2_marketing_security_model_desktop-m_light`)**: Warm paper palette (`#faf9f6` / `#0e0d0c`), Bricolage Grotesque display headings, and expressive vector Clip poses create an immediately recognizable, trustworthy non-corporate visual identity.
5. **1,332-Page Main Canvas Responsiveness (`49_editor_large_doc_1332_phone-android_light`, `153_editor_large_doc_1332_desktop-m_light`, `A8`)**: Loading the 1,332-page corpus renders page 1 immediately while switching tools 30 times on a 4x-throttled mobile CPU stays smooth (`p50=16.7ms`, `p95=16.8ms`, only `2%` frames `>33ms`).
6. **Accessible Native Form Controls Inside Desktop Settings (`143_editor_settings_general_desktop-m_light`)**: Clear segmented Light/Dark theme switch, labelled dropdowns, and concise plain-language descriptions ("Preferences stored 100% locally on this device").

---

## Findings by Area

### Area 1: Runtime Stability & Offline PWA

#### [UX-001] [S0] Offline Reload of `/editor` Fails 11 Lazy Chunks (`503`) and Crashes React (`useMascot must be used within MascotProvider`)
- **Confidence**: High
- **OBSERVED**:
  - **Audit A9 (`review/data/a9_offline_pwa.json`)**: After online visit and Service Worker activation (`activeScript: "http://localhost:4173/sw.js"`, `state: "activated"`, `controller: true`, `cachedCount: 62`), reloading `/editor` with Chromium offline returned `offlineEditorOpened: true`, `offlineSampleLoaded: false`, `offlineExportSucceeded: false`, failing 11 lazy-loaded chunks (`PhoneShell-6KBCTRrs.js`, `SettingsModal`, `ShortcutsHelpModal`, `SmartRedactModal`, `TargetCompressModal`, `CleanDocumentModal`, `OcrModal`, `ComparePdfModal`, `FormBuilderModal`, `BatesNumberingModal`, `PasswordProtectModal`) with `net::ERR_ABORTED`.
  - **Vanilla Offline Reproduction (`task-420`, clean URL `/editor`, zero review params/scripts)**: Both `phone` (`360x800`) and `desktop` (`1366x768`) rendered `{ canvases: 0, text: '' }` (blank screen) after clicking `"Try a sample"` offline, logging 11x `503 (Service Unavailable)` responses from `public/sw.js:218` followed by uncaught `Error: useMascot must be used within MascotProvider` (`src/context/MascotContext.tsx:836`).
  - **Settings UI Contradiction (`144_editor_settings_storage_desktop-m_light`)**: Settings -> Storage & Data reports `Standard Glyphs & CMaps: Cached` and `Ready Offline`, even though `a9_offline_pwa.json` measured `hasCmapsCached: false`.
- **INFERRED**: Even though `dist/sw.js` lists the 62 build assets in `PRECACHE_URLS`, `caches.match(event.request)` in `public/sw.js:168` misses module/CORS dynamic-import fetches or preloads offline and returns a `503` synthetic response, breaking React's lazy Suspense boundary, which in turn renders fallback/error UI calling `useMascot()` outside `<MascotProvider>`.
- **Fix Direction**: Verify exact request-mode/URL cache matching in `public/sw.js` (e.g., `caches.match(event.request, { ignoreSearch: true })` or precache key normalization, ensure `/cmaps/` is precached or status badge checks actual cache presence), and mount `<ErrorBoundary>` **inside** `<MascotProvider>` (or guard fallback UI against missing mascot context).

#### [UX-002] [S0] Production Prerender Triggers React Hydration Mismatch Errors (`#418`, `#423`) on Load
- **Confidence**: High
- **OBSERVED**:
  - **Audit A7 (`review/logs/page_errors.json`, Tier 1)**: Logged `816` occurrences of `Minified React error #418` and `234` occurrences of `Minified React error #423`.
  - **Vanilla Reproduction (`task-247`, zero review scripts)**: Visiting vanilla routes logged `#418`/`#423` on desktop `/editor` (2x `#418`, 1x `#423`), desktop `/about` (5x `#418`, 1x `#423`), desktop `/clip-lab?debug=1` (3x `#418`, 1x `#423`), phone `/editor`, and phone `/merge-pdf` (17x `#418`, 1x `#423`).
  - **HTML Inspection (`dist/editor/index.html:61`)**: Prerendered `/editor` HTML contains SSR Suspense bailout marker `<!--$!--><template></template>...Preparing local editor workspace...<!--/$-->` plus viewport/UA-dependent components hydrated against SSR markup.
- **INFERRED**: `scripts/prerender.mjs` renders desktop/default DOM strings at build time, while client components read `window.innerWidth`, `navigator`, `localStorage`, or lazy `Suspense` immediately during initial render before `useEffect`, causing React 18 to throw away SSR DOM and force client re-render.
- **Fix Direction**: Defer client-only viewport/storage branching (`useActiveShell`, theme class, platform labels) until `useEffect` post-mount or avoid SSR Suspense bailout on `/editor`.

---

### Area 2: Layout Integrity, Overlays & Viewport Breakpoints

#### [UX-003] [S0] Tablet (`768x1024`) Clips `Export PDF` & `Changes` Badge Off-Screen Right
- **Confidence**: High
- **OBSERVED**:
  - **Screenshot `417_tier2_layout_sample_pages_tablet_light`**: At `768x1024` portrait tablet width, the desktop top bar overflows horizontally off the right edge of the viewport; the `Changes` counter text and the entire **`Export PDF`** primary button are cut off beyond `x = 768px`.
- **INFERRED**: `EditorPage` switches out of `PhoneShell` below `1024px` (`md` = `768px`) to render the desktop top bar, whose tool-tab row (`Organize`, `Annotate`, `Sign`, `Edit`, `Redact`, `Compress`, `Convert`, `More`) + undo/redo + zoom + `Ask Clip` + `Changes` + `Export PDF` exceeds `768px`.
- **Fix Direction**: Keep compact/tablet shell or wrap/collapse secondary toolbar items below `lg` (`1024px`) so `Changes` and `Export PDF` remain pinned inside the viewport at `768px`.

#### [UX-004] [S1] Phone 200% Text Scale Breaks Header, Clips Export CTA, and Collapses More Menu to Single Letters (`"C..."`, `"W.."`)
- **Confidence**: High
- **OBSERVED**:
  - **Screenshots `218_phone_scale200_sample_pages_phone-android_light_200`, `317_phone_scale200_sample_pages_phone-iphone_dark_200`**: Top bar filename vanishes, `(1/2)` overlaps the red pencil `Rename file` button (`a1_layout.json` reports `overlapPx: 16x44` between `[data=phone-file-chip] > button.p-1` and `[data=phone-export-changes]`), and the three-dot `App options` button is pushed off-screen right. Bottom floating `< 1 / 2 >` pill grows and covers `"Page 1 of 2"`.
  - **Screenshots `219_phone_scale200_more_sheet_phone-android_light_200`, `285_phone_scale200_more_sheet_phone-iphone_light_200`**: Inside More Tools (`grid-cols-2`), `truncate` clips **every** tool label to 1–2 characters (`"C..."`, `"C..."`, `"W.."`, `"P..."`, `"Cr..."`, `"U..."`, `"F..."`, `"S..."`).
  - **Screenshot `221_phone_scale200_export_summary_phone-android_light_200`**: `"Original:"` and `"Estimated output:"` collide with zero horizontal gap; `Export Quality` radios and bottom `Cancel` / `Export` action bar are pushed past the visible dialog viewport.
- **INFERRED**: Fixed-column grids (`grid-cols-2`), `h-12` single-line header flex rows without wrapping, and `truncate` make the phone UI unusable for low-vision users at WCAG 1.4.4 `200%` text scaling.
- **Fix Direction**: Switch More Sheet grid to `grid-cols-1` when containers narrow or `font-size` scales (`flex-wrap`, remove `truncate`), allow `PhoneTopBar` actions to wrap/prioritize cleanly, and ensure `ExportModal` wraps flex-col & scrolls internally (`overflow-y-auto`).

#### [UX-005] [S1] Empty-State `"Restore unsaved session"` Banner Clipped Under Sticky Phone Header
- **Confidence**: High
- **OBSERVED**:
  - **Screenshot `34_editor_empty_restorable_phone-android_light`**: With an IndexedDB draft present on `360x800`, the top of the `"Restore unsaved session: Q4_Consulting_Draft.pdf"` banner is cut off behind the top header bar, leaving only the bottom edge (`Restore session | Discard`) visible.
- **INFERRED**: Vertical centering (`justify-center`) inside a fixed-height/overflow-hidden parent pushes content symmetrically above the fold when DropZone + Restore banner exceed viewport height.
- **Fix Direction**: Use `my-auto` (safe centering) or `justify-start` with `overflow-y-auto` on the empty-state scroll container so the top banner never goes negative `y`.

#### [UX-006] [S1] Phone `"Offline Mode"` Floating Pill Directly Covers File Chip, Changes Button, and Export Button
- **Confidence**: High
- **OBSERVED**:
  - **Screenshot `203_phone_states_offline_indicator_phone-android_light`**: When offline, the black `"Offline Mode"` status badge pins centered at the top edge (`top ~ 8px`), overlapping `sampl...`, the `Changes (1)` button, and the left edge of `Export`.
- **INFERRED**: Center-top `fixed` placement collides with the center controls of `PhoneTopBar` (`h-12`), blocking primary actions while offline.
- **Fix Direction**: Render offline status as a non-overlapping slim status strip below/above the header or compact inline pill inside the bar/context area.

#### [UX-007] [S1] Phone Tap on Clip Opens Two Stacked Quick Actions Modals Simultaneously (`QuickActionsPalette` over `PhoneQuickActionsSheet`)
- **Confidence**: High
- **OBSERVED**:
  - **Screenshot `37_editor_quick_actions_empty_phone-android_light`**: Clicking `[data-tour="phone-clip-avatar"] button` opens `QuickActionsPalette` (`Search tools, commands, or page...`, truncated placeholder + wrapped `"Open Clip menu (?)"`) **on top of** `PhoneQuickActionsSheet` (visible dimmed underneath showing `Pages`, `Annotate`, `Sign`, `SUGGESTED: Export PDF`).
- **INFERRED**: Both `<QuickActionsPalette />` (mounted in `App.tsx`) and `<PhoneQuickActionsSheet />` (mounted inside `PhoneShell.tsx`) subscribe to the same `isQuickActionsOpen` state in `MascotContext`, causing double overlay rendering on phone.
- **Fix Direction**: Render `PhoneQuickActionsSheet` exclusively on the active phone shell (and `QuickActionsPalette` only on desktop/marketing routes).

#### [UX-008] [S1] Selected Signature Toolbar Duplicates on Phone and Clips Off-Screen on Top-Right / Bottom-Right
- **Confidence**: High
- **OBSERVED**:
  - **Screenshots `51_tools_sig_corner_top_left_phone-android_light`, `52_tools_sig_corner_top_right_phone-android_light`, `54_tools_sig_corner_bottom_right_phone-android_light`**: Selecting a signature in Annotate mode displays **two separate floating toolbars** simultaneously: `FloatingObjectToolbar` (`[+] [-] [rotate] | [duplicate] [trash] [...]`) AND `AnnotationToolbar` (`[swatch] 1 2 4 8 [up] [down] [lock] [copy] [trash]`), yielding **four+ floating layers** over the canvas and duplicate delete/duplicate buttons. At top-right (`52`) and bottom-right (`54`), the second toolbar extends off the right edge of the `360px` screen, clipping stroke `8` and delete/layer buttons.
  - **Desktop Screenshot `156_tools_sig_corner_top_right_desktop-m_light`**: When placed at top-right on desktop (`1366x768`), the floating annotation toolbar extends past the PDF page right edge and is occluded behind the right `ANNOTATE` properties panel (`copy`/`delete` icons cut off).
- **INFERRED**: Floating object toolbar X/Y clamping does not account for toolbar width relative to either viewport bounds or right-sidebar inner bounds, and both signature & annotation selection toolbars mount independently.
- **Fix Direction**: Unify to a single floating selection toolbar when an object is selected, clamp `left` to `Math.min(Math.max(8, x), containerWidth - toolbarWidth - 8)`, and flip above/left near right edges.

#### [UX-009] [S1] Phone Bottom Sheet (`z-50`) Covers `PhoneBottomNav`, Opens `Sign` Full-Height Over Canvas, and Clips Annotate Context Bar
- **Confidence**: High
- **OBSERVED**:
  - **Audit A1 (`a1_layout.json`)**: When `phone_sheet_annotate` or `phone_sheet_sign` is open, `10` controls underneath (`PhoneBottomNav` + `< 1 / 2 >` pill) fail `elementFromPoint` reachability (`hitSelector: div.flex-1.overflow-y-auto` inside `div.fixed.inset-0` `z-50`), confirmed directly when Playwright bottom-nav clicks timed out while a sheet was open.
  - **Screenshots `193_phone_sheets_sign_half_phone-android_light` vs `194_phone_sheets_sign_full_phone-android_light`**: Opening `Sign` starts tall (~85% viewport, completely covering the PDF canvas where signatures are placed); tapping the toggle shrinks it (`heightBefore: 680` -> `heightAfterPointerDrag: 320` in `A8`), violating R1 ("sheets never cover the area being worked on").
  - **Screenshot `189_phone_tools_tool_annotate_default_phone-android_light`**: Rightmost sliders (`Options`) button in the Annotate context toolbar is sliced in half at the `x = 360px` right edge (`clipped`), and `"SELECT"` label crowds right above it.
  - **Screenshots `406_tier2_layout_tool_sign_phone-s_light` (`320px`)**: Top file chip shrinks to `"s (1/2)"` and `"Options"` is clipped (`"Opt"`) past the right edge.
- **Fix Direction**: Anchor `PhoneBottomSheet` above `PhoneBottomNav` (`bottom-14`) or reserve clear close affordance when switching tabs; default `Signature Studio` to compact half-height (or open only when tapping `+ New Signature`); make `PhoneContextBar` horizontally scrollable with explicit fade/padding instead of hard-clipping `Options`.

#### [UX-010] [S1] Desktop Large-Doc Left Sidebar Overlap (`Select: All Odd Even` Slices Thumbnail #1) and Desktop Crop Panel Empty Action Area
- **Confidence**: High
- **OBSERVED**:
  - **Screenshot `153_editor_large_doc_1332_desktop-m_light`**: When the amber `Large document (1332 pages)` banner appears above the left thumbnail sidebar, the sticky `Select: All Odd Even` header overlaps and cuts off the top third (`1 P · 0°` checkbox row) of thumbnail #1.
  - **Screenshot `328_desktop_tool_crop_desktop-m_light`**: Switching to `Crop Pages` renders a dashed crop box on the canvas, while the entire right properties panel below `"Adjust the framing box on the canvas page to trim margins across individual or all pages."` is empty whitespace with **no** `Apply Crop`, `Reset`, or `Apply to All` controls visible.
  - **Screenshots `204_phone_states_received_file_toast_phone-android_light`, `205_phone_states_undo_toast_phone-android_light`**: Phone bottom-centered toasts (`"Received 1 file."`, `"Deleted page 2. Undo"`) sit directly on top of the `< 1 / 2 >` page navigation pill.
  - **Screenshot `210_mascot_clip_pos_left_phone-android_light`**: Dragging/snapping Clip to mid-left covers lines of body text inside the PDF (`2. PRIVACY AND LOCAL PROCESSING` / `3. COMPENSATION`).
  - **Screenshots `213_phone_tour_tour_step_1_phone-android_light`, `215_phone_tour_tour_step_3_phone-android_light`, `216_phone_tour_tour_step_4_phone-android_light`**: Mobile Spotlight Tour places cards at the opposite end of the screen from the highlighted target (Step 1 highlights bottom nav while card sits at top; Step 3 highlights Export at top while card sits at bottom; Step 4 highlights Clip at bottom while card sits at top) and Step 2 captured Step 3 (`214`).
- **Fix Direction**: Fix flex height calculation under the Large Doc banner so thumbnails start below `Select: All Odd Even`; verify Crop tool exposes explicit Apply/Reset actions in the right panel (`CropPanel`); offset toasts above the bottom page pill + Clip; position Spotlight Tour cards adjacent to the highlighted element.

#### [UX-011] [S2] Desktop Export Long Filename Clips Horizontally; Mobile Edit-Text Line Boxes Bleed Off Page; Phone Large Doc Missing Indicator; Error Banner Icon Squished; Pseudo-Locale Tabs Overlap
- **Confidence**: High
- **OBSERVED**:
  - **Screenshot `56_edge_long_name_export_phone-android_light`**: `"Will save as: Financial_Audit_Report_FY2026_Q4_Consolidated_Confidentia[clipped]"` overflows the dialog right border instead of wrapping (`break-all`).
  - **Screenshots `191_phone_tools_tool_edit_default_phone-android_light`, `202_phone_sheets_edit_text_keyboard_phone-android_light`**: Dashed editable text boxes extend past the right edge of the white PDF page into the grey canvas gutter and off the `360px` viewport right edge.
  - **Screenshot `49_editor_large_doc_1332_phone-android_light`**: Unlike desktop (`153`, orange banner + `⚡ Large Doc Mode` footer chip), phone shows **no** `"Large document"` banner or chip when opening the 1,332-page PDF; filename is truncated to `"Co... (1/1332)"` (similarly `"sampl..."` in `35`).
  - **Screenshots `45_errors_corrupt_file_phone-android_light`, `47_errors_unsupported_file_phone-android_light`, `48_errors_memory_error_phone-android_light`**: Error `Notice` alert box crushes its left icon down to ~`6px` (missing `shrink-0`) and wraps text into a narrow column inside the top border of the DropZone.
  - **Screenshots `425_tier2_pseudo_sample_pseudo_phone-android_light`, `424_tier2_scale_editor_sample_desktop-m_light_200`**: At `+40%` pseudo-locale expansion, all 6 `PhoneBottomNav` labels collide horizontally into overlapped glyphs; at `200%` desktop scale, top bar `Export PDF` / `Changes` push off-screen right.
- **Fix Direction**: Add `break-all` to Export filename preview; clamp text-edit overlay boxes to PDF page width; expose a compact non-occluding Large Doc indicator and wider filename chip allocation on phones; add `shrink-0` to error notice icons; allow wrapping or shorter microcopy in BottomNav.

---

### Area 3: Color Contrast & Red Accent Discipline

#### [UX-012] [S1] Missing `accent-contrast` Tailwind Token Forces Black `#171614` Text on Red `#c53a27` Buttons (`3.45:1` AA Fail)
- **Confidence**: High
- **OBSERVED**:
  - **Audit A4 (`review/data/a4_contrast.json`)**: `text-accent-contrast` is absent from `tailwind.config.js` (`accent` defines only `DEFAULT`, `hover`, `light`, `dark`), so buttons styled `bg-accent text-accent-contrast` inherit dark `#171614` (`rgb(23,22,20)`) on `#c53a27` (`rgb(197,58,39)`), yielding **`3.45:1`** contrast (fails WCAG AA `4.5:1`): observed on `"Draw"` (`PhoneContextBar` Annotate & Redact), `"New Signature"`, `"2.5 px"`, and `"Place in Center"` (`189`, `192`, `193`, `259`), plus flagged by `axe-core` `color-contrast` on `.text-accent-contrast`.
- **INFERRED**: Intended white/light contrast text color was omitted from Tailwind config, severely degrading readability of primary phone mode toggles and signature CTAs.
- **Fix Direction**: Define `accent.contrast` / `accent-contrast: '#ffffff'` (or use `text-white` consistently on `#c53a27`, noting white on `#c53a27` is ~`5.0:1`).

#### [UX-013] [S1] Widespread Contrast Failures on Dark Mode Accents (`3.71:1`), Muted `paper-400`/`paper-500` Labels (`2.37–2.87:1`), and Status Badges (`2.69–3.77:1`)
- **Confidence**: High
- **OBSERVED**:
  - **Audit A4 & A6 (`review/data/a4_contrast.json`, `a6_accessibility.json`)**: Found `940` total (`268` unique) contrast hits across light and dark modes:
    - **Dark mode `text-accent` (`#c53a27`) on `#0e0d0c` / `#131211` / `#20120f` tinted pills**: `3.47–3.71:1` (`All 14 Tools`, `Security Model`, `How it works`, `Ask Clip`, `100% Vector Clean`, `Architectural Advantage`, `More` dark buttons).
    - **Dark mode `text-paper-500` (`#5c5448`) on `#0e0d0c`**: `2.60:1` (`Dimension` table header, hero `"Drop PDF here..."`, phone/desktop dark secondary descriptions, Clip Menu dark labels in `297`, file chip `(1/2)` in `61`).
    - **Light mode `text-paper-400` (`#a39785`) on white/paper-100**: `2.52–2.87:1` (`Shortcuts and Help`, `Collapse helper dock`, `Select page` checkbox, `Close settings`, hero caption, `(2p)` badge).
    - **Marketing & Diagnostics badges**: `100% In-Browser` (`emerald-600` `#059669` on white = `3.77:1`), Diagnostics `PASS` (`3.11:1`), Diagnostics `SKIPPED` (`2.69:1`), `Ask Clip` / `Poke Clip` / `Help & Clip Menu` (`4.12:1`), `Install Paper Work App` (`3.81:1`), `DONE`/`DRAFT`/`APPROVED`/`NOPE` interactive stamps (`2.98–4.17:1`).
- **Fix Direction**: Use `accent-dark` (`#e0533f`) or lighter coral for dark-mode text/icons, replace `paper-400`/`paper-500` small text/icons with `paper-600`/`paper-700` (light) and `paper-300`/`paper-400` (dark), and darken emerald/amber badge inks on tinted pills.

#### [UX-014] [S2] Red Accent Overuse Across Neutral Navigation, Passive Tool Icons, and Non-Destructive Cards
- **Confidence**: High
- **OBSERVED**:
  - **Screenshots `139`, `140`, `197`, `198`, `199`, `326`, `327`, `433`, `444`, `446` + A4 red-accent scan (`11` elements on desktop Sample view alone)**: Per design rules (`docs/UI_GUIDE.md`), red is reserved for Export, active tool, selected/focus states, and destructive confirms. Instead, red appears on: topbar **`Ask Clip AI`** pill (`AI` badge + text + border), **`Changes (1)`** count pill, non-active **`All PDF Tools`** directory icons (`140`), **`More Tools & Settings`** cards (`Help & Clip Menu` & `Install Paper Work App` filled pink + red text, plus all 6 document tool icons in `197`), **`Clip Menu`** neutral settings/theme/haptics icons (`198`), **`File Menu`** `Rename Document` & `Scan Document` icons (`199`), **`Convert`** non-destructive `Download all pages as ZIP` & `Switch PDF` (`327`), **`Compress`** `Target Size Mode` (`326`), marketing `Security Model` pillar headings (`433`), and passive section subheadings (`ANNOTATION TOOL`, `CROP TOOL`). Conversely, `Smart Redact` (`444`) and `Compare` (`445`) use pure black primary buttons (`bg-paper-900`) creating inconsistent primary CTA color across modals.
- **Fix Direction**: Reserve `#c53a27` strictly for primary Export CTA, active tool/selection indicators, focus rings, and explicit destructive actions (`Delete`, `Clear Local Data`, `Close Document` confirm); make utility icons, `Ask Clip`, `Changes`, `Help`, `Install`, and panel headings neutral `paper-700`/`paper-300`.

---

### Area 4: Typography, Microcopy & Personality Rules

#### [UX-015] [S2] Unauthorized `font-mono`, Banned Emojis, Uninterpolated `{total}` Token, and Spec/Grammar Leaks
- **Confidence**: High
- **OBSERVED**:
  - **Unauthorized Monospace (`A3` + `433_tier2_marketing_security_model_desktop-m_light`, `27_marketing_about_desktop-m_light`)**: `About Paper Work` eyebrow (`27`, `fontFamily: "JetBrains Mono"` in `a3_typography.json`) and `Security Model` eyebrow date (`Documented: November 2026`), pillar headers (`0 B REMOTE EGRESS`, `BROWSER SANDBOX`, `AIR-GAPPED OPERATION`, `ISOLATED LOCAL CACHE`), and all numbered `<h2>` headings (`433`) use monospace outside the 4 allowed contexts. (`ShortcutsHelpModal` & `TextEditModal` also carry `allowlist.json` `font-mono` exemptions.)
  - **Banned Emojis (`153_editor_large_doc_1332_desktop-m_light`, `354_desktop_large_doc_banner_desktop-m_dark`)**: Desktop status bar renders literal lightning emoji `"⚡ Large Doc Mode"` (`EditorStatusBar.tsx:91`), violating the repo's zero-emoji rule (`ClipLabPage` & `TextEditModal` also contain emoji glyphs in source).
  - **Sub-minimum Font Sizes & Missing `tabular-nums` (`A3`, `2255-2340`, `2093-2254`)**: Marketing tool card paragraphs render at `11px` (`text-[11px]` vs `16px` body / `14px` secondary minimum); helper/badge labels render at `10px–11px` (`Hover to pause`, `Loaded directly into browser memory`, `Looping 3s demo`, `Measured: Secure`); numeric counters (`01/02/03`, `1`, `106`, `1/2`, `1/1332`) compute `fontVariantNumeric: "normal"` without `tabular-nums`.
  - **Microcopy / Template Leaks (`58`, `188`, `199`, `209`, `330`, `04`)**: Raw `Page 1 of {total}` template string appears visibly in Page Numbers (`330`); `"2 pages • 1 changes"` lacks singularization (`199`); `106` renders uncapped without `99+` badge (`209`); Clip Lab leaks internal spec text `"Requirement A9:"` (`58`/`188`); `404` repeats `"This page wandered off."` verbatim in both H1 and body paragraph (`04`).
- **Fix Direction**: Swap unauthorized `font-mono` headings/eyebrows to `font-sans`/`font-heading`; replace `⚡` with a Lucide `<Zap />` icon; bump card descriptions to `>=14px` and micro-labels to `>=12px`; add `tabular-nums` to page/change counters; fix `"1 change"` singularization, `{total}` human-friendly preview (`"Page 1 of N"`), and `404` copy duplication.

---

### Area 5: Touch Targets, Icons & Component Consistency

#### [UX-016] [S1] `54` Undersized Interactive Phone Buttons (`< 44x44px`) and Repeated Icon Reuse Across Distinct Tools
- **Confidence**: High
- **OBSERVED**:
  - **Audit A2 (`a2_targets.json`, `steps/484/output.txt`)**: `84` mobile audited states contain buttons smaller than `44x44px`, across `54` unique `<button>` signatures: `Previous page` / `Next page` inside page pill (`18x18px`), `1 / 2` pill button (`29.6x16px`), `Close export dialog` (`28x28px`), `Rename file` pencil (`32x32px`), `PhoneFileChip` (`54.7x24.5px`), `Changes (1)` (`40.6x36px`), `Export PDF` header (`76.7x32px`), All Tools filter tabs (`32px` height), Diagnostics `Rerun Tests` (`34px`) / `Copy Report` (`32px`). Desktop also flagged `115` unique `<button>` signatures `< 32px` (mostly `ClipLabPage` 28–30px controls, plus `28px` modal buttons).
  - **Audit A5 + Screenshots `189`, `193`, `196`, `140`**: Identical vertical `SlidersHorizontal` red icon appears as the header icon for **three unrelated sheets** (`Manage Pages` `196`, `Annotation Tools` `189`, `Signature Studio` `193`); identical shield-exclamation icon is shared by `Smart Redact` & `Clean Document` (`140`); identical file icon represents both `Export` & `Open/Save` (`147`, `a5_icons.json`); and `1310px` / `1366px` desktop (`393`, `139`) hides all 7 top tool-tab labels (`Organize`, `Annotate`, `Sign`, `Edit`, `Redact`, `Compress`, `Convert`), forcing icon-only guesswork (`xl` vs `2xl` breakpoint).
  - **Duplicate Headers & Inconsistent Modal Anatomies (`326`, `327`, `329`, `330`, `443`–`446`)**: Desktop `Compress`, `Convert`, `Watermark`, and `Page Numbers` right panels duplicate their header title + icon twice consecutively (`COMPRESS PDF` over `Compress PDF`; `CONVERT FORMATS` over `Convert & Transform`). Late-round modals (`OCR`, `Smart Redact`, `Compare`, `Forms`) vary wildly between narrow `550px` cards, full-bleed `w-[95vw]` shells, black primary buttons (`Find Pattern Matches`, `Select PDF to Compare`), and red primary buttons (`Run OCR`, `Make Document Fillable`).
- **Fix Direction**: Enforce `min-w-[44px] min-h-[44px]` hit areas on all phone controls (especially `Previous`/`Next` page arrows, `Close`, `Rename`, `Export`, `Changes`, Diagnostics); assign unique tool icons per sheet header; remove duplicated sub-panel headers; standardize one primary button color and dialog width scale across feature modals.

---

### Area 6: Accessibility, Keyboard Focus & Fluidity

#### [UX-017] [S1] Export Modal Lacks Focus Trap (`Tab` Escapes Behind Backdrop), Plus Missing Focus Rings, Critical `aria-allowed-attr`, and Nested Interactive Elements
- **Confidence**: High
- **OBSERVED**:
  - **Audit A4 Keyboard Focus (`scratch_details.txt:442-747`)**: Tabbing inside `Export PDF` (`editor_export_light`/`dark` on phone and desktop) escapes the dialog onto **13–20 background controls obscured behind the modal backdrop** (`File sample_contract.pdf`, `Changes (1)`, `Export PDF`, `Pages (2)`, `App options`). Additionally, `exportFileNameInput` (`outline: 2px solid rgba(0,0,0,0), boxShadow: none`) and marketing `Tools` nav button lack any visible focus ring change.
  - **Audit A6 (`axe-core`, `380` total hits across `113` states)**:
    - **Critical `aria-allowed-attr`**: `PhoneBottomSheet` uses `role="region" aria-modal="false"` (`aria-modal` is invalid on `region`).
    - **Serious `nested-interactive`**: `DropZone` / `MoreSheet` / `PhoneClipAvatar` nest `<button>` / `[role="button"]` inside outer `<button>` (`Unfold Clip's corner` inside `Clip, open menu` button; `.bg-accent/10` inside `MoreSheet`).
    - **Serious `label-content-name-mismatch`**: Visible button text differs from `aria-label` on `PaperWork.` home link, file chip (`sample_contract.pdf` vs `"File sample_contract.pdf. Tap for file options."`), `MoreSheet` items, and desktop toolbar buttons.
    - **Serious `scrollable-region-focusable`**: Desktop canvas `.overflow-auto` viewport has no keyboard `tabIndex={0}`.
    - **Moderate `heading-order` & `page-has-heading-one`**: Editor view (`editor_empty`, `editor_sample_pages`) lacks an `<h1>`, and `/merge-pdf`, `/about`, `/404` skip heading levels (`HeadingSkips: 18` states).
- **Fix Direction**: Trap focus inside `ExportModal` and all dialogs (with `aria-modal="true" role="dialog"`); replace `role="region" aria-modal="false"` on `PhoneBottomSheet`; unwrap nested interactive spans/buttons cleanly; add `focus-visible:ring-2` to `exportFileNameInput` and `Tools` dropdown; ensure `aria-label` starts with or omits conflicting visible text; add `<h1>` (visually integrated or `sr-only`) to Editor and fix heading levels on marketing pages.

#### [UX-018] [S2] 1,332-Page Thumbnail Scrolling Drops `51%`–`75%` of Frames & Bottom Sheet Drag Handle Snaps Binary Without Live Scrubbing
- **Confidence**: High
- **OBSERVED**:
  - **Audit A8 (`review/data/a8_fluidity.json`, Chrome 4x & 6x CPU throttle on `360x800`)**:
    - `scroll_large_thumbs_standard_4x`: **`p50 = 33.4ms`**, **`p95 = 99.9ms`**, **`droppedOver33msPct = 51.3%`**, `longestTask = 63ms`.
    - `scroll_large_thumbs_lite_6x`: **`p50 = 66.8ms`**, **`p95 = 133.3ms`**, **`droppedOver33msPct = 75%`**, `longestTask = 108ms`.
    - `pinch_and_pan_standard_4x`: `p50 = 17.6ms`, `p95 = 50.1ms`, `droppedOver33msPct = 34.4%`, `longestTask = 65ms` (`lite_6x`: `p95 = 133.4ms`, `droppedOver33msPct = 38.9%`, `longestTask = 150ms`).
    - `draw_long_stroke_standard_4x`: `p50 = 16.7ms`, `p95 = 50.1ms`, `droppedOver33msPct = 22%`, `longestTask = 79ms` (`lite_6x`: `p95 = 133.4ms`, `24.4%`).
    - `drag_sheet_standard_4x`: Pointer dragging the handle 220px snapped `680 -> 320` on release (`p95 = 83.3ms`, `lite_6x p95 = 166.6ms`, `longestTask = 225ms`); Clip drag (`drag_clip_standard_4x`) snapped cleanly `(292, 676) -> (13, 520)` at `p50 = 16.7ms`, `p95 = 49.9ms`, `droppedOver33msPct = 7.1%`.
- **INFERRED**: Virtualized thumbnail rendering re-renders cards or canvas placeholders synchronously per scroll batch on CPU-constrained mobile devices, causing 2–4x budget overruns when rapidly flicking through 1,332 pages.
- **Fix Direction**: Memoize/defer thumbnail worker jobs with idle cancellation (`AbortController`) during fast scroll velocity, and offload stroke/zoom transforms to compositor GPU layers (`will-change: transform` / batched `requestAnimationFrame`).

---

## Programmatic Audit Summary (`review/data/a1..a9.json`)

| Audit | Scope | Key Measured Result |
|---|---|---|
| **A1 Layout** (`a1_layout.json`) | 113 states | `0` document `horizOverflow` at 100% Tier 1; `8` `outOfBounds` states at **200% phone scale**; `113` `clippedContent` hits; untruncated-without-tooltip text on `All Tools` subtitle, `Sign` legal notice, `More` Install button; `10–30` unreachable controls behind `z-50` bottom sheets & modal backdrops; `overlapPx: 16x44` on phone header at 200%. |
| **A2 Targets** (`a2_targets.json`) | 113 states | `84` phone states (`54` unique buttons `<44px`, smallest `18x18px` page arrows & `24.5px` high file chip) and `29` desktop states (`115` unique `<32px` buttons across diagnostics/labs/chips). `0` wide floating bars `> vw-16`. |
| **A3 Typography** (`a3_typography.json`) | 113 states | `Inter Variable` & `Bricolage Grotesque Variable` loaded cleanly in **100%** of states (`0` fallback misses). Disallowed `font-mono` (`"JetBrains Mono"`) on `About Paper Work` (plus observed on `Security Model` in Tier 2). Multiple `10px–11px` labels/descriptions & non-`tabular-nums` counters. |
| **A4 Contrast & Red** (`a4_contrast.json`) | 113 states | **`940` failures (`268` unique)** including `3.45:1` (`#171614` on `#c53a27` via missing `accent-contrast` token), `3.71:1` dark-mode red text, `2.60:1` dark `paper-500`, `2.52–2.87:1` light `paper-400`. `11` red-accent items on desktop Sample view alone. Keyboard tab escaped `ExportModal` onto 13–20 background buttons; missing ring on `exportFileNameInput` & `Tools`. |
| **A5 Icons** (`a5_icons.json`) | 113 states | Repeated `SlidersHorizontal` SVG shared across `Manage Pages`, `Annotation Tools`, and `Signature Studio`; shared shield-alert across `Smart Redact` & `Clean Document`; size mismatches (`32x38`, `20x20`, `16x16`, `14x14`) & mixed stroke widths (`1px`, `2`). |
| **A6 Accessibility** (`a6_accessibility.json`) | 113 states | **`380` axe-core hits**: Critical `aria-allowed-attr` (`role="region" aria-modal="false"` on sheets); Serious `color-contrast`, `nested-interactive`, `label-content-name-mismatch`, `scrollable-region-focusable`; Moderate `heading-order` (`18` states) & missing `<h1>` in Editor. Missing accessible name hits flagged on WebKit (`iconButtonsMissingName`). |
| **A7 Network / Console** (`a7_network_console.json`) | Capture + Audit | Tier 1 capture: `2,201` console msgs, **`1,054` page errors** (`816` React `#418`, `234` `#423`, `4` `useMascot`), **`0` third-party requests**, **`0` CSP violations**. Verified `#418`/`#423` also reproduce on vanilla clean routes (`task-247`). |
| **A8 Fluidity** (`a8_fluidity.json`) | 14 CDP sessions (4x & 6x) | Smooth tool switching (`p50=16.7ms`, `2%` drops) and Clip drag (`p50=16.7ms`, `7.1%`), but **severe jank** scrolling 1,332 thumbnails (`51.3%` drops @ 4x, `75%` @ 6x) and pinch/pan (`34.4%`–`38.9%` drops @ 4x/6x). |
| **A9 Offline & PWA** (`a9_offline_pwa.json`) | Chrome SW + Manifest | `manifest.json` passes all 10 installability checks & icons HTTP 200. `sw.js` activates (`62` items cached, `hasCmapsCached: false`), **yet offline `/editor` sample load fails with 11 `503` chunk errors & React crash (`useMascot`)** in both audit and vanilla tests. Real corrupt upload (`corrupt_truncated.pdf`) shows Notice alert cleanly. |

---

## Regression Checklist

| Item | Status | Evidence IDs |
|---|---|---|
| Production build excludes `VITE_REVIEW` hooks | **PASS** | Clean `npm run build` (`0` matches in `dist/assets/*.js`) |
| Zero third-party egress & zero CSP violations | **PASS** | `a7_network_console.json` (`0` third-party, `0` CSP) |
| Custom fonts loaded (`Inter` & `Bricolage`) | **PASS** | `a3_typography.json`, `fonts_loaded.json` (`100%` loaded) |
| Offline `/editor` reload + sample edit + export | **FAIL (S0)** | `a9_offline_pwa.json`, `task-420.log` (`11x 503` + `useMascot` crash) |
| Clean console & hydration without React errors | **FAIL (S0)** | `page_errors.json` (`816x #418`, `234x #423`), `task-247.log` |
| Tablet `768px` keeps `Export PDF` in bounds | **FAIL (S0)** | `417_tier2_layout_sample_pages_tablet_light` |
| Phone 200% text scaling without clipping/overlap | **FAIL (S1)** | `218`, `219`, `221`, `285`, `317` |
| WCAG AA contrast (`accent-contrast` & dark/muted) | **FAIL (S1)** | `a4_contrast.json` (`3.45:1` on red CTAs, `3.71:1` dark red, `2.60:1` dark `paper-500`) |
| Modal focus trap & keyboard ring visibility | **FAIL (S1)** | `a4_contrast.json` (`editor_export` 13–20 escaped controls; `exportFileNameInput` no ring) |
| Single Quick Actions overlay & single selection bar | **FAIL (S1)** | `37`, `51`, `52`, `54`, `156` |
| Phone touch targets `>= 44x44px` | **FAIL (S1)** | `a2_targets.json` (`54` unique `<44px` phone buttons) |
| Monospace restricted to 4 allowed contexts | **FAIL (S2)** | `27`, `433`, `a3_typography.json` (`About Paper Work`, `Security Model` headings) |
| Zero emoji glyphs in app UI | **FAIL (S2)** | `153`, `354` (`⚡ Large Doc Mode`) |
| `PhoneBottomSheet` `'peek'` snap & Clip Lab `96px` bench | **UNVERIFIED / ABSENT** | `MISSING.md` |

---

## Screen-by-Screen Scorecard (A–F)

| Area / Route | Grade | Summary Rationale |
|---|---|---|
| **Marketing (Home, Tool Pages, About, Security, 404)** | **B-** | Strong visual personality and layout (`01`, `25`, `26`); docked for SSR React `#418` hydration errors on `/merge-pdf` & `/about`, low-contrast `emerald-600`/`paper-400`/`dark accent`, `404` duplicated sentence (`04`), and unauthorized monospace on `About` (`27`) & `Security Model` (`433`). |
| **Editor Empty & Restorable Session** | **C+** | Clean DropZone hierarchy (`33`), real corrupt-file Notice (`45`), password modal (`46`); docked for squished error icon (`45`/`47`/`48`), clipped top Restore banner behind phone header (`34`), red stamp overuse, and SSR `#418`/`#423` on `/editor`. |
| **Phone Editor Workspace (`360px` / `390px` / `320px`)** | **C-** | Clean canvas clarity when sheets are closed (`35`, `61`), smooth Clip drag (`A8`); docked heavily for `3.45:1` black-on-red CTAs (`189`, `193`), double stacked Quick Actions (`37`), Offline pill covering TopBar (`203`), double overlapping selection toolbars (`51`, `52`), truncated `"sampl..."`/`"Co..."`/`"s"` file chip (`35`, `49`, `406`), and 200% scale breakage (`218`, `219`, `221`). |
| **Phone Bottom Sheets & Tour** | **C-** | Rich feature breadth (`Sign`, `Annotate`, `Pages`, `More`, `Changes`); docked for covering `PhoneBottomNav` (`A1`), `Sign` covering canvas (`193`), missing `'peek'` snap (`MISSING.md`), `aria-allowed-attr` critical axe error, disconnected tour card positions (`213`, `215`, `216`), and `"1 changes"` / `106` / clipped `Edit Text` overlays (`191`, `199`, `209`). |
| **Desktop Editor (`1366px`, `1920px`, `1310px`)** | **B-** | Balanced 3-pane layout (`139`, `357`), crisp dark theme surface depth (`355`, `375`), Forced Colors (`430`); docked for missing `Export` focus trap (`A4`), `Crop` empty right panel (`328`), duplicated sub-panel headers (`326`–`330`), Large Doc sidebar overlap (`153`), collapsed unlabeled top icons at `1310px` (`393`), top-right toolbar occlusion (`156`), and missing `{total}` interpolation (`330`). |
| **Tablet (`768px`) & Landscape (`800x360`)** | **D** | `768px` cuts `Export PDF` completely off-screen (`417`); landscape compresses canvas to ~200px with `<1/2>` pill overlapping document text (`414`). |
| **Export, Offline PWA & Diagnostics / Clip Lab** | **D** | Export progress/warning/diagnostics UX is clean (`146`–`148`, `57`), and Forced Colors passes (`429`/`430`); docked to `D` because real **offline reload fails 11 lazy chunks (`503`) and crashes React (`UX-001`)**, while Settings falsely displays `"Ready Offline"` + `"CMaps: Cached"` (`144`). |

---

## Remaining Unverified / Physical Device Queue
See [REAL_DEVICE_SHOTLIST.md](review/REAL_DEVICE_SHOTLIST.md) for physical iOS Safari / Android Chrome verification (hardware notch/Home Indicator `env(safe-area-inset-*)`, `visualViewport` keyboard resize, Android Share Target WebAPK intent, camera scanner stream, real pinch-zoom physics) and [MISSING.md](review/MISSING.md) for missing `'peek'` snap, `96px` Clip Lab bench, and `202` phone `TextEditModal` tap opening.
