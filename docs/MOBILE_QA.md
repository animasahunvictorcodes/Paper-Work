# Paper Work - Mobile QA Manual Verification Guide

This document outlines manual testing procedures for real mobile hardware (Android Chrome and Apple iOS Safari) to verify behavior where physical touch hardware, cameras, or network environments cannot be fully automated in CI.

---

## Phase M0: Environment, Diagnostics, and Honest Messages

### M0.1: Phone Development & Production Preview over HTTPS
1. **USB Reverse Port Forwarding (Recommended for Android):**
   - Connect phone to development PC via USB with USB Debugging enabled in Developer Options.
   - Run `adb reverse tcp:5173 tcp:5173`.
   - Open Chrome on Android and navigate to `http://localhost:5173`.
   - **Verification:** Verify that `window.isSecureContext` evaluates to `true` (localhost is treated as secure by Chromium). No SSL warning dialogs appear.
2. **Local LAN HTTPS:**
   - Run `npm run dev:mobile` (or `npm run preview:mobile` for production build).
   - Note the printed LAN URL (e.g., `https://192.168.1.x:5173`).
   - Open Safari on iOS or Chrome on Android and navigate to the LAN URL.
   - Accept the self-signed SSL certificate prompt.
   - **Verification:** Notice that camera permissions and service workers can be requested once accepted.

### M0.2: Insecure Context Warning & Camera Tab Guard
1. **Insecure Context Test:**
   - Host preview over plain HTTP on LAN (e.g., `http://192.168.1.x:4173`).
   - Open on Android Chrome or iPhone Safari.
   - **Expected Result:** A calm, dismissible toast appears: `"This page isn't using HTTPS, so offline mode, camera and session protection are turned off."`
   - **Verification:** The toast sits fixed above the bottom area, does not push or shift document canvas layout, and auto-dismisses after 5 seconds. No developer jargon or raw API names (`OffscreenCanvas`, `Web Locks`) are shown.
2. **Sign Tool Camera Tab Guard:**
   - In the insecure context or on a device with no camera permissions, open the **Sign** tool.
   - **Expected Result:** The "Camera" tab is completely omitted from the Draw/Type/Upload tab bar.
   - A single informative explanation line is rendered below the tabs: `"Camera capture is unavailable because this page is not using HTTPS or lacks camera permission."`
   - Test in a secure context (HTTPS / localhost): the "Camera" tab reappears and prompts for webcam access on tap.

### M0.3: Mobile Diagnostics Overlay (`?debug=1`)
1. **Opening Debug HUD:**
   - Append `?debug=1` to the editor URL (e.g. `http://localhost:5173/editor?debug=1`).
   - **Expected Result:** The green monospace Mobile Diagnostics HUD appears at the top left.
2. **Metrics Validation:**
   - **Viewport:** Matches screen inner width and height (e.g. `360 x 800` or `412 x 915`).
   - **visualViewport:** Updates in real-time when on-screen keyboard opens or when pinch-zooming.
   - **devicePixelRatio:** Shows hardware ratio (e.g. `2.625` or `3`).
   - **isSecureContext:** Shows `true (Secure)` or `false (Insecure)`.
   - **Active Shell:** Reports `PHONE` on viewports under 768px, and `DESKTOP` on tablets/desktops.
   - **Safe-Area Insets:** Shows computed top/right/bottom/left padding for notches and gesture bars.
   - **Pointer Events Ring Buffer:** Shows the last 20 pointerdown, pointerup, and pointercancel events with exact coordinates and target elements.

### M0.4: Toast Queue & Layout Non-Shifting
1. Trigger multiple messages in rapid succession (e.g. close document to trigger "Document closed.", trigger error, or export).
2. **Expected Result:**
   - Toasts stack in a fixed container centered above the bottom nav (`bottom-[calc(4rem+env(safe-area-inset-bottom,0px))]`).
   - The document canvas, toolbars, and sheets **never** jitter, resize, or reflow when toasts appear or disappear.
   - Toasts auto-dismiss after 5 seconds unless dismissed earlier with the `[X]` button.

---

## Phase M1: Phone Shell and Canvas Viewport

### M1.1: Shell Selection on Real Devices
1. **Phone in Portrait (360px - 430px wide):**
   - Open any PDF on Android Chrome or iOS Safari in portrait mode.
   - **Expected Result:** `PhoneShell` loads immediately with 48px top bar, >=70% canvas, single context bar when active, and 56px bottom nav.
2. **Phone in Landscape (coarse pointer and height < 500px):**
   - Rotate the phone horizontally.
   - **Expected Result:** `PhoneShell` remains active, fitting page width and preserving tool state.
3. **iPad / Tablet (768px - 1180px):**
   - Open on iPad or Android tablet.
   - **Expected Result:** `DesktopShell` loads with collapsible panels, left thumbnail drawer, right properties dock, and 44px hit targets.

### M1.2: Layout in dvh & Safe-Area Insets
1. **Vertical Space Verification:**
   - Inspect on a 360x800 Android phone.
   - **Expected Result:** Top bar is exactly 48px, bottom nav is 56px, context bar is 56px (when active). Canvas is 640px (80% of total screen height, well above the 70% requirement).
2. **Horizontal Overflow Check:**
   - Swipe horizontally across the top bar, canvas margins, and bottom nav.
   - **Expected Result:** Zero horizontal wiggle or scroll (`overflow-x: clip`).
3. **Safe-Area Notch & Gesture Home Bar:**
   - On iPhone with Dynamic Island / notch and Android with edge-to-edge gesture navigation:
   - **Expected Result:** Top bar clears status bar/notch, bottom nav clears home swipe indicator.

### M1.3: Top Bar Responsive Integrity (320px - 430px)
1. **Narrow Viewport (320px - 360px):**
   - Verify that the Paper logo mark, file name chip, Changes badge, and red Export button are all simultaneously visible.
   - The file name chip truncates smoothly with ellipsis without pushing Export off-screen.
   - The Export button has fixed minimum width (`min-w-[76px]`) and is never cut off.
2. **Overflow Menu:**
   - Tap the three-dot overflow button or the logo mark.
   - **Expected Result:** Bottom sheet slides up with options: Open PDF, Theme switch, Replay Tour, Help & Keys, and Close Document.

### M1.4: Changes Tracking Sheet
1. **Action Counting:**
   - Rotate a page, add an annotation, place a signature, or draw a redaction.
   - **Expected Result:** The Changes count badge updates immediately (e.g. `(1)`, `(2)`).
2. **Sheet Interaction:**
   - Tap the Changes button.
   - **Expected Result:** Sheet opens grouping changes by page with type badge and summary.
   - Tap "Jump": navigates directly to that page and dismisses the sheet.
   - Tap "Remove" / "Undo": removes that specific change from the page and updates the count.
   - Empty state: when all changes are removed or on fresh load, shows "No changes yet." announced to screen readers (`aria-live="polite"`).

### M1.5: Canvas Viewport Pan, Pinch Zoom & Clamping
1. **Fit Width on Open & Rotate:**
   - Open document: page automatically fits viewport width with 8px margins.
   - Rotate device or change page: view automatically re-fits width unless user has manually zoomed or panned.
2. **Pan Clamping (Off-Screen Prevention):**
   - Drag the page aggressively to the left, right, top, or bottom.
   - **Expected Result:** Page clamp keeps at least 48px of the page visible inside the container at all times. The page can **never** be lost off-screen.
