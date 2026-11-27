# Clip 2.0 Architecture & Authoring Guide

Clip is Paper Work's 100% local, context-aware companion. There is no AI, no cloud inference, and no network telemetry. Clip's behavior is driven deterministically by a lightweight situation store, pure rule evaluators, and local browser storage.

---

## 1. Situation Model (`ClipSituation`)

Defined in `src/clip/types.ts` and managed in `src/clip/situationStore.ts` via `useSyncExternalStore` (updates never trigger React re-renders on every pointer or scroll event).

| Group | Field | Type | Description |
| :--- | :--- | :--- | :--- |
| **Place** | `surface` | `ClipSurface` | Current route surface (`landing`, `tool-page`, `editor`, `privacy`, `security-model`, `terms`, `about`, `how-it-works`, `faq`, `contact`, `diagnostics`, `404`, `clip-lab`, `other`) |
| | `route` | `string` | Active URL pathname |
| | `toolSlug` | `string \| null` | Active marketing tool page slug (e.g. `merge-pdf`, `redact-pdf`) |
| | `marketingSection` | `MarketingSectionId \| null` | Section in view on `/` via `IntersectionObserver` |
| | `scrollDepthPct` | `number` | Current page scroll percentage (0–100) |
| | `scrollVelocityPxPerSec` | `number` | Scroll speed; proactive remarks suppress above 900 px/s |
| | `timeOnPageSec` | `number` | Seconds spent on current route |
| | `lingeringOnPrimaryCta` / `lingeringOnToolsGrid` | `boolean` | Hover/focus dwell flags on Landing CTA / tools grid |
| | `hoveredToolCardSlug` | `string \| null` | Tool card currently hovered/touched |
| | `toolPageSection` | `ToolPageSectionId \| null` | Section in view on a tool page |
| | `isFirstVisit` | `boolean` | Local-only first visit flag |
| **Editor** | `docState` | `DocState` | `none`, `empty`, `small`, `large`, `locked`, `scanned`, `form` |
| | `pageCount` / `currentPageIndex` | `number` | Document page count and 0-based active page |
| | `activeTool` | `string` | Active editor tool (`annotate`, `sign`, `edit-text`, `redact`, `compress`, `organize`, `crop`, `watermark`, `page-numbers`, `convert`, `unlock`, `protect`, `none`) |
| | `annotationSubTool` | `string` | Active subtool (`pen`, `highlight`, `text`, `shape`, `stamp`, `sticky-note`) |
| | `toolStep` | `ToolStep` | `pick`, `configure`, `apply`, `done` |
| | `selectedObjectType` | `SelectedObjectType` | Currently selected canvas object |
| | `selectedPageCount` | `number` | Number of selected pages in Organize |
| | `signStep` | `'create' \| 'place' \| 'adjust' \| 'done'` | Current stage in the Sign flow |
| | `signatureEmptyPadWarnedAt` | `number` | Timestamp of empty signature pad warning |
| | `signatureOverlapsText` | `boolean` | Whether placed signature overlaps detected text |
| | `editTextNoTextFound` | `boolean` | True when Edit Text detects no selectable text layer |
| | `editTextLastQuality` | `'Good' \| 'Approximate' \| 'Limited' \| null` | Font match quality of last text edit |
| | `redactionBoxCount` | `number` | Pending redaction marks on document |
| | `lastCompressBeforeBytes` / `AfterBytes` | `number` | Last compression byte counts |
| | `isSignedPdf` | `boolean` | True if loaded PDF has an existing digital signature |
| | `stuckOnToolSec` | `number` | Dwell seconds on active tool without edits |
| | `tinyNudgeCount` | `number` | Consecutive tiny drag/arrow nudges |
| | `unsavedEditDurationSec` | `number` | Seconds elapsed with unsaved changes |
| | `switchedWithoutApplyingTool` | `string \| null` | Tool switched away from before applying |
| | `changeCount` | `number` | Unsaved edit count |
| | `canUndo` / `canRedo` | `boolean` | Undo/redo stack availability |
| | `recentUndoBurstCount` | `number` | Rapid consecutive undos |
| | `exportState` / `exportProgressPct` / `exportPhase` | `'idle' \| 'running' \| 'done' \| 'error'` | Export progress & status |
| | `zoomState` / `zoom` | `'fitted' \| 'zoomed-in' \| 'zoomed-out'` / `number` | Current viewport zoom |
| | `modalOrSheetOpen` / `keyboardOpen` / `activeGesture` | `boolean` | Suppression flags for overlays/gestures |
| **Device** | `formFactor` | `'phone' \| 'tablet' \| 'desktop'` | Viewport form factor |
| | `pointerType` | `'touch' \| 'mouse'` | Primary input type |
| | `hardwareKeyboardLikely` | `boolean` | Controls keyboard shortcut keycaps in ClipMenu |
| | `isStandalone` / `isInstallable` / `isIOS` / `isOnline` | `boolean` | PWA installability and connectivity |
| | `tier` / `theme` / `textScale` / `reducedMotion` | various | Accessibility and performance settings |
| **Memory** | `proactivity` | `'quiet' \| 'balanced' \| 'lively'` | Proactive remark frequency |
| | `hushClip` | `boolean` | Mutes speech bubbles and idle character motion |
| | `shownRemarkCounts` / `usedChipCounts` / `usedTipIds` | `Record<string, number>` | Local browser counters (`paperwork_clip_memory_v1`) |
| | `consecutiveDismissals` / `dialDownOffered` | `number` / `boolean` | Tracks dismissals to offer Balanced mode |

