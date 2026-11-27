INDEPENDENT UI/UX REVIEW SUMMARY — PAPER WORK (v1.1.0)
Build/Audit Scope: Local production preview (Chromium 1243 & real WebKit 2359). Audited 113 UI states across A1-A9; visually inspected 448 screenshots + 147 slices under review/. App source untouched; only dev-only review hooks (excluded from clean npm run build) and review/ scripts added. Zero network egress (0 third-party, 0 CSP violations).

TOP RELEASE BLOCKERS (S0)
1. [UX-001] OFFLINE RELOAD CRASHES EDITOR: After Service Worker activates online (62 items cached; /cmaps/ NOT cached), reloading /editor offline returns 503 Service Unavailable for 11 lazy chunks (PhoneShell, SettingsModal, OcrModal, SmartRedactModal, etc.), crashing Sample load with "useMascot must be used within MascotProvider" (blank screen on both phone & desktop vanilla sessions). Meanwhile Settings > Storage falsely reports "Ready Offline" and "CMaps: Cached".
2. [UX-002] SSR HYDRATION MISMATCH (#418/#423): Vanilla loads of /editor, /about, /clip-lab, and mobile /merge-pdf log 816x React #418 and 234x #423 due to SSR Suspense bailouts (<!--$!--> in dist/editor/index.html) and viewport/storage branching before hydration.
3. [UX-003] TABLET 768px CLIPS EXPORT CTA: At 768x1024 (417_tier2_layout_sample_pages_tablet_light), the desktop topbar overflows right and cuts off Export PDF and Changes count completely off-screen.

HIGH-IMPACT UX & ACCESSIBILITY ISSUES (S1)
- [UX-012] Missing "accent-contrast" color in tailwind.config.js causes dark #171614 text on #c53a27 red buttons (3.45:1 contrast, fails WCAG AA 4.5:1) on phone Draw, New Signature, 2.5px, and Place in Center (189, 192, 193).
- [UX-013] Widespread contrast failures (940 hits): dark-mode text-accent (#c53a27 on #0e0d0c = 3.71:1), dark paper-500 (2.60:1), light paper-400 (2.52-2.87:1), Diagnostics PASS (3.11:1) / SKIPPED (2.69:1), Marketing emerald-600 (3.77:1).
- [UX-004] Phone 200% text scale: TopBar overlaps Rename pencil with (1/2) (16x44px overlap) and pushes menu off-screen (218); More Sheet grid truncates every tool to 1 letter ("C...", "C...", "W..", "P...") (219); Export modal pushes actions out of view (221).
- [UX-005] Empty state Restore banner: "Restore unsaved session" clips off the top behind sticky header on phone (34).
- [UX-006] Offline indicator pill: Centered top "Offline Mode" pill directly covers file chip, Changes, and Export edge on phone (203).
- [UX-007] Double Quick Actions on phone: Tapping Clip mounts BOTH QuickActionsPalette on top of PhoneQuickActionsSheet simultaneously (37).
- [UX-008] Selection toolbar collision & clipping: Selecting a signature on phone opens TWO floating toolbars at once with duplicate Delete/Duplicate buttons; top-right/bottom-right positions clip past x=360px on phone (51, 52, 54) and hide behind the right panel on desktop (156).
- [UX-009] Phone sheets & context bar: z-50 sheets block PhoneBottomNav; Sign sheet opens tall covering the PDF canvas (193); Annotate Options button slices off right edge (189); 320px shrinks filename to "s" and clips Options (406).
- [UX-010] Desktop layout gaps: Crop right panel shows zero Apply/Reset buttons (328); Large Doc banner pushes Select:All/Odd/Even over top of thumbnail #1 (153); phone toasts cover <1/2> pill (204, 205); Mobile Spotlight Tour card sits 500px away from target (213, 215, 216).
- [UX-016] Touch targets & icons: 54 unique phone buttons under 44px (18x18px page arrows, 24.5px file chip, 32px rename/export/filter pills). Same Sliders icon reused on Manage Pages, Annotate, and Sign sheets (189, 193, 196). 1310px/1366px desktop hides all top tool labels.
- [UX-017] Accessibility: ExportModal has no focus trap (Tab escapes onto 13-20 background controls); exportFileNameInput & Tools nav lack visible focus rings; critical axe aria-allowed-attr on PhoneBottomSheet (role="region" aria-modal="false"); nested-interactive & label-content-name-mismatch hits; Editor lacks H1.

POLISH & STANDARD COMPLIANCE (S2)
- [UX-011] Long filename overflows horizontally in Export ("Will save as...", 56); Edit text dashed boxes bleed past PDF page right edge (191); phone omits Large Doc badge (49); Notice error icon crushes to ~6px (45); +40% pseudo-locale overlaps BottomNav labels (425).
- [UX-014] Red accent overuse on Ask Clip AI, Changes, neutral More/Clip/File menu icons, Convert/Compress panels, Security cards; inconsistent black primary CTAs in Smart Redact & Compare modals (444, 445).
- [UX-015] Disallowed monospace ("JetBrains Mono") on About (27) and Security Model (433) headings/eyebrows; banned lightning emoji in desktop status bar (153); raw "Page 1 of {total}" string (330); "1 changes" grammar (199); uncapped "106" changes (209); 404 repeated headline sentence (04); missing tabular-nums on counters; desktop Compress/Convert/Watermark/PageNumbers duplicate panel titles twice.
- [UX-018] A8 fluidity (4x/6x CPU throttle): Tool switching is fast (p50=16.7ms, 2% drops), but 1,332-page thumbnail scrolling drops 51.3% frames >33ms at 4x (p95=99.9ms) and 75% at 6x (p95=133.3ms); pinch/pan drops 34.4%-38.9%.

STRENGTHS OBSERVED
- Custom variable fonts (Inter + Bricolage) loaded 100%, strict zero-egress CSP, clean Forced Colors rendering (429, 430), clear Redact warning & jump list (154), and solid Clip pose system.

UNVERIFIED / ABSENT (review/MISSING.md)
- No 'peek' sheet snap exists in PhoneBottomSheet (only 40% half & 85% full).
- Clip Lab lacks a 96px bench (renders 52/64/80px).
- Edit Text modal + keyboard (202) did not open via synthetic canvas box click.
- Real iPhone notch safe-area, native iOS/Android soft keyboards, and WebAPK Share Target need physical devices (review/REAL_DEVICE_SHOTLIST.md).

LOCAL ARTIFACTS
- Full report: review/REVIEW_REPORT.md
- Builder fix prompt: review/CORRECTION_PROMPT.md
- Offline screenshot gallery: npx vite preview --port 4173 (or open review/gallery.html)