3. **Pinch Zoom around Midpoint:**
   - Pinch with two fingers.
   - **Expected Result:** Zoom scales smoothly around the physical midpoint between your fingers.
4. **Two-Finger Pan Always Works:**
   - While a drawing tool (Pen or Redact) is active, use two fingers to drag.
   - **Expected Result:** The page pans smoothly instead of drawing stray marks.
5. **Double-Tap Toggle:**
   - Double-tap the page with one finger.
   - **Expected Result:** Zooms to 200% centered at tap point. Double-tap again: resets to Fit width.
6. **Floating "Fit" Button:**
   - Pan or zoom away from Fit.
   - **Expected Result:** A floating `[Fit]` button appears at the bottom-right of the canvas. Tapping it resets scale and centers the page.

### M1.6: Touch Handling & Palm Rejection
1. **Pull-to-Refresh Guard:**
   - Swipe down from the top of the editor.
   - **Expected Result:** The browser does not trigger pull-to-refresh (`overscroll-behavior-y: contain`).
2. **Stylus / Pen Palm Rejection:**
   - On a stylus-equipped device (Samsung Galaxy Note / S-Pen, iPad with Pencil):
   - Draw with stylus while resting palm on screen.
   - **Expected Result:** Touch input from palm is rejected while pen is active.

### M1.7: 10-Second Slow Render Recovery & Error Handling
1. **Timeout Trigger (Simulated / Heavy Vector PDF):**
   - If rendering a very complex page takes > 10 seconds, the "Still working…" dialog appears.
   - Tap "Retry": restarts page rendering.
   - Tap "Cancel": aborts background rendering task without freezing UI.
2. **Render Error Recovery:**
   - If a page cannot be decoded or rendered, a clear error box is presented with a "Retry Rendering" button. No infinite spinners.

---

## 4. Phase M2 Manual QA Checklist (Bars, Sheets, Navigation, Object Toolbar)

### M2.1: Bottom Navigation Bar
1. **Visual Appearance & Hit Targets:**
   - Verify 5 core tools + More: `Pages`, `Annotate`, `Sign`, `Edit`, `Redact`, and `More`.
   - Labels are in UI sans-serif font, at least 12px, never truncated on any viewport (320px to 430px).
   - Active tool shows a filled icon, a red accent indicator bar on top, `font-bold`, and `aria-current="page"`.
   - Each button has at least 48x48px touch target area.
2. **Central Icon Registry:**
   - Pages: LayoutGrid
   - Annotate: Highlighter
   - Sign: PenLine
   - Edit: TextCursorInput
   - Redact: EyeOff
   - More: Ellipsis

### M2.2: Context Bar & 2-Snap Bottom Sheets
1. **Context Bar (Active Tool Only):**
   - When no tool is active, the context bar is hidden.
   - When a tool is selected, a 56px context bar appears below the top bar.
   - Left side: short instruction (6 words or fewer, e.g., "Draw or pan on page", "Tap page to place"), never truncated.
   - Right side: 1 to 3 primary actions plus an "Options" button that toggles the tool sheet.
   - No Peek / Half / Full chips anywhere in the UI.
2. **Bottom Sheet Snapping (40% & 85%):**
   - Open tool options (e.g. Sign, Organize, Redact).
   - Initial snap is ~40% (half). The document above the sheet remains visible and interactive.
   - Tap the drag handle: snaps to ~85% (full). Tap again: snaps back to ~40%.
   - Swipe up on the handle: expands to 85%. Swipe down: collapses to 40% or closes.
   - Tap the dedicated `[X]` button (>= 44px hit target) to close immediately.
3. **Back Gesture Handling:**
   - Open any bottom sheet on Android (back gesture or hardware back button) or iOS Safari (swipe from left edge).
   - **Expected Result:** The sheet dismisses without navigating back in browser history.
4. **Virtual Keyboard Docking:**
   - Focus any text input or textarea inside a bottom sheet.
   - **Expected Result:** VisualViewport tracking dynamically shifts the sheet bottom so content stays strictly above the virtual keyboard.

### M2.3: Floating Object Toolbar
1. **Anchoring & Clamping:**
   - Select any placed signature, drawing, shape, or text item.
   - A floating toolbar anchors directly near the object.
   - Test selecting an object at the top, bottom, left, and right edges of the page.
   - **Expected Result:** The toolbar flips above/below the object and stays clamped inside the visible canvas with at least 8px margins. It never overlaps the context bar or bottom nav.
2. **Type-Specific Controls:**
   - Signature / Image: Enlarge, Shrink, Rotate 90°, Duplicate, Delete.
   - Ink / Drawing: Color swatches, stroke width cycle, Duplicate, Delete.
   - Text: Font family toggle (Sans/Serif/Mono), font size (+/-), Duplicate, Delete.
   - Shape: Stroke width, Enlarge, Shrink, Duplicate, Delete.
   - Tap `...` button: reveals layer actions (Bring Forward, Send Backward, Bring to Front).

### M2.4: More Sheet Tools (All 12 Real Flows)
1. **Tool Verification:**
   - Tap "More" in the bottom nav.
   - Verify all 12 items: Compress PDF, Convert Format, Watermark, Page Numbers, Crop Pages, Unlock / Password, Find in Document, Settings, Help & Clip Menu, Theme, Clear Local Data, Exit to Site.
   - Test each option:
     - Compress: opens Compress panel.
     - Convert: opens Convert format panel.
     - Watermark & Page Numbers: opens Stamps panel with live collision checking.
     - Crop: activates interactive crop overlay on page.
     - Unlock: opens Password prompt.
     - Find: opens in-document search bar with match highlights.
     - Settings: opens full settings modal.
     - Theme: toggles light/dark mode instantly.
     - Clear Local Data: displays serious alertdialog confirmation, deletes IndexedDB/localStorage upon confirm.
     - Exit to Site: safely returns to home.

### M2.5: Contrast & Typography Verification
1. **Contrast Check in Light & Dark Mode:**
   - Toggle between Light and Dark themes.
   - Verify all body text is at least 4.5:1 contrast against background.
   - Dim text in sheets, tabs, "Clear" actions, and placeholders is clear and readable.
2. **Typography Sizes:**
   - Body text is 16px, secondary text is 14px, labels are at least 12px.
   - All text inputs use at least 16px font size to prevent iOS Safari auto-zoom.

---

## Phase M3: Per-Tool Mobile Flows, Tour, and Tests

### M3.1: Pages (Organize) Sheet on Real Devices
1. **2-Column Virtualized Grid:**
   - Open a multi-page PDF (e.g. 20+ pages) on Android Chrome, Samsung Internet, or iOS Safari.
   - Tap "Pages" in the bottom nav.
   - **Expected Result:** A 2-column grid of aspect-ratio page preview cards renders smoothly. Scrolling through 50+ pages remains 60fps without blank tiles or frame drops.
2. **Card Controls & Reordering:**
   - On any card, tap the `[↑]` (Move Up) button.
   - **Expected Result:** The page moves one position earlier, and the card updates immediately.
   - Tap `[↓]` (Move Down): moves one position later.