---

## 2. Rule Format (`ClipRule`)

Rules are pure objects registered in `src/clip/rules/` (`editorRules.ts`, `landingRules.ts`, `toolPageRules.ts`, `infoPageRules.ts`, `globalRules.ts`) and evaluated in priority order by `evaluateClipSituation(situation, now?)`.

```ts
export interface ClipRule {
  id: string;
  surface: ClipSurface | 'global';
  priority: number; // Higher wins
  when: (situation: ClipSituation, now?: number) => boolean;
  evaluate: (situation: ClipSituation, now?: number) => ClipRuleBehavior;
}
```

### How to add a new rule
1. Add any new literal remark or label strings to `clipCopy` in `src/copy.ts` (keep remarks <= 12 words, dry and calm, no emojis, no AI wording).
2. Add the `ClipRule` entry to the appropriate rule file under `src/clip/rules/` with a unique `id` (e.g., `editor:my-rule`) and appropriate `priority`.
3. If the rule triggers a new action chip command, register the command handler in `src/clip/commandRunner.ts`.
4. Verify in `/clip-lab` (`ClipContextSimulator`) using the **"Why did Clip do this?"** trace panel, and add a unit test in `src/__tests__/`.

---

## 3. Rate Limits & Serious Mode

### Proactivity Budgets (`src/clip/rateLimiter.ts`)
- **Lively** (default): minimum **12s** gap between proactive remarks, max **10** per 10 minutes.
- **Balanced**: minimum **40s** gap between proactive remarks, max **4** per 10 minutes.
- **Quiet**: **0** unsolicited remarks (tap bubble & menu always remain available).
- Per-device cap: each `proactiveRemarkId` is shown at most `maxShowsPerDevice` times (default **2**).
- Dismissal backoff: **3** consecutive dismissals trigger a `"Dial it down?"` offer to switch to Balanced.

### Serious Contexts (No Jokes, Calm Literal Copy Only)
`isSeriousSituation(situation)` returns `true` and suppresses non-serious proactive remarks on:
- Surfaces: `privacy`, `security-model`, `terms`
- Marketing section: `section-trade-offs`
- Tool pages: `redact-pdf`, `unlock-pdf`, `protect-pdf`
- Editor tools: `redact`, `unlock`, `protect`
- Document/Error states: `docState === 'locked'`, `isSignedPdf && changeCount > 0`, `unsavedEditDurationSec >= 1800 && changeCount > 0`, `recentError !== null`, `exportState === 'error'`

---

## 4. Local Memory & Privacy

All Clip state is stored strictly in `localStorage` under:
- `paperwork_clip_memory_v1`: shown remark counts, used chip/tip counts, dismissal count, first-visit flag.
- `paperwork_clip_proactivity`: `quiet` | `balanced` | `lively`.
- `paperwork_clip_offset_v1` / `paperwork_phone_clip_pos`: screen edge/offset.
- `paperwork_hush_clip`, `paperwork_clip_side`, `paperwork_clip_haptics`.

Users can inspect or wipe all Clip memory anytime via **Clip Menu -> Reset Clip's memory** or **Settings -> Clip -> Reset Clip's memory**.

---

## 5. Testing

Run the full verification and Clip test suites:

```bash
npm run verify
npm run test:clip1
npm run test:clip2
npm run test:clip3
npm run test:clip4
npm run test:s0
```
