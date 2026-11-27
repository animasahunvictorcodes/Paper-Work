import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  ALL_CLIP_RULES,
  evaluateClipSituation,
  evaluateProactiveAllowance,
  getDefaultSituation,
  isSeriousSituation,
  markClipChipUsed,
  markProactiveRemarkDismissed,
  markProactiveRemarkShown,
  clearAllClipMemory,
  setClipProactivityPreference,
  applyDialItDownToBalanced,
  getClipSituationSnapshot,
  setSessionProactivityOverride,
} from '../clip/rules';
import { clipCopy } from '../copy';

const NOW = 1_750_000_000_000;

function makeMemoryStorageMock() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe('Round 15 Phase 1: Clip 2.0 Rules, Rate Limits, Suppression & Architecture', () => {
  beforeEach(() => {
    (globalThis as unknown as { window?: Record<string, unknown> }).window = {
      localStorage: makeMemoryStorageMock(),
    };
    clearAllClipMemory();
    setSessionProactivityOverride(null);
  });

  describe('1.1 & 1.2: Surface Rule Matching & Performance Budget', () => {
    it('matches distinct landing sections including serious mode on section-trade-offs', () => {
      const base = { ...getDefaultSituation(), surface: 'landing' as const };
      const hero = evaluateClipSituation({ ...base, marketingSection: 'section-hero' }, NOW);
      const tools = evaluateClipSituation({ ...base, marketingSection: 'section-tools' }, NOW);
      const tradeOffs = evaluateClipSituation({ ...base, marketingSection: 'section-trade-offs' }, NOW);

      expect(hero.contextLabel).toBe('Home, overview');
      expect(tools.ambientPose).toBe('working');
      expect(tools.prop).toBe('merge');
      expect(tools.tapActions.length).toBeLessThanOrEqual(3);

      expect(tradeOffs.serious).toBe(true);
      expect(tradeOffs.ambientPose).toBe('serious');
      expect(tradeOffs.prop).toBe('redact');
    });

    it('matches tool pages with tool-specific prop and enables serious mode on redact/unlock/protect', () => {
      const merge = evaluateClipSituation(
        { ...getDefaultSituation(), surface: 'tool-page', toolSlug: 'merge-pdf' },
        NOW
      );
      const redact = evaluateClipSituation(
        { ...getDefaultSituation(), surface: 'tool-page', toolSlug: 'redact-pdf' },
        NOW
      );
      expect(merge.contextLabel).toBe('Merge PDF page');
      expect(merge.prop).toBe('merge');
      expect(merge.serious).toBe(false);

      expect(redact.contextLabel).toBe('Redact PDF page');
      expect(redact.prop).toBe('redact');
      expect(redact.serious).toBe(true);
    });

    it('matches editor states: sign step, redact serious mode, export running, undo burst, zoom-out, file checks, error & offline', () => {
      const signStep2 = evaluateClipSituation(
        { ...getDefaultSituation(), surface: 'editor', docState: 'small', activeTool: 'sign', toolStep: 'configure' },
        NOW
      );
      expect(signStep2.contextLabel).toBe('Sign, step 2 of 3');
      expect(signStep2.prop).toBe('sign');

      const exporting = evaluateClipSituation(
        { ...getDefaultSituation(), surface: 'editor', docState: 'small', exportState: 'running', exportProgressPct: 45 },
        NOW
      );
      expect(exporting.contextLabel).toBe('Exporting (45%)');
      expect(exporting.tapActions.some((c) => c.command === 'cancel-export')).toBe(true);

      const undoBurst = evaluateClipSituation(
        { ...getDefaultSituation(), surface: 'editor', docState: 'small', activeTool: 'annotate', recentUndoBurstCount: 3 },
        NOW
      );
      expect(undoBurst.trace.winningRuleId).toBe('editor:undo-burst');

      const zoomedOut = evaluateClipSituation(
        { ...getDefaultSituation(), surface: 'editor', docState: 'small', activeTool: 'organize', zoomState: 'zoomed-out' },
        NOW
      );
      expect(zoomedOut.tapActions.some((c) => c.command === 'zoom-fit')).toBe(true);

      const errorState = evaluateClipSituation(
        { ...getDefaultSituation(), surface: 'editor', recentError: { message: 'Parse failed' } },
        NOW
      );
      expect(errorState.trace.winningRuleId).toBe('global:error');
      expect(errorState.tapActions.some((c) => c.command === 'show-error-details')).toBe(true);

      const offlineState = evaluateClipSituation(
        { ...getDefaultSituation(), surface: 'editor', isOnline: false },
        NOW
      );
      expect(offlineState.trace.winningRuleId).toBe('global:offline');
      expect(offlineState.prop).toBe('offline');
    });

    it('evaluates all rules in well under 1ms per evaluation on average', () => {
      const sample = {
        ...getDefaultSituation(),
        surface: 'editor' as const,
        docState: 'small' as const,
        activeTool: 'sign',
        toolStep: 'configure' as const,
      };
      const start = performance.now();
      for (let i = 0; i < 200; i++) {
        evaluateClipSituation(sample, NOW + i);
      }
      const totalMs = performance.now() - start;
      const avgMs = totalMs / 200;
      expect(ALL_CLIP_RULES.length).toBeGreaterThanOrEqual(10);
      expect(avgMs).toBeLessThan(1);
    });
  });

  describe('1.3: Proactivity Budgets, Hard Suppressions, Max-2-Shows & 3-Dismissals', () => {
    const candidate = {
      remarkId: 'clip.rmk.test',
      speech: 'A short dry observation.',
      cooldownMs: 0,
      maxShowsPerDevice: 2,
      serious: false,
    };

    it('enforces Lively (~12s gap, max 10/10m), Balanced (~40s gap, max 4/10m), and Quiet (0 proactive)', () => {
      const livelyOk = evaluateProactiveAllowance(
        { ...getDefaultSituation(), proactivity: 'lively', lastProactiveAt: NOW - 13_000 },
        candidate,
        NOW
      );
      const livelyBlockedGap = evaluateProactiveAllowance(
        { ...getDefaultSituation(), proactivity: 'lively', lastProactiveAt: NOW - 8_000 },
        candidate,
        NOW
      );
      expect(livelyOk.allowed).toBe(true);
      expect(livelyBlockedGap.allowed).toBe(false);

      const balancedBlockedGap = evaluateProactiveAllowance(
        { ...getDefaultSituation(), proactivity: 'balanced', lastProactiveAt: NOW - 25_000 },
        candidate,
        NOW
      );
      const balancedAtCap = evaluateProactiveAllowance(
        {
          ...getDefaultSituation(),
          proactivity: 'balanced',
          recentProactiveTimestamps: [NOW - 500_000, NOW - 400_000, NOW - 300_000, NOW - 200_000],
        },
        candidate,
        NOW
      );
      expect(balancedBlockedGap.allowed).toBe(false);
      expect(balancedAtCap.allowed).toBe(false);

      const quietRes = evaluateProactiveAllowance(
        { ...getDefaultSituation(), proactivity: 'quiet' },
        candidate,
        NOW
      );
      expect(quietRes.allowed).toBe(false);
    });

    it('suppresses proactive speech during gestures, virtual keyboard, open modal/sheet, toast, 2s action cooldown, tour, Hush, and non-serious remarks in Serious Mode', () => {
      const checks: [string, Partial<ReturnType<typeof getDefaultSituation>>][] = [
        ['hushClip', { hushClip: true }],
        ['tour', { isTourActive: true }],
        ['gesture', { activeGesture: true }],
        ['keyboard', { keyboardOpen: true }],
        ['modal/sheet', { modalOrSheetOpen: true }],
        ['toast', { toastShowing: true }],
        ['2s user action cooldown', { lastActionTimestamp: NOW - 1200 }],
        ['serious redact', { surface: 'editor', activeTool: 'redact' }],
        ['privacy serious', { surface: 'privacy' }],
      ];

      for (const [label, patch] of checks) {
        const res = evaluateProactiveAllowance(
          { ...getDefaultSituation(), ...patch },
          candidate,
          NOW
        );
        expect(res.allowed, `Expected suppression for ${label}`).toBe(false);
      }

      expect(isSeriousSituation({ ...getDefaultSituation(), surface: 'security-model' })).toBe(true);
      expect(isSeriousSituation({ ...getDefaultSituation(), surface: 'editor', activeTool: 'redact' })).toBe(true);
    });

    it('stops showing any remark after 2 shows per device and offers Dial it down after 3 consecutive dismissals', () => {
      const afterTwice = evaluateProactiveAllowance(
        { ...getDefaultSituation(), shownRemarkCounts: { 'clip.rmk.test': 2 } },
        candidate,
        NOW
      );
      expect(afterTwice.allowed).toBe(false);

      markProactiveRemarkShown('clip.rmk.one');
      markProactiveRemarkDismissed();
      markProactiveRemarkDismissed();
      markProactiveRemarkDismissed();
      const snapAfterThree = getClipSituationSnapshot();
      expect(snapAfterThree.consecutiveDismissals).toBe(3);

      const decisionWithDialDown = evaluateClipSituation(snapAfterThree, NOW);
      expect(decisionWithDialDown.offerDialItDown).toBe(true);

      applyDialItDownToBalanced();
      expect(getClipSituationSnapshot().proactivity).toBe('balanced');
      expect(getClipSituationSnapshot().consecutiveDismissals).toBe(0);

      // Using a chip resets dismissals too
      markProactiveRemarkDismissed();
      markClipChipUsed('chip-test');
      expect(getClipSituationSnapshot().consecutiveDismissals).toBe(0);

      // Reset Clip's memory restores defaults
      setClipProactivityPreference('quiet');
      clearAllClipMemory();
      expect(getClipSituationSnapshot().proactivity).toBe('lively');
      expect(getClipSituationSnapshot().shownRemarkCounts).toEqual({});
    });
  });

  describe('1.5: Context-Filtered Clip Menu & Copy / Accent / Privacy Compliance', () => {
    it('hides Install when standalone, hides Keyboard shortcuts on phones, and shows Replay tour & Diagnostics only where valid', () => {
      const phoneStandalone = evaluateClipSituation(
        {
          ...getDefaultSituation(),
          surface: 'landing',
          formFactor: 'phone',
          pointerType: 'touch',
          hardwareKeyboardLikely: false,
          isStandalone: true,
          isInstallable: true,
          hasTourOnSurface: false,
          hasExplainableTargets: true,
          isDebugMode: false,
        },
        NOW
      );
      const phoneIds = phoneStandalone.menuItems.map((i) => i.id);
      expect(phoneIds).not.toContain('app-install');
      expect(phoneIds).not.toContain('app-ios-install');
      expect(phoneIds).not.toContain('help-shortcuts');
      expect(phoneIds).not.toContain('help-tour');
      expect(phoneIds).not.toContain('app-diagnostics');
      expect(phoneIds).toContain('help-explain');

      const desktopEditorInstallableDebug = evaluateClipSituation(
        {
          ...getDefaultSituation(),
          surface: 'editor',
          formFactor: 'desktop',
          pointerType: 'mouse',
          hardwareKeyboardLikely: true,
          isStandalone: false,
          isInstallable: true,
          hasTourOnSurface: true,
          hasExplainableTargets: true,
          isDebugMode: true,
        },
        NOW
      );
      const desktopIds = desktopEditorInstallableDebug.menuItems.map((i) => i.id);
      expect(desktopIds).toContain('app-install');
      expect(desktopIds).toContain('help-shortcuts');
      expect(desktopIds).toContain('help-tour');
      expect(desktopIds).toContain('app-diagnostics');
    });

    it('keeps every Clip 2.0 remark at <= 12 words with zero emojis and keeps Clip modules free of PDF.js/pdf-lib/AI wording', () => {
      const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;
      for (const [key, entry] of Object.entries(clipCopy.remarks)) {
        const words = entry.text.trim().split(/\s+/).length;
        expect(words, `Remark ${key} exceeds 12 words`).toBeLessThanOrEqual(12);
        expect(emojiRegex.test(entry.text), `Emoji found in ${key}`).toBe(false);
      }

      const marketingClipFiles = [
        'src/clip/types.ts',
        'src/clip/memory.ts',
        'src/clip/rateLimiter.ts',
        'src/clip/situationStore.ts',
        'src/clip/rules/engine.ts',
        'src/clip/rules/landingRules.ts',
        'src/clip/rules/toolPageRules.ts',
        'src/clip/rules/editorRules.ts',
        'src/clip/rules/infoPageRules.ts',
        'src/clip/rules/globalRules.ts',
        'src/components/mascot/ClipMenu.tsx',
        'src/components/mascot/ClipContextBubble.tsx',
        'src/components/brand/ScrollCompanionClip.tsx',
      ];
      for (const rel of marketingClipFiles) {
        const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
        expect(src).not.toContain('pdfjs-dist');
        expect(src).not.toContain('pdf-lib');
        expect(src).not.toContain('pdfRenderer');
        expect(src).not.toContain('editorStore');
        expect(src).not.toContain('Clip Assistant');
      }
    });
  });
});