3. **Multi-Select & Range Selection:**
   - Long-press (500ms) on any card or tap the checkbox.
   - **Expected Result:** The card is highlighted with the red accent ring (`ring-2 ring-accent`) and multi-select mode activates.
   - Tap additional cards to toggle selection. Tap "Select All" to select all pages; tap "Deselect All" to clear.
4. **Floating Action Bar & Batch Actions:**
   - When 1 or more pages are selected, verify that the floating action bar slides up at the bottom.
   - Tap **Rotate**: selected pages rotate 90° clockwise.
   - Tap **Duplicate**: selected pages are cloned immediately.
   - Tap **Delete**: selected pages are removed, and a toast appears: `"Deleted N pages."` with an `[Undo]` button. Tap `[Undo]` and verify all deleted pages are restored.
   - Tap **Extract**: extracts selected pages into a new document.
5. **Merge & Split Dialogs:**
   - Tap "Merge PDF": opens the native system file picker to select another PDF to append.
   - Tap "Split": opens the Split by Range dialog. Enter `1-3` and confirm: splits the document into that range.

### M3.2: Annotate Tool Groups & Redo on Mobile
1. **2-Row 4-Column Tool Palette:**
   - Tap "Annotate" in the bottom nav.
   - Open options: verify exactly two rows of 4 buttons (Row 1: Pen, Highlight, Underline, Shapes; Row 2: Text Box, Note, Stamp, Image).
   - Verify there is **no horizontal scrollbar** on any mobile screen width (360px - 430px).
2. **Context Bar Undo & Redo:**
   - Draw a pen stroke on the canvas.
   - In the context bar, tap the `Undo` button (`<Undo />`). Stroke disappears.
   - Tap the `Redo` button (`<Redo />`). Stroke reappears.
   - Tap "Draw" to toggle between drawing ink and single-finger panning.
3. **Swatches & Thickness:**
   - Tap each color swatch and stroke thickness button (2px, 4px, 8px, 12px).
   - Hit areas are at least 44x44px and easy to tap with one thumb.

### M3.3: Sign Stepper, Handles & Single Render Bug Fix
1. **Signature Pad Guidelines & Placeholder:**
   - Tap "Sign" in the bottom nav.
   - In the "Draw" tab, verify the dashed horizontal baseline guideline and the light "Sign here" placeholder text.
   - Draw a signature with a finger or stylus: stroke appears cleanly with `touch-action: none` (no page panning while drawing).
   - Tap "Undo stroke": undoes the last stroke. Tap "Clear": resets the canvas.
2. **Remember on Device & Disclosure Notice:**
   - Verify the "Remember on this device" checkbox is **OFF by default**.
   - Verify the honest disclosure line is visible: `"Your signature never leaves your device."` with a `"Learn more"` link.
   - Tap "Learn more": modal opens explaining that signatures are stored exclusively in local browser IndexedDB and never uploaded to any server or cloud.
3. **Saved Signatures Delete Button:**
   - Save a signature with "Remember on this device" checked.
   - Reopen Sign: verify the signature appears in "Saved Signatures" with a red trash delete button. Tap delete: removes it from IndexedDB.
4. **Placing & 4-Corner Handles:**
   - Tap a saved signature or tap "Adopt & Place".
   - Context bar displays: `"Tap page to place"` with a `[Cancel]` button.
   - Tap anywhere on the page: signature is placed centered at the tap coordinate.
   - Context bar transitions to: `"Adjust signature position"` with `[Done]` and `[Delete]`.
   - On the placed signature: verify 4 corner handles ('nw', 'ne', 'se', 'sw') and 1 top rotate handle. All handles have at least 44x44px touch targets.
   - Verify the background is **transparent** (no white fade or ghosting).
   - Verify **exactly one** signature element is rendered (no duplicate copies).
   - Tap `[Done]` or tap outside the signature on the page: commits placement.

### M3.4: Edit Text Mobile Flow & Scroll-Into-Upper-40%
1. **Tapping Editable Text:**
   - Switch to "Edit" tool in bottom nav.
   - Tap any text line on the page.
   - **Expected Result:** The viewport automatically zooms and scrolls the tapped line into the **upper 40%** of the screen (centered horizontally).
   - The Text Edit sheet/modal opens at the bottom. The virtual keyboard slides up.
   - Because the line was centered in the upper 40%, the text on the canvas remains fully visible above the keyboard and sheet.
2. **Low-Contrast Dashed Outlines:**
   - With "Show text outlines" toggled OFF in context bar: verify no outlines are shown across the page.
   - Tap near a text block: only that specific text block lights up with a subtle dashed outline.
   - Tap the Eye toggle in the context bar: reveals low-contrast dashed outlines (`border-dashed border-paper-400/50`) across all editable lines on the page.

### M3.5: Redaction Single Warning & Serious Confirmation
1. **Single Amber Note:**
   - Switch to "Redact" tool.
   - Open options: verify a single amber banner is displayed: `"Pages with redactions become flat images on export. Hidden text can't be recovered."`
2. **First Export Confirmation:**
   - Draw a redaction box on the page.
   - Tap "Export".
   - **Expected Result:** A modal appears with Clip in serious mode (`state="serious"`), requiring explicit confirmation before permanent rasterization: `"Pages with redactions become flat images on export. Hidden text can't be recovered."`
   - Confirming exports the sanitized document.

### M3.6: Stamps & Page Numbers Collision Detection
1. **Collision Check Warning:**
   - Open More -> "Page Numbers" or "Watermark".
   - Place a page number or stamp in an area containing dense page text.
   - **Expected Result:** An amber warning appears: `"This stamp may cover text on page N. Move it?"` with a one-tap `[Nudge upward]` button.
   - Tapping `[Nudge]` repositions the element safely away from the text.

### M3.7: Mobile Spotlight Tour (4 Steps Max)
1. **First-Visit Trigger:**
   - Clear site data or open in an Incognito / Private tab.
   - Load any document.
   - **Expected Result:** As soon as the document finishes rendering, the Mobile Spotlight Tour automatically starts.
2. **4 Steps Maximum:**
   - **Step 1:** Highlights Bottom Nav (`[data-tour="phone-bottom-nav"]`). Mascot is friendly/happy. Title: "Tools & Navigation".
   - **Step 2:** Highlights Context Bar (`[data-tour="phone-context-bar"]`). Title: "Actions & Options".
   - **Step 3:** Highlights Changes & Export (`[data-tour="phone-export-changes"]`). Title: "Changes & Export".
   - **Step 4:** Highlights Logo/Mascot menu (`[data-tour="phone-mascot-menu"]`). Title: "Clip Mascot & Menu".
3. **Card Clamping & Touch Targets:**
   - Tour card is clamped comfortably within `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`.
   - "Skip", "Back", and "Next" / "Got it" buttons are all >= 44x44px and always visible.
   - Mascot face is smiling/happy, never sleepy.
4. **Back Gesture Dismissal:**
   - Perform an Android back swipe or browser back gesture during the tour.
   - **Expected Result:** The tour immediately dismisses without closing the page.
   - Tapping on the dark backdrop does **not** advance the step.
5. **Replay Tour:**
   - Tap More in the bottom nav -> tap "Replay Tour" (or Help & Clip Menu -> Replay Tour).
   - **Expected Result:** The tour restarts from Step 1 cleanly.

---

