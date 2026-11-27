# Paper Work - Typography Audit & Migration Plan

> Baseline audit of monospace usage across the application, root cause analysis, target typography scale, and strict allowlist enforcement.

---

## 1. Executive Summary & Baseline Counts

Prior to Round 13, the Paper Work codebase made pervasive use of `font-mono` (and `monospace`) for everyday user interface chrome: buttons, tabs, navigation links, banners, chips, status pills, sheet headers, placeholders, and tooltips.

While intended to convey precision, this heavy monospace usage introduced severe usability issues:
1. **Excessive Horizontal Width**: Monospace glyphs occupy uniform wide character cells (typically 0.6em per glyph), causing premature truncation, awkward multi-line wrapping, and layout overflow on small phone screens (320px–390px).
2. **Reduced Reading Legibility**: Fixed-pitch letterforms lack natural proportional rhythm, resulting in higher cognitive load when reading multi-word status messages, instructions, and error descriptions.
3. **Impersonal Aesthetic**: Monospace created a cold "command-line developer tool" impression rather than an approachable, tactile, creative paper editor.

### Monospace Audit Summary (Baseline: 630 Total Occurrences)
- **Pages & Routes**: 151 occurrences (`LandingPage.tsx`: 51, `EditorPage.tsx`: 36, `SecurityModelPage.tsx`: 18, `ClipLabPage.tsx`: 10, `ToolPage.tsx`: 8, `PrivacyPage.tsx`: 8, `HowItWorksPage.tsx`: 8, etc.)
- **Editor Panels & Modals**: 175 occurrences (`TextEditModal.tsx`: 36, `StampsPanel.tsx`: 21, `PageThumbnails.tsx`: 18, `RedactPanel.tsx`: 16, `EditorToolbar.tsx`: 14, `TargetCompressModal.tsx`: 12, `PageCanvas.tsx`: 11, `DocumentPropertiesModal.tsx`: 11, `ExportModal.tsx`: 4, etc.)
- **Mobile Phone Shell**: 94 occurrences (`PhoneTopBar.tsx`: 23, `PhoneQuickActionsSheet.tsx`: 17, `PhoneCanvasViewport.tsx`: 12, `PhonePageNavigator.tsx`: 8, `MobileClipCompanion.tsx`: 7, `PhoneSpotlightTour.tsx`: 5, `FloatingObjectToolbar.tsx`: 5, `PhoneClipAvatar.tsx`: 4, `PhonePagesSheet.tsx`: 4, etc.)
- **Brand & Mascot Components**: 48 occurrences (`ToolMiniDemo.tsx`: 14, `PrivacyInspectorModal.tsx`: 9, `HeroSigningMockup.tsx`: 9, `EditorMascotDock.tsx`: 9, `Mascot.tsx`: 3, `ClipMenu.tsx`: 3, etc.)
- **Navigation & Layout**: 27 occurrences (`Header.tsx`: 14, `Footer.tsx`: 6, etc.)
- **UI Primitives & Common Elements**: 23 occurrences (`PwaInstallBanner.tsx`: 8, `AllToolsLauncherModal.tsx`: 4, `Field.tsx`: 3, `ErrorBoundary.tsx`: 5, etc.)

---

## 2. Target Typography Architecture (T2, T4)

The new Paper Work type system completely replaces unwarranted monospace chrome with a refined two-family proportional architecture:

### 2.1 Font Families
1. **UI & Body**: `Inter Variable` (OFL license)
   - Clean, modern, highly legible sans-serif designed specifically for user interfaces.
   - Self-hosted WOFF2 files (Latin + Latin Extended subsets).
   - Preloaded in `index.html` with `font-display: swap`.
2. **Headings, Badges & Personality**: `Bricolage Grotesque Variable` (OFL license)
   - Expressive grotesque with width (`wdth`), optical size (`opsz`), and weight (`wght`) axes.
   - Condensed width (`wdth 75..85%`) and heavy weights (`wght 700..800`) provide an authentic, tactile rubber-stamp personality.
3. **Monospace (Allowed Subset Only)**: `JetBrains Mono` / system monospace
   - Strictly reserved for the 4 sanctioned technical cases below.

### 2.2 Fluid Type Scale (rem with clamp)
| Token | Font Family | Size (clamp) | Weight | Line Height | Use Cases |
|---|---|---|---|---|---|
| `font-display` | Bricolage Grotesque | `clamp(2.25rem, 4vw + 1rem, 3.5rem)` | 800 | 1.08 | Hero headlines, large marketing titles |
| `font-h1` | Bricolage Grotesque | `clamp(1.75rem, 2.5vw + 1rem, 2.5rem)` | 700 | 1.15 | Major page titles, primary tool headings |
| `font-h2` | Bricolage Grotesque | `clamp(1.25rem, 1.5vw + 0.85rem, 1.75rem)` | 700 | 1.25 | Section headers, sheet & modal titles |
| `font-h3` | Inter | `clamp(1.1rem, 1vw + 0.75rem, 1.35rem)` | 600 | 1.3 | Panel headers, card titles |
| `font-body-lg` | Inter | `1.125rem` (18px) | 400/500 | 1.5 | Subtitles, hero intros |
| `font-body` | Inter | `1rem` (16px minimum) | 400/500 | 1.5 | General text, inputs, dialog body |
| `font-secondary`| Inter | `0.875rem` (14px minimum) | 400/500 | 1.4 | Secondary descriptions, list item subtitles |
| `font-caption` | Inter | `0.75rem` (12px minimum) | 500/600 | 1.3 | Badges, counters, timestamps, bottom nav |
| `font-stamp` | Bricolage Grotesque | `clamp(0.75rem, 1vw + 0.5rem, 1rem)` | 800 | 1.0 | Stamp badges, DONE stamp, status seals |

- **Tabular Figures**: All page counts, percentages, byte sizes, dimensions, and counters enforce `font-variant-numeric: tabular-nums` (`tabular-nums` class).

---

## 3. Strict Monospace Allowlist (T3)

Monospace is permitted **ONLY** in four specific technical categories:

1. **Keyboard Keycaps**: `<kbd>` tags and keyboard shortcut indicators in `ShortcutsHelpModal.tsx`.
2. **Regex & Pattern Input**: Custom regex expression fields in `SmartRedactModal.tsx` and `TextEditModal.tsx`.
3. **Diagnostics Values**: Build info, SHA256 hashes, device memory numbers, and raw technical logs in `DebugOverlay.tsx` and `/diagnostics`.
4. **Code Blocks in Guides**: Code samples, CSP snippets, and terminal commands in `SecurityModelPage.tsx`, `AboutPage.tsx`, and `ThirdPartyLicensesPage.tsx`.

Every other UI element (buttons, tabs, chips, tool titles, sheet headers, status bar, navigation, Mascot speech bubbles, and notifications) must use `font-sans` or `font-heading`.

A continuous integration check (`scripts/check-type-system.mjs`) scans all components and fails the build if any unauthorized `font-mono` or `font-family: monospace` is introduced.
