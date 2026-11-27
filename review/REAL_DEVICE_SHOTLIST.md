# Physical Real-Device Verification Shot List

Playwright Chromium and WebKit validate layout geometry, DOM contrast, keyboard order, Service Worker caching, and throttled CPU frame timing, but cannot replicate iOS/Android hardware compositors, soft keyboards, or OS-level PWA integration. Verify the following shots on physical phones:

## iPhone (iOS Safari + Home Screen Standalone PWA, Notch / Dynamic Island)
1. **Safe-Area Notch & TopBar (`safe-area-inset-top`)**: Open `/editor` with sample loaded on a physical iPhone in both Safari and Standalone Home Screen PWA mode. Verify `PhoneTopBar` (`h-12`) does not collide with the clock/status bar or Dynamic Island (`env(safe-area-inset-top)`).
2. **Home Indicator Overlap (`safe-area-inset-bottom`)**: Verify `PhoneBottomNav` (`Pages / Annotate / Sign / Edit / Redact / More`) clears the iOS bottom Home Indicator bar and does not trigger accidental swipe-home gestures when dragging bottom sheet handles.
3. **iOS VisualViewport Soft Keyboard (`Edit Text` & `Rename` & `Watermark`)**: Tap a text line in `Edit` tool to open `TextEditModal` and focus `<textarea>`. Confirm the sheet stays visible above the iOS keyboard (since WebKit ignores `<meta viewport interactive-widget=resizes-content>` as logged in `console.json`).
4. **iOS Add to Home Screen & Offline Launch**: Follow `273_phone_states_install_iphone_a2hs` instructions, switch Airplane Mode ON, launch from Home Screen, click `Try a sample`, and export PDF to verify WebKit Service Worker cache matching on device.
5. **Two-Finger Pinch-Zoom & Pan on Multi-Page PDF**: Test rapid two-finger pinch to 250% and inertial pan on `sample_contract.pdf` and `1,332`-page PDF without triggering browser rubber-band overscroll.

## Android (Chrome Android + Installed WebAPK PWA)
1. **Installed WebAPK Share Target (`POST /share-target`)**: Share a PDF from Android Files / Gmail to the installed Paper Work WebAPK. Verify it opens `/editor`, shows `"Received 1 file."`, and loads the PDF immediately without SW 503 failure.
2. **Real Chrome Soft Keyboard (`resizes-content`)**: Focus `TextEditModal` and `Signature -> Type` inputs on Chrome Android; check whether `PhoneBottomNav` pushes up over the dialog or stays anchored cleanly.
3. **Document Scanner Camera Stream**: Open `Scan Document` from Empty DropZone (`Scan with camera`) with real camera permission granted; confirm viewfinder framing, shutter hit target, and perspective crop controls.
4. **Clip Edge-Drag vs Android Back Edge-Swipe**: Drag Clip avatar to the far left screen edge (`x ~ 12px`) and try dragging it back right without accidentally triggering Android's system Left-Edge Back gesture.
5. **Vibration / Haptics Check**: Enable Haptics in Clip Menu (`Mute` OFF, `Haptics` ON) and toggle tool tabs / Clip pokes to confirm `navigator.vibrate` triggers appropriately without jank.