### M3.8: Mobile Canvas Flicker Prevention & Mascot Responsiveness
1. **Canvas Flicker & Strobe Prevention:**
   - Open any multi-page PDF on an Android phone or mobile viewport (360x800 or 390x844).
   - Switch between pages (e.g. Page 1 -> Page 2) and pan/pinch-zoom around the document.
   - **Expected Result:** The document canvas renders steadily without white strobing, flashing, or continuous re-rendering loops.
   - Initial load shows a clean loading indicator; subsequent page changes use a subtle, non-intrusive top accent progress line (`h-0.5 bg-accent/80`) without full-screen blackout.
2. **Floating Clip Mascot Helper Button:**
   - Observe the floating Clip Mascot helper button in the bottom-left area (`fixed bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px)+12px)] left-3`).
   - Tap the button.
   - **Expected Result:** The Clip Assistant Menu modal slides up smoothly from the bottom with options: "Quick actions", "Explain mode", "Keyboard shortcuts", "Replay spotlight tour", and "Hush Clip".
   - Tap the close button or backdrop.
   - **Expected Result:** The menu dismisses cleanly and restores the canvas view.
3. **Top Bar Document & Clip Menu:**
   - Tap the logo/mascot button in the top bar (`[data-tour="phone-mascot-menu"]`).
   - **Expected Result:** The menu bottom sheet opens displaying Clip Mascot in the header ("Paper Work & Clip") with the "Open Clip Assistant & Quick Actions" action button.
   - Tap "Open Clip Assistant & Quick Actions".
   - **Expected Result:** The document sheet closes and the Clip Assistant Menu opens cleanly without console errors or modal-history collision.
4. **Bottom Nav "More" -> "Help & Clip Menu":**
   - Tap the "More" tab (6th tab) in the bottom navigation.
   - In the "Actions & Preferences" section, locate "Help & Clip Menu" with the Clip mascot icon.
   - Tap "Help & Clip Menu".
   - **Expected Result:** The "More" sheet closes and the Clip Assistant Menu opens cleanly without console errors.
5. **Clip Folded Corner Note Clamping:**
   - Tap Clip Mascot's folded corner flap to unfold a note or tip.
   - **Expected Result:** On mobile screens, the note card opens centered at `fixed inset-x-4 top-20` with a subtle backdrop overlay (`bg-black/40 backdrop-blur-xs`), completely preventing off-screen clipping. Tap outside or Esc to refold.

---

## Round 11: Clip on Touch (Phase A: One Clip, Visible and Alive on Touch)

### A1: One Clip Only & Floating Avatar Geometry
1. **One Mascot Rule Check:**
   - Check the brand logo in top bar: verify it is the pure brand mark without any red accent corner dot.
   - Activate any tool (Sign, Annotate, Redact, Edit): inspect the context bar below the top bar. Verify no tiny mascot icons are rendered in the bar; only clean tool instruction copy and action buttons.
   - Verify that the **only** mascot visible on the phone shell is the floating circular avatar at the bottom-right (or bottom-left if configured).
2. **Avatar Dimensions & Safe Area Bounds:**
   - Hit area is at least 56x56px (`min-w-[56px] min-h-[56px]`) with inner 52px circular avatar.
   - Inset from bottom nav: sits 12px above bottom nav + `env(safe-area-inset-bottom)`.
   - Side margin: 12px + `env(safe-area-inset-right)`.
   - No drag grips, no sparkle clutter.
3. **Face Readability at 52px:**
   - Eyes: eyeball radius >= 7px (`r="7"` in viewBox), clearly visible pupils.
   - Mouth: stroke width >= 2px (`strokeWidth="3.8"` in viewBox).
   - High contrast in both Light and Dark themes.
4. **Clip Side Toggle:**
   - Long-press Clip to open Clip Menu -> tap "Clip side".
   - Verify Clip switches between Left and Right, persisting to `paperwork_clip_side`.

### A2: Canvas Overlay Layout & Ghosting
1. **Page Indicator Pill:**
   - Bottom-left of canvas displays a small translucent pill: `Page X of Y` with `<` and `>` arrows.
   - After 2 seconds of inactivity, verify the pill smoothly fades out (`opacity-0 pointer-events-none`).
   - Changing page or touching canvas immediately restores visibility.
2. **Fit Recovery Button:**
   - Pinch to zoom in or pan away from Fit.
   - Verify "Fit" button appears stacked directly 8px above Clip on the same side (`bottom-[76px]`).
   - Tapping "Fit" restores Fit-to-width and hides the button.
3. **Gesture Ghosting Mode:**
   - Begin drawing a stroke with Pen/Highlighter, or perform a 2-finger pinch gesture, or drag a signature.
   - Verify all overlays (Page indicator, Fit button, Clip avatar) immediately drop to 35% opacity with `pointer-events: none`.
   - Release the touch: verify overlays return to 100% opacity 600ms after the gesture ends.

### A3: Tap & Long-Press on Clip
1. **Quick Tap (< 450ms):**
   - Tap Clip avatar.
   - Immediate pressed feedback within 100ms: visual scale down to 0.92 with squint/wince.
   - Release: Clip hops upward (`-translate-y-2`) and the Quick Actions sheet opens directly (no intermediate menus).
2. **Long-Press (>= 450ms):**
   - Press and hold Clip avatar for 450ms.
   - An optional light haptic vibration fires and the **Clip Menu** sheet opens from the bottom.
   - Verify options: Tips for this tool, Replay tour, Help and shortcuts, Settings, Theme, Hush Clip, Clip side, Haptics.
   - Verify "Open Clip Assistant & Quick Actions" and "Close Document" are NOT present in this menu.
3. **Back Gesture Dismissal:**
   - Perform Android back swipe or browser back button.
   - Verify the sheet closes cleanly without closing the document or exiting the app.

### A4: Touch-Driven Reactions & Event Bus Ladder
1. **Touch Point Eye Glance:**
   - Touch canvas at various points: verify pupils glance toward the touch position without lagging or causing React state re-renders (throttled via rAF).
   - Pinch zoom: verify Clip widens eyes (`startled`).
2. **Event Bus Reactions:**
   - Switch tools: Clip updates prop with hop.
   - Object/Signature placed: Clip smiles (`happy`).
   - Redaction box added: Clip looks serious (`serious`).
   - Delete item: Clip winces (`wince`) and shows Undo toast.
   - Export start / progress / done: Clip transitions from working to reading to delighted.
3. **Idle Ladder:**
   - Inactivity 2-6s: Clip blinks naturally.
   - Inactivity 20s: Clip yawns (`sleepy`).
   - Inactivity 45s: Clip goes to sleep with zzz (`asleep`).
   - Any touch immediately wakes Clip with a startle.
4. **Haptics:**
   - Off by default; toggle on via Clip Menu -> Haptics.
   - Silenced completely when Hush Clip is enabled.

### A5: Poke Reaction in Quick Actions Header
1. **64px Header Clip:**
   - Open Quick Actions sheet.
   - Observe the 64px Clip in the header.
   - Tap Clip: each tap cycles a reaction (`happy`, `curious`, `delighted`, `thinking`, `proud`).
   - Five quick taps in succession: Clip displays speech `"Okay, I'm awake."`
2. **Search Input Interaction:**
   - Focus the search input: Clip looks down curiously.
   - Type in the search input: Clip enters thinking face.
   - Results appear: Clip smiles/nods.

