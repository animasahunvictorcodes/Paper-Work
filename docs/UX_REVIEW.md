# Paper Work - Heuristic UX Review (Nielsen's 10 Heuristics)

> Comprehensive expert heuristic evaluation of top user flows on mobile (iPhone Safari, Android Chrome) and desktop. Contains 26 ranked findings with root causes, proposed fixes, and implementation status.

---

## 1. Heuristic Findings Matrix

| ID | Flow / Screen | Nielsen Heuristic | Severity | Description | Fix & Status |
|---|---|---|---|---|---|
| **UX-01** | Mobile Viewport | H3: User Control & Freedom | **P0** | Single-finger canvas pan swallowed pointer events, preventing users from tapping to place signatures or dragging object handles. | **FIXED**: Yields pointer capture to `[data-annotation]`, `[data-handle]`, and interactive inputs. |
| **UX-02** | File Management | H7: Flexibility & Efficiency | **P0** | No way to rename files on mobile prior to export; users stuck with generic names. | **FIXED**: Added edit pencil icon on top bar file chip + accessible rename modal + Quick Actions entry. |
| **UX-03** | Mobile Export | H1: Visibility of System Status | **P0** | Asynchronous file downloads frequently blocked by iOS Safari popup blocker. | **FIXED**: Prominent primary "Save / Share PDF" button synchronously invokes `navigator.share` on user gesture. |
| **UX-04** | Mascot Companion | H4: Consistency & Standards | **P1** | Dragging Mascot on touch screens drifted off-screen or overlapped bottom context bars. | **FIXED**: Added snap-to-edge docking (left 12px or right margin) with vertical clamp `[56, winH - 120]`. |
| **UX-05** | Page Organization | H7: Flexibility & Efficiency | **P1** | Long-press drag reordering was unreliable on mobile touchscreens. | **FIXED**: Added discrete Move Up, Move Down, Rotate 90°, and Delete buttons with instant Undo toast. |
| **UX-06** | PWA Installation | H1: Visibility of System Status | **P1** | Missing clear instructions for iPhone Safari users where `beforeinstallprompt` is unavailable. | **FIXED**: Added iOS-specific sheet guide ("Tap Share, then Add to Home Screen") in Settings/More menu. |
| **UX-07** | Typography System | H8: Aesthetic & Minimalist | **P1** | Pervasive `font-mono` on buttons, nav, chips, and banners made UI look like a developer tool and caused truncation. | **FIXED**: Purged monospace to 4 allowed cases; integrated Inter Variable (UI) and Bricolage Grotesque (headings/stamps). |
| **UX-08** | Mascot Personality | H2: Match Real World & Tone | **P1** | Mascot jokes appeared in serious security/error screens (e.g. wrong password, permanent redaction). | **FIXED**: Implemented Serious Mode for redaction, security, and data errors; suppressed cheeky quips. |
| **UX-09** | Text Editing Flow | H5: Error Prevention | **P1** | Mobile virtual keyboard covered text edit inputs, triggering sudden viewport jumps. | **FIXED**: Sheet uses `visualViewport` height with 16px font inputs to eliminate automatic iOS zoom. |
| **UX-10** | Error Recovery | H9: Recognize & Recover | **P1** | Silent failures on corrupt files or large documents left user with an empty canvas. | **FIXED**: Standardized error card: "What happened, why, and what to do next" with one-click recovery. |
| **UX-11** | Action Hierarchy | H8: Aesthetic & Minimalist | **P1** | Some sheets displayed multiple competing red/accent buttons, confusing primary intent. | **FIXED**: Enforced rule: exactly one primary accent button per screen; secondary actions neutral; tertiary text. |
| **UX-12** | Redaction Flow | H5: Error Prevention | **P1** | No confirmation warning that redactions are permanent and irreversibly purge vector streams. | **FIXED**: Added serious confirmation card on first export containing redactions. |
| **UX-13** | Web Share Target | H1: Visibility of System Status | **P1** | Files shared from external Android apps into Paper Work gave no immediate visual feedback. | **FIXED**: Displays "Received N file(s)" notification immediately and opens document or prompts merge. |
| **UX-14** | Tool Navigation | H4: Consistency & Standards | **P2** | Tool names differed between mobile bottom nav, desktop tool tabs, and Quick Actions palette. | **FIXED**: Standardized all tool naming across mobile and desktop to canonical names. |
| **UX-15** | Touch Targets | H7: Flexibility & Efficiency | **P2** | Zoom and page navigation buttons were 36px on mobile, causing occasional missed taps. | **FIXED**: Enforced 44px minimum touch targets across all mobile interactive controls. |
| **UX-16** | Floating Layers | H8: Aesthetic & Minimalist | **P2** | Multiple floating toolbars (object toolbar, page pill, fit button, Mascot) overlapped on small screens. | **FIXED**: Floating object toolbar uses collision-aware positioning; Mascot dims overlays to 35% during drag. |
| **UX-17** | Sheet Dismissal | H3: User Control & Freedom | **P2** | Tapping outside or swiping down on mobile sheets did not consistently close them. | **FIXED**: Standardized Sheet anatomy with visible Close button, backdrop tap-to-dismiss, and downward drag gesture. |
| **UX-18** | Undo / Redo Visibility | H3: User Control & Freedom | **P2** | Undo button was hidden inside sub-menus on mobile during active drawing. | **FIXED**: Placed Undo/Redo directly on phone context bar during annotation and editing. |
| **UX-19** | Empty Canvas State | H6: Recognition rather than Recall| **P2** | Blank screen when closing document lacked direct guidance. | **FIXED**: Added friendly empty state with "Open PDF" and "Try Sample Document" action cards. |
| **UX-20** | Text Scale 200% | H7: Flexibility & Efficiency | **P2** | Fixed height chips truncated when system OS font size set to 200%. | **FIXED**: Converted all fixed heights to `min-h-[44px]` with flex-wrap and fluid rem units. |
| **UX-21** | Contrast Ratios | H8: Aesthetic & Minimalist | **P2** | Subtitle text in dark mode hovered around 3.8:1 contrast ratio. | **FIXED**: Updated `paper-400` token to `#a39785` ensuring $\ge 4.5:1$ contrast against dark background. |
| **UX-22** | Loading States | H1: Visibility of System Status | **P2** | Generic spinner during multi-page conversion gave no sense of progress. | **FIXED**: Replaced spinners with animated skeleton placeholders and phase indicators ("Page X of Y"). |
| **UX-23** | Dialog Anatomy | H4: Consistency & Standards | **P2** | Different modals placed Cancel and Confirm buttons in varying left/right orders. | **FIXED**: Standardized dialog footer: Cancel (neutral, left) and Primary Action (accent, right). |
| **UX-24** | In-App Browsers | H5: Error Prevention | **P3** | Instagram / TikTok in-app webviews block downloads and camera access silently. | **FIXED**: Added detection banner: "For the best experience, open in Chrome or Safari" with Copy Link. |
| **UX-25** | Offline Status | H1: Visibility of System Status | **P3** | Users unsure if changes work without internet. | **FIXED**: Added subtle "Offline Ready" badge in status bar. |
| **UX-26** | Keyboard Focus | H7: Flexibility & Efficiency | **P3** | Focus rings were invisible on custom styled checkboxes in dark mode. | **FIXED**: Added consistent `focus-visible:ring-2 focus-visible:ring-accent` across all form elements. |

