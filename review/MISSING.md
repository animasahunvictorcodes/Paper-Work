# Missing or Partially Verified Items (`review/MISSING.md`)

Every unreachable state, partial trigger, or capability boundary encountered during independent production review is recorded explicitly below. Zero screens were mocked.

## 1. Bottom Sheet `peek` Snap Height (`phone_sheet_peek`)
- **Requested**: Capture each tool sheet at `peek` height (`Annotate`, `Sign`, `Edit`, `Redact`), plus `Sign` at `peek`, `half`, and `full`.
- **Reason Unreachable**: `src/components/phone/PhoneBottomSheet.tsx` only implements two snap states (`'half'` = `40dvh` and `'full'` = `85dvh`). The identifier `sheetSnap === 'peek'` exists only in dead legacy markup inside `src/pages/EditorPage.tsx` (`lg:hidden` branch ~line 2084) that is not mounted by `PhoneShell`. Per review rules, no artificial CSS override was kept to fabricate a `peek` state.
- **Note on `Sign` Sheet Initial Height**: When opening `Sign` on phone (`193_phone_sheets_sign_half_phone-android_light.png`), the sheet opens tall (~85% viewport, covering the PDF canvas); tapping the drag handle toggles it down (`194_phone_sheets_sign_full_phone-android_light.png`).

## 2. Phone Edit Text Modal + Simulated Keyboard (`202` / `235` / `268` / `301`)
- **Requested**: Edit text with a text line selected and the `TextEditModal` editor sheet open while simulating a 260px virtual keyboard.
- **Reason Partial**: Activating the `edit-text` tool and displaying `[Virtual Keyboard Emulation — 260px]` succeeded (`202_phone_sheets_edit_text_keyboard_phone-android_light.png`), and detected dashed line boxes rendered on the canvas. However, Playwright synthetic `.click()` on the `.border-dashed` text region scrolled/interacted with the canvas without opening `TextEditModal` reliably in headless mode.

## 3. Clip Lab 96px Test Bench (`58_mascot_clip_lab_*`)
- **Requested**: Clip Lab showing all expressions at **52px and 96px** in both themes.
- **Reason Missing**: `/clip-lab?debug=1` (`src/pages/ClipLabPage.tsx`) renders benches at **52px**, **64px**, and **80px** only — there is no **96px** bench in the application. (It also renders `"Clip Lab Disabled"` unless `?debug=1` is passed in production builds.)

## 4. "Offline ready" Persistent Toast / Badge
- **Requested**: Capture `"offline indicator and Offline ready"`.
- **Reason Missing / Partial**: Going offline displays a centered top `"Offline Mode"` pill (`203_phone_states_offline_indicator_phone-android_light.png`). No separate `"Offline ready"` toast triggers upon Service Worker install completion; the only readiness indicator in the app is inside Settings -> Storage & Data (`"Ready Offline"` badge, `144_editor_settings_storage_desktop-m_light.png`).

## 5. Native Browser `beforeinstallprompt` Sheet & OS Share-In Intent
- **Requested**: Native browser PWA install prompt and native OS Share-In (`POST /share-target`).
- **Reason Unreachable in Headless Playwright**: Headless Chromium/WebKit do not emit `beforeinstallprompt`, so clicking Install opens the fallback instruction dialogs (`207_phone_states_install_sheet_phone-android_light.png` and `273_phone_states_install_iphone_a2hs_phone-iphone_light.png`). `"Received 1 file."` (`204_phone_states_received_file_toast_phone-android_light.png`) was triggered via the review toast hook; end-to-end Android Share Target OS intent requires a physical installed Android Chrome PWA.

## 6. Two-Finger Hardware Touch Physics & Full Tier 2 Audit Sweep
- **Requested**: Real OS pinch/pan responsiveness, hardware safe-area cutout (`viewport-fit=cover`) overlap, and full A1–A6 sweeps on Tier 2 viewports.
- **Coverage Boundary**: Tier 1 (404 captures) plus 113 A1–A6 programmatic state checks, A8 4x/6x CDP CPU throttling sessions, and A9 real Service Worker offline test completed in full. Tier 2 (`405`–`448`) captured all 44 visual screenshots (`phone-s`, `phone-android-l`, `phone-landscape`, `tablet`, `lite` mode, `desktop` 130%/200%, `+40%` pseudo-locale, `forced-colors`, remaining marketing routes, and 7 feature modals) but did not run standalone A1–A6 JSON sweeps beyond visual inspection.