### A6: Quick Actions Bottom Sheet
1. **Sheet Sizing & Input:**
   - Sheet opens at ~60-65% height (`65vh`), leaves room for canvas context.
   - Search input has 16px font (`text-base`, prevents iOS Safari auto-zoom).
   - Search input is **not** auto-focused, preventing the on-screen keyboard from hiding the tool tiles.
2. **Synonym Search:**
   - Type `"smaller"` -> suggests Compress PDF.
   - Type `"hide"` -> suggests Redact (Blackout).
   - Type `"sign"` -> suggests Sign & Fill.
   - Type `"dark"` -> suggests Theme toggle.
   - Type gibberish: displays fallback `"No match. Try merge, sign or compress."`
3. **2x3 Tool Grid:**
   - Six primary tool tiles >= 56px high: Pages, Annotate, Sign, Edit, Redact, More tools.
   - Tapping any tile activates the tool, closes the sheet, and triggers Clip's tool-switch reaction.
4. **Danger Zone:**
   - Scroll down to collapsed "Danger Zone".
   - Tap to expand: shows "Clear Local Data" with destructive confirmation dialog. "Close Document" is exclusively in the File Menu sheet.

### A7: Tips Bubble
1. **Dark Token Tool Tips:**
   - Switch to any tool (e.g. Redact).
   - A dark-token bubble (`bg-paper-900 text-white`) appears directly above Clip with at most 2 lines of copy and an `[X]` dismiss button.
   - Bubble auto-dismisses after 6 seconds.
   - Once dismissed or timed out, it does not re-appear for that tool on the device unless re-requested via Clip Menu ("Tips for this tool").

### A8: Hush Clip & Reduced Motion
1. **Hush Clip Setting:**
   - Open Clip Menu -> tap "Hush Clip".
   - Clip avatar remains visible and tappable to open Quick Actions or Clip Menu.
   - Ambient quips, idle yawn/sleep ladder, and haptics are completely silenced.

### A9: Clip Lab Dev Diagnostic (`/clip-lab`)
1. **Accessing Clip Lab:**
   - Open `/clip-lab` or append `?debug=1` in dev/staging environment.
   - Interactive diagnostic test bench opens.
2. **Diagnostic Features:**
   - Live visual benches for 52px Phone Avatar, 64px Quick Actions Header, and 80px Desktop Standard.
   - Buttons to test all 16 expressions: `idle, blink, glance, curious, thinking, working, happy, delighted, proud, confused, serious, wince, startled, sleepy, asleep, wave`.
   - Buttons to dispatch all 16 event bus events.
   - Live table of the last 20 events recorded in `eventHistory`.

---

## Round 11: Phase B: Menus, Tips and Tour for Touch

### B1: App Menu Sheet (Logo Tap)
1. **Opening App Menu:**
   - Tap the logo mark in the top-left of the phone top bar.
   - **Expected Result:** App Menu bottom sheet slides up (`data-testid="app-menu-sheet"`).
2. **No Clip Entries Verification:**
   - Verify that the App Menu header only displays the "Paper Work" title, subtitle, and "100% On-Device" badge.
   - Verify NO Clip mascot avatar, mini clip, or "Open Clip Assistant" trigger exists in this sheet.
3. **Actions & Target Sizing:**
   - Verify all 6 action items: Open PDF, Theme, Settings, Help & Keys, Replay Tour, Exit to Site.
   - All touch targets are $\ge 44$px (`min-h-[48px]`).
   - Tapping "Exit to Site" closes the editor cleanly.
4. **Back Gesture Dismissal:**
   - Perform an Android back swipe or browser back button.
   - **Expected Result:** The App Menu sheet dismisses smoothly without leaving the app.

### B2: File Menu Sheet (File Chip Tap)
1. **Opening File Menu:**
   - Tap the file chip in the phone top bar (`data-tour="phone-file-chip"`).
   - **Expected Result:** File Menu bottom sheet opens (`data-testid="file-menu-sheet"`).
2. **File Check Action:**
   - Tap "File Check".
   - **Expected Result:** File Health & Security modal opens showing file name, page count, 100% in-browser processing, 0 bytes sent, and pending edits count.
3. **Rename Action:**
   - Tap "Rename Document".
   - **Expected Result:** Inline rename field opens with Save and Cancel buttons.
   - Change the name and tap Save: file name updates immediately, ensuring `.pdf` extension, and displays success toast.
4. **Close Document with Unsaved Changes:**
   - Make an edit on the document (e.g. draw a stroke or add text).
   - Tap file chip -> tap "Close Document".
   - **Expected Result:** Confirmation sheet slides up: `"Close this document? Unsaved changes will be lost."` with "Keep Editing" and "Close Document" buttons.
   - Tap "Keep Editing": confirmation dismisses and work is preserved.
   - Tap "Close Document": document closes.
5. **Close Document Cleanly & Reopen Toast:**
   - Open a document and do not make changes (`totalChanges === 0`).
   - Tap file chip -> tap "Close Document".
   - **Expected Result:** Document closes immediately and displays toast: `"Document closed"` with a `"Reopen last file"` action button.
   - Tap `"Reopen last file"` within 6 seconds: document is immediately restored to the editor without re-selecting from disk!
6. **Exclusive Location Check:**
   - Verify that "Close Document" is NOT present in any other menu (absent from App Menu, Clip Menu, Quick Actions sheet, and More sheet).

### B3: Spotlight Tour for Touch
1. **Start Conditions:**
   - Clear site data or open in private tab.
   - Load any PDF: verify the tour starts only after document renders, no modal/banner is open, and only on first visit.
2. **4 Real Element Spotlights:**
   - Step 1: Highlights bottom navigation (`[data-tour="phone-bottom-nav"]`).
   - Step 2: Highlights context bar (`[data-tour="phone-context-bar"]`).
   - Step 3: Highlights changes count and export button (`[data-tour="phone-export-changes"]`).
   - Step 4: Highlights Clip avatar (`[data-tour="phone-clip-avatar"]`) with "Tap me for quick actions!".
3. **Card Clamping & Non-Overlap:**
   - When spotlighting bottom elements (nav or Clip avatar), the tour card renders clamped at the top (`top-[calc(env(safe-area-inset-top,12px)+56px)]`).
   - When spotlighting top elements (context bar or export), the card renders at the bottom.
   - The card **never** overlaps the element it describes.
4. **Touch Targets & Gestures:**
   - Back, Next, and Skip buttons are ALWAYS visible with $\ge 44$px hit areas.
   - Tapping the backdrop scrim does NOT advance the tour.
   - Back gesture immediately closes the tour.
5. **Replay Tour:**
   - Can be triggered from Clip Menu ("Replay tour") or App Menu ("Replay Tour").

---

## Round 11 Phase C: Defects from the Screenshots Manual Checklist

### C1: Canvas Fonts & CMaps on Real Devices
1. **Device Setup:**
   - Open Paper Work on an Android or iOS mobile phone over HTTPS or via `adb reverse tcp:5173 tcp:5173`.
2. **Font Rendering Check:**
   - Open a standard document containing standard Helvetica, Times, or Courier fonts (or the built-in sample document).
   - Verify that page text renders using bundled PDF.js `standard_fonts` without awkward letter spacing or font substitution fallbacks.
   - Compare the main viewport canvas, page thumbnails sidebar/sheet, and text editing preview: all use consistent metrics and fonts.