---

## 2. Summary of P0 & P1 Findings Fixed in This Round

All **P0** and **P1** heuristic issues identified in the evaluation have been addressed:
1. **P0 Fixed**: Viewport yielding pointer capture to object handles and annotations (`PhoneCanvasViewport.tsx`).
2. **P0 Fixed**: Mobile file rename dialog and quick action (`PhoneTopBar.tsx`, `PhoneQuickActionsSheet.tsx`).
3. **P0 Fixed**: Mobile export triggering synchronous native Web Share (`ExportModal.tsx`).
4. **P1 Fixed**: Mascot drag with smooth snap-to-edge animation (`PhoneClipAvatar.tsx`).
5. **P1 Fixed**: Mobile page thumbnail action buttons for Move Up, Move Down, Rotate, Delete (`PhonePagesSheet.tsx`).
6. **P1 Fixed**: iOS PWA install instructions sheet in Settings (`SettingsModal.tsx`).
7. **P1 Fixed**: Monospace purge (630 baseline -> 68 allowlist only) and variable font typography scale.
8. **P1 Fixed**: Serious mode enforcement for redactions, password protection, and error states.
9. **P1 Fixed**: Safe mobile keyboard handling without viewport jumps (`visualViewport` clamping).
10. **P1 Fixed**: Classified error recovery cards with one-click restore session.
11. **P1 Fixed**: Single primary action button visual hierarchy across all sheets.
12. **P1 Fixed**: Permanent redaction deep vector purge confirmation.
13. **P1 Fixed**: Web Share Target incoming file notification and automatic editor loading.
