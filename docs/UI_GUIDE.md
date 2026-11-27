# Paper Work — UI Integrity Standard & Design Guide
**Document Version:** 1.2.0  
**Target:** Global UI Integrity & Cross-Device Resilience  

---

## 1. Design Tokens

### Spacing & Sizing Scale
- **Control Heights**:
  - **Phone Shell**: Minimum `44px` touch target (`min-h-[44px] min-w-[44px]`).
  - **Desktop Pointer**: `32px` (compact), `36px` (default), `40px` (large).
- **Mascot Clip Avatar**: Exactly `52px` diameter circle (hit area $\ge 56$px) on phone.
- **Icon Sizes**: Exactly `16px` (sm), `20px` (md), `24px` (lg).
- **Maximum Widths**:
  - Dialogs: `max-w-[calc(100dvw-32px)]`
  - Floating elements: `max-w-[calc(100dvw-16px)]`
  - Text lines: At most $\approx 75$ characters (`max-w-prose` / `max-w-[75ch]`).
- **Maximum Heights**:
  - Bottom Sheets: `max-h-[85dvh]`
  - Dialogs: `max-h-[calc(100dvh-32px)]`

### Typography & Fluid Scaling
- **Root Respect**: Uses `rem` and fluid `clamp()` so browser root text scaling (130%, 200%) reflows cleanly without clipping.
- **Minimums**:
  - Body text: $\ge 16$px (`text-base` / `1rem`)
  - Secondary text: $\ge 14$px (`text-sm` / `0.875rem`)
  - Labels / Mono badges: $\ge 12$px (`text-xs` / `0.75rem`)

### Colors & Accent Discipline
- **Backgrounds**: `var(--color-paper-50)` through `var(--color-paper-950)`.
- **Accent (Red)**: Reserved strictly for:
  1. Primary Export CTA (`#btn-export-pdf`)
  2. Active tool indicator
  3. Selected / focused states
  4. Destructive confirmations (e.g. permanent redactions)

---

## 2. Shared Layout Primitives (`src/components/ui/`)

All screens, modals, and tool sheets use these 14 shared primitives to enforce the layout contract:

| Component | Responsibility & Layout Contract |
| :--- | :--- |
| `Stack` | Vertical flex with token gaps (`1` to `8`), automatic `min-w-0`, optional dividers. |
| `Row` | Horizontal flex with token gaps, `min-w-0`, `flex-wrap` support. |
| `Toolbar` | Sticky / static toolbar with token heights and responsive overflow handling. |
| `IconButton` | Accessible button with mandatory `aria-label`, token sizes ($\ge 44$px phone / 32–40px desktop). |
| `Chip` | Filter/tag pill with truncation guard and accessible full text tooltip. |
| `Sheet` | Bottom sheet with `max-h-[85dvh]`, drag handle, back gesture dismiss (`useModalHistory`). |
| `Dialog` | Modal dialog bounded by `calc(100dvw - 32px)`, Escape key listener, focus trap. |
| `Popover` | Floating menu with collision-aware flip/shift/size positioning engine. |
| `Tooltip` | Hover/focus tooltip positioned via collision engine with 8px boundary margins. |
| `Toast` | Non-blocking status notification adhering to unified stacking map. |
| `Banner` | Non-layout-pushing alert/announcement banner with accessible roles. |
| `Card` | Surface container with token borders, shadows, and paddings. |
| `Field` | Form field wrapper with connected `label`, `error`, `helperText`, and `aria-describedby`. |
| `ListItem` | Interactive row with token min-height ($\ge 48$px phone, 40px desktop) and `min-w-0`. |

---

## 3. Unified Z-Index Stacking Map

All fixed, sticky, and floating layers share a single standardized z-index scale to prevent element occlusion:

```mermaid
flowchart TD
  L0["Canvas Background & PDF View (z-0 to z-5)"]
  L1["Canvas Annotations, Signatures & Beacon Highlights (z-10 to z-30)"]
  L2["In-Canvas HUD Controls: Page Pill, Fit Button (z-35)"]
  L3["Sticky Toolbars, Context Bar & Bottom Nav (z-40)"]
  L4["Floating Mascot Clip Avatar (z-45)"]
  L5["Floating Tooltips, Popovers & Context Menus (z-50)"]
  L6["Modal & Sheet Backdrops (z-60)"]
  L7["Modal & Sheet Dialog Containers (z-70)"]
  L8["Spotlight Feature Tour (z-80)"]
  L9["Multi-Tab Mutual Exclusion Dialog (z-90)"]
  L10["Toast Notification Layer (z-100)"]
  L11["Critical Security Confirms & Diagnostics HUD (z-110)"]

  L0 --> L1 --> L2 --> L3 --> L4 --> L5 --> L6 --> L7 --> L8 --> L9 --> L10 --> L11
```

---

## 4. Layout Contract Rules & Enforcement

1. **Ban `100vh` and `100vw`**: Always use `100dvh`, `100svh`, or percentages. Enforced via `npm run check:units` in CI.
2. **`min-width: 0` on Flex / Grid Children**: Prevents flex containers from overflowing when containing long file names or strings.
3. **Text Truncation Discipline**:
   - File names and arbitrary text must use `overflow-wrap: anywhere` or `break-words`.
   - Single-line ellipsis (`truncate`) is only allowed when full text is accessible via `title`, tooltip, or accessible label.
   - Critical labels (e.g. "Export PDF", tool names) must never truncate.
4. **Declared Scroll Containers**:
   - Elements with scrollable overflow must declare `data-scroll="x"` or `data-scroll="y"`.
   - The document root (`html, body`) must never scroll horizontally (`overflow-x: clip`).
5. **Collision-Aware Positioning**:
   - All floating popovers, tooltips, and floating toolbars use `computeCollisionPosition` / `useCollisionPosition` from `src/utils/collisionPositioning.ts`.
   - Keeps elements at least `8px` away from all screen edges and stays above the mobile on-screen keyboard (`window.visualViewport`).