### C2: Annotate Context Strip & Draw/Pan Two-Option Control
1. **Two-Option Control "Draw | Pan":**
   - Tap "Annotate" in the phone bottom nav.
   - Verify the context bar displays a visible two-option segmented control: `[Draw | Pan]`.
   - When `Draw` is active, drawing strokes on the canvas creates annotations.
   - When `Pan` is active, dragging moves/pans the canvas without creating accidental strokes, and the instruction displays `"Pan & zoom canvas (drawing paused)"`.
2. **Compact 5-Tool Strip:**
   - Verify the 5 visible tools in the context bar: `[Pen]`, `[Highlighter]`, `[Text]`, `[Shapes]`, `[Eraser]`, plus `[More]`.
   - Tapping any of the 5 tools immediately selects that tool without opening a sheet.
   - The context bar instruction updates immediately to match that exact tool:
     - Pen: `"Draw on page"`
     - Highlighter: `"Highlight text or draw"`
     - Text: `"Tap the page to add text"`
     - Shapes: `"Drag to draw shape"`
     - Eraser: `"Tap stroke to erase"`
   - The context bar **never** shows a different tool than the selected one.
3. **Annotate Properties Sheet:**
   - Tap `[More]` in the context bar: the options sheet opens showing Color swatches and Stroke Thickness.
   - Selecting a tool from the sheet updates the context bar instruction, switches mode to `Draw`, and immediately closes the sheet so the canvas is visible.

### C3: Signature Pad Light Paper Background & Contrast
1. **Dark Mode Signature Pad:**
   - Toggle theme to Dark Mode in the App Menu or Clip Menu.
   - Tap "Sign" in the bottom nav -> tap "New Signature" to open the Signature Pad.
   - **Expected Result:** The signature drawing canvas uses a natural light paper background (`#faf8f5` / `#f5f0e6`) in both light and dark themes.
   - Draw with black ink (`#18181b`), blue ink, and red ink: all ink colors are crisp, high-contrast, and completely legible.
2. **Guidelines & Placeholder:**
   - Verify the `"Sign here"` placeholder and subtle dashed baseline guide line in the canvas.
3. **Camera Tab Isolation:**
   - On the Draw, Type, and Upload tabs: verify NO camera warning notice is shown.
   - Tap the `Camera` tab: verify the camera notice appears explaining why camera capture is unavailable if HTTPS/camera permission is absent, and guides the user to the Draw or Upload tab.
   - Verify all notes, disclaimers, and helper texts maintain $\ge 4.5:1$ contrast against their backgrounds.

### C4: Desktop ~1310px Viewport, S/M/L Segments, & Min Canvas
1. **Compact S/M/L Segments:**
   - In desktop view (resize browser window to ~1310px width), open the left page thumbnails sidebar.
   - Observe the `S`, `M`, `L` size control in the sidebar header: it is a compact ~32px high segmented control (`h-8`).
   - Verify it fits cleanly alongside the Outline toggle and collapse button without clipping or wrapping.
2. **Minimum 560px Canvas Width & Auto-Collapse:**
   - Resize window from 1440px down toward 1000px and 800px.
   - When the available canvas width between the left sidebar and right panel drops below 560px, the right panel automatically collapses first.
   - If the canvas would still be below 560px, the left sidebar automatically collapses next.
   - Dragging the resize splitters clamps resizing so the canvas width never shrinks below 560px.
3. **Fit Width Recomputation:**
   - With Fit Width active, expand or collapse the left sidebar or right panel, or drag a splitter.
   - Verify the canvas view automatically recomputes its fit zoom so the PDF page is never cut off or cropped off-screen.

### C5: Page Numbers Collision Warning
1. **Document with Existing Footer Numbers:**
   - Open a document whose footer already contains page numbers (e.g. text matching `"Page 1 of 5"` or a lone number in the bottom margin).
   - Activate the "Page Numbers" tool (`page-numbers`).
   - **Expected Result:** A prominent warning alert appears in the options panel: `"These pages seem to be numbered already. Add anyway?"` with `"Add anyway"` and `"Place at top"` options.
   - Until confirmed, page numbers are NOT silently stamped over the existing text on the canvas or in exports.
   - Tap `"Add anyway"`: acknowledges the warning and stamps the numbers.
   - Tap `"Place at top"`: updates position to `top-center`, resolving the collision.

### C6: Clean User-Facing Text & Non-Layout-Pushing Toasts
1. **Developer Wording Audit:**
   - Check Settings modal, DropZone, and all menus: verify no raw database names ("IndexedDB") or raw API identifiers are exposed to users.
2. **Transient Toast Notifications:**
   - Trigger actions with transient notifications (e.g. export success, errors, closing a clean document).
   - **Expected Result:** Toasts float fixed above the bottom nav (`z-[110]`), auto-dismiss after 5 seconds, queue cleanly, and never shift or push the document canvas or studio layout.

---

## Round 13 Phase 2: Mobile Functions Manual Verification Guide

### M2.1: Placing & Moving Objects (Touch & Gestures)
1. **Tap-to-Place with Ghost Preview:**
   - Open any PDF on Android Chrome or iPhone Safari.
   - Tap "Sign" in the bottom navigation bar -> create or choose a saved signature -> tap "Tap to Place".
   - **Expected Result:** A translucent, dashed ghost bounding box follows the pointer coordinates as your finger moves across the page.
   - Tap the desired placement point on the page: signature drops exactly at the tap location, dismisses ghost preview, and becomes selected.
2. **44px Touch Targets for Transform Handles:**
   - Select an annotation (signature, text, shape, or sticky note).
   - Verify that all 8 resize/rotate handles have large $\ge 44$px touch response envelopes (`min-h-[44px] min-w-[44px]`) while preserving clean 8px visual indicators.
   - Drag handles on small screens (320px–390px): resizing activates reliably on the first touch without missing the handle.
3. **Multi-Touch Pinch-to-Resize:**
   - Select an annotation and place two fingers on the object.
   - Pinch outward to scale up; pinch inward to scale down.
   - **Expected Result:** The object resizes smoothly in proportion, anchored to the gesture midpoint.
4. **Auto-Pan Near Screen Boundaries:**
   - Drag an annotation toward the edge of the screen (within 35px of viewport boundary).
   - **Expected Result:** The document canvas automatically pans in that direction. Moving away from the edge (outside 50px) immediately stops the pan.
5. **Collision-Aware Contextual Toolbar:**
   - Drag an annotation to the very top of the page (`y < 12%`).
   - **Expected Result:** The floating toolbar flips below the annotation box, remaining completely visible and never covering the object being edited or sliding off-screen.

### M2.2: Mobile Text Editing & Annotations
1. **Zoom-to-Line on Small Screens:**
   - Open a text-rich PDF in the phone shell.
   - Tap any text line to edit.
   - **Expected Result:** The canvas smoothly scrolls to center the selected text line within the viewport.
2. **Virtual Keyboard Dynamic Spacing:**
   - In the text edit modal, tap the text input or textarea.
   - **Expected Result:** On-screen keyboard opens; `visualViewport` dynamic bottom padding automatically elevates the input above the keyboard, preventing the keyboard from occluding the text being edited.
3. **Zero iOS Auto-Zoom:**
   - Inspect all input fields, selects, and textareas on iPhone Safari.
   - **Expected Result:** All inputs specify `16px` font size (`text-base md:text-sm`). Tapping any input never triggers Safari's unwanted auto-zoom.
4. **Palm Rejection & Stroke Smoothing:**
   - Select the Pen or Highlighter tool in Annotate mode.
   - Rest your palm on the phone screen while drawing with a finger or stylus.
   - **Expected Result:** High-surface contact areas ($> 24$px radius/width) are filtered out, preventing stray palm blobs.
   - Draw rapid curves: minimum 2px threshold and Catmull-Rom smoothing eliminate touch jitter.

### M2.3: Page Tools & Quick Actions
1. **Move Earlier / Move Later Buttons:**
   - Open the Page Grid Organizer (`Organize` tab).
   - Verify each thumbnail card has dedicated `<ChevronLeft />` and `<ChevronRight />` touch buttons.
   - Tap `Move Later`: the page swaps with the subsequent page with instant visual re-indexing.
2. **Page Deletion with Undo Toast:**
   - Tap `Delete Page` on a thumbnail card or delete selected batch pages.
   - **Expected Result:** The page is removed and a transient toast appears with an interactive "Undo" action.
   - Tap "Undo": the deleted page is restored to its exact original position.
3. **Split Range Validation & Preview Chips:**
   - Open the Split tool and type a page range (e.g., `1-3, 5`).
   - **Expected Result:** Live preview chips render below the input showing `p.1, p.2, p.3, p.5`. Invalid ranges display a clear error state without crashing.

### M2.4: Clip Mascot Mobile Drag & Screen-Edge Docking
1. **Pointer Capture & Gesture Threshold:**
   - Place a finger on Clip mascot and drag.
   - **Expected Result:** Clip captures pointer events via `setPointerCapture`. Movements under 5px do not trigger drag (tapping opens Quick Actions); dragging past 5px engages full drag mode.
2. **Backdrop Dimming & Carried Feedback:**
   - During active drag, the background dims slightly (`bg-black/20 backdrop-blur-xs`) and Clip tilts (`rotate(${dangleAngle}deg)`) with a curious carried expression.
3. **Vertical Safe Band Constraint:**
   - Drag Clip to the top or bottom of the screen.
   - **Expected Result:** Movement is strictly clamped between 56px (below the top bar) and `window.innerHeight - 110px` (above the bottom navigation bar and action buttons).
4. **Release Spring Snap to Nearest Edge:**
   - Drag Clip anywhere onto the canvas and release.
   - **Expected Result:** Clip automatically springs to the nearest horizontal screen edge (Left: 12px, Right: `window.innerWidth - 68px`) using a spring bezier (`cubic-bezier(0.175, 0.885, 0.32, 1.275)`), never remaining stranded over document text.

---

## Round 13 Phase 3: Files Manual Verification Guide (Real Devices)

### M3.1: Document Renaming on Mobile & Desktop
1. **Mobile File Chip Tap & Rename Sheet:**
   - On Android Chrome or iPhone Safari, tap the file chip in the top bar.
   - Tap "Rename Document" (or tap the `<Edit2 />` icon directly on the chip).
   - **Expected Result:** The rename bottom sheet slides up. Input is rendered at `16px` font size (no auto-zoom on iPhone Safari), with the current document name automatically highlighted.
   - Type a name containing illegal characters (e.g. `Budget: 2026/11*final?`).
   - **Expected Result:** Live preview renders `"Will save as: Budget 202611final.pdf"` with a clear amber note explaining stripped characters.
   - Tap "Save Name": Document title updates in the top bar, in Changes tracking, and in diagnostics with a success toast.
2. **Desktop Rename (Double-Click & F2):**
   - On desktop, double-click the file chip in the toolbar, or press `F2` on the keyboard.
   - **Expected Result:** File chip switches to an active inline editing input with the base name pre-selected.
   - Press Enter or click outside: file renames immediately with a tactile paper rustle sound and Mascot hint.
3. **Recent Files Renaming:**
   - Open App Menu -> "Recent Files & Versions".
   - Tap the pencil edit icon next to any document in the list.
   - Edit the name and save: the name updates in IndexedDB and reflects across the recent file records.

### M3.2: Export & Download Platform Verification
1. **iPhone Safari (In Browser & Installed PWA):**
   - Open a document on iPhone Safari, make an edit (e.g. add signature or rotation), and tap "Export".
   - **Expected Result:** Export modal opens immediately showing editable File Name (prefilled with `[name]-edited.pdf`) and quality settings.
   - Tap "Export": compilation progress moves through phases (Preparing, Applying changes, Checking file) with a responsive "Cancel" button.
   - On completion, result card displays:
     - Clear destination note: `"Choose 'Save to Files' to save to your iPhone"`.
     - Three action buttons: `[Save PDF]`, `[Share]`, `[Open in Tab]`.
   - Tap `[Share]`: Native iOS Share sheet appears synchronously. Tap "Save to Files" to confirm saving to iCloud Drive / On My iPhone.
   - Tap `[Save PDF]` again: document remains in memory and can be downloaded again without re-rendering.
2. **Android Chrome (In Browser & Installed PWA):**
   - Open a document on Android Chrome and tap "Export".
   - Tap "Export": PDF compiles and triggers direct download to device `Downloads` directory.
   - Destination guidance note displays: `"Saved to your Downloads folder"`.
   - Result card allows tapping `[Share]` to send via messaging apps, or `[Open in Tab]` to inspect immediately.
3. **Desktop File System Access Save:**
   - On Chrome/Edge on desktop, tap Export -> Export.
   - **Expected Result:** Browser opens the native OS file picker (`showSaveFilePicker`), pre-suggesting the sanitized filename.
   - If user cancels picker: modal gracefully remains on Result card without error.

### M3.3: Opening Files & Multi-File Routing
1. **Universal Accept Types:**
   - Tap "Open PDF" in the empty state dropzone, top bar menu, or Quick Actions.
   - Verify file picker accepts both `.pdf` and standard image formats (`image/jpeg, image/png, image/webp, image/avif`).
2. **Multi-Image Direct Conversion:**
   - Select 3 photos from camera roll.
   - **Expected Result:** Paper Work automatically routes to "Converting images to PDF", validates image headers, and opens the resulting PDF in the organizer with default name `Scan YYYY-MM-DD HH.mm.pdf`.
3. **Multiple PDF Auto-Merge:**
   - Select 2 separate PDF files simultaneously.
   - **Expected Result:** Paper Work loads the first document and merges the second document into the page sequence seamlessly.

### M3.4: In-App Browser Warning Banner
1. **Social In-App Webview Simulation:**
   - Open developer tools or visit Paper Work inside Facebook, Instagram, or TikTok browser on mobile.
   - **Expected Result:** A calm, non-intrusive amber banner appears at the top:
     `"For the best results, open this page in Chrome or Safari."`
   - Tap `[Copy link]`: copies the current URL to clipboard with a success toast.
   - Tap `[X]`: dismisses banner for the session.

---

## Round 13 Phase 4: Install, Offline, and Share into the App Manual QA Guide

### M4.1: PWA Installation Verification (Android & iPhone)
1. **Android Chrome Browser:**
   - Visit Paper Work on Android Chrome over HTTPS.
   - Open App Menu (top left logo) or Settings (General tab).
   - Tap `"Install Paper Work App"`:
     - **Expected Result:** Android Chrome's native install bottom sheet triggers via the captured `beforeinstallprompt`.
     - Tap "Install": Chrome adds Paper Work to the Android app drawer and home screen.
   - Open the installed Paper Work app from the home screen:
     - **Expected Result:** Opens in pure `display-mode: standalone` with no URL bar.
     - Open App Menu and Settings: the "Install" button is completely hidden since the app is already installed.
2. **iPhone Safari (iOS 16+ / 17+ / 18+):**
   - Visit Paper Work on iPhone Safari over HTTPS.
   - Tap `"Install Paper Work App"` in Settings or App Menu.
   - **Expected Result:** An illustrated manual guidance sheet opens:
     - Explains iOS installation: *"Tap the Share button in Safari's bottom toolbar, then tap 'Add to Home Screen'"*.
   - Tap Safari Share -> "Add to Home Screen" -> confirm:
     - Paper Work icon with crisp 180x180 mascot appears on the iOS home screen.
   - Launch from Home Screen:
     - Launches in standalone full-screen window with correct status bar styling.
     - Note: Verify that iOS isolates standalone Home Screen storage from Safari browser tabs as documented in Help.

### M4.2: 100% Offline Reliability & Airplane Mode Test
1. **Initial Online Cache Population:**
   - Open Paper Work online on phone or desktop so the service worker installs and precaches all assets.
   - Open Settings > Storage: verify "Offline Readiness" shows all core items checked:
     - App Shell & Editor Core: [✓ Cached]
     - PDF.js Engine & Web Worker: [✓ Cached]
     - Self-Hosted Variable Fonts: [✓ Cached]
     - Standard Glyphs & CMaps: [✓ Cached]
   - Tap `"Make everything available offline"`: caches all optional font definitions and assets.
2. **Airplane Mode Test (Zero Connectivity):**
   - Turn on Airplane Mode (disconnect Wi-Fi, cellular data, and ethernet).
   - Force close the browser tab or PWA, then reopen Paper Work.
   - **Expected Result:**
     - The application shell loads instantly with zero network spinners and zero connection errors.
     - An unobtrusive offline status pill displays: `"Offline Mode • Files stay on device"`.
   - Open a document (or the bundled sample):
     - PDF renders with complete text, annotations, and standard fonts.
     - Perform edits: draw ink strokes, add a text box, place a signature, rotate pages.
     - Tap Export -> compile PDF: export completes smoothly and saves to disk 100% locally.
   - Turn Airplane Mode off: a gentle toast announces *"Back online"*.

### M4.3: Web Share Target Level 2 Intake (Android Chrome Installed PWA)
1. **Single PDF Intake:**
   - In Android's native Files app or email client, select a PDF document.
   - Tap the system "Share" button.
   - Select "Paper Work" from the Android share sheet.
   - **Expected Result:**
     - Paper Work launches (or focuses if already open).
     - Toast announces: `"Received 1 file. Opening [filename]..."`.
     - The document opens directly in the editor ready for viewing and editing.
     - Temporary cache storage is deleted immediately.
2. **Multiple PDF Intake (Auto-Merge):**
   - In Android Files, multi-select 2 or 3 PDF documents and tap Share -> Paper Work.
   - **Expected Result:**
     - Toast announces: `"Received N PDFs. Loading for merge..."`.
     - The first document loads, remaining documents are queued into additional documents, and the editor automatically switches to the Organize/Pages view ready to merge or reorder.
3. **Multi-Image Intake (Photo to PDF):**
   - Select 2 photos in Google Photos / Gallery and tap Share -> Paper Work.
   - **Expected Result:**
     - Toast announces: `"Received 2 images. Creating PDF..."`.
     - Images are converted to PDF pages directly and loaded into the editor.

### M4.4: Desktop Chromium Launch Queue ("Open With Paper Work")
1. **Desktop File Association:**
   - On desktop Chrome / Edge with Paper Work installed, right-click any `.pdf` on disk.
   - Select "Open With" -> "Paper Work".
   - **Expected Result:** Paper Work launches in standalone window via `window.launchQueue` and opens the chosen document immediately.

---

## Round 13 Phase 5: Low-End Devices, Fluidity, and On-Brand Experience QA Guide

### M5.1: Low-End Device Verification (Lite Mode)
1. **Low-End Hardware Simulation:**
   - On Chrome DevTools, set CPU throttling to 6x slowdown and Network to Slow 4G, or test on a physical budget device ($\le 3$GB RAM, dual-core CPU).
   - In Settings > General, verify Performance Profile displays: `"Auto (Detected Low-End: Lite active)"` or switch to `"Lite Mode"`.
   - **Expected Result:**
     - The root `<html>` element carries `data-lite-mode="true"`.
     - Heavy backdrop blurs and complex shadows are completely disabled across sheets, headers, and modals, eliminating GPU fill-rate stalls.
     - Canvas rendering `devicePixelRatio` is capped at $1.25$ (thumbnails capped at $1.0$).
     - Mascot animations are restricted to static expression swaps without continuous idle looping.
     - Document scrolling and page navigation remain fluid ($\ge 30$fps) even on 6x throttled CPU.
2. **Memory Resilience & Tab Discard Recovery:**
   - Open a document, add an annotation, and switch to another browser tab or app for 10 seconds.
   - **Expected Result:**
     - `visibilitychange` event automatically purges non-essential thumbnail and intermediate bitmap caches to prevent mobile OS termination.
     - Returning to Paper Work instantly re-renders the active visible page canvas.
   - Force reload the page or trigger tab discard:
     - **Expected Result:** An unobtrusive banner or modal prompts: `"Restore previous session"`. Tapping restore recovers the in-memory document state with zero data loss.

### M5.2: "Does It Feel Fluid & On-Brand?" Mobile Checklist
- [x] **Mascot Drag**: Drag Clip anywhere across the vertical safe band -> pointer follows finger with zero lag -> releases with smooth spring snap to the nearest screen edge. Tapping Clip triggers a speech bubble; dragging never accidentally triggers speech.
- [x] **Pinch-to-Resize**: Select any signature, stamp, or shape -> 2-finger pinch smoothly resizes the bounding box anchored at the gesture midpoint without jumping or flickering.
- [x] **Touch Handles**: All 8 transformation handles provide $\ge 44$px touch envelopes (`min-h-[44px] min-w-[44px]`), preventing missed taps on high-density touchscreens.
- [x] **Boundary Auto-Pan**: Dragging an annotation within 35px of any canvas edge auto-scrolls the viewport smoothly.
- [x] **Collision Toolbar**: Moving an annotation near the top edge ($y < 0.12$) causes the floating action toolbar to smoothly flip below the object.
- [x] **Organize Sheet Drag**: Bottom sheets follow finger movement 1:1, snapping cleanly between half and full expanded states with zero overscroll jumpiness.
- [x] **Tool Switch**: Switching bottom nav tools takes $< 50$ms with zero blank render frames.
- [x] **Text Editing**: Tapping text centers the line, opens 16px inputs to prevent iOS auto-zoom, and pushes the modal above virtual keyboards.
- [x] **Typography**: Proportional `Inter Variable` and `Bricolage Grotesque Variable` render without layout shifts. Zero unauthorized monospace across all UI chrome.
- [x] **Voice & Personality**: Microcopy is dry, confident, and respectful, avoiding generic corporate boilerplate while strictly staying serious during redaction and export.







