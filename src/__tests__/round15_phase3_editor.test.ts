import { describe, it, expect, beforeEach } from 'vitest';
import {
  evaluateClipSituation,
  evaluateProactiveAllowance,
  getDefaultSituation,
  clearAllClipMemory,
  setClipProactivityPreference,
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

describe('Round 15 Phase 3: Editor Tool Coaching, Document & Behavior Awareness', () => {
  beforeEach(() => {
    (globalThis as unknown as { window?: Record<string, unknown> }).window = {
      localStorage: makeMemoryStorageMock(),
    };
    clearAllClipMemory();
    setSessionProactivityOverride(null);
  });

  describe('3.1 Per-Tool Coaching & Sub-tools', () => {
    it('coaches Organize & multi-page selection with Rotate, Extract, Delete chips', () => {
      const base = { ...getDefaultSituation(), surface: 'editor' as const, docState: 'small' as const, activeTool: 'organize' };
      const idleOrg = evaluateClipSituation(base, NOW);
      expect(idleOrg.prop).toBe('merge');
      expect(idleOrg.proactiveRemark?.id).toBe(clipCopy.remarks.editorOrganizeCoach.id);

      const multi = evaluateClipSituation({ ...base, selectedPageCount: 3 }, NOW);
      expect(multi.contextLabel).toBe('3 pages selected');
      expect(multi.tapActions.map((c) => c.command)).toEqual(['batch-rotate', 'batch-extract', 'batch-delete']);
    });

    it('coaches Annotate sub-tools and offers Undo & Change color after placing marks', () => {
      const base = { ...getDefaultSituation(), surface: 'editor' as const, docState: 'small' as const, activeTool: 'annotate' };
      expect(evaluateClipSituation({ ...base, annotationSubTool: 'highlight' }, NOW).proactiveRemark?.id).toBe(
        clipCopy.remarks.editorAnnotateHighlight.id
      );
      expect(evaluateClipSituation({ ...base, annotationSubTool: 'pen' }, NOW).proactiveRemark?.id).toBe(
        clipCopy.remarks.editorAnnotatePen.id
      );
      expect(evaluateClipSituation({ ...base, annotationSubTool: 'shape' }, NOW).proactiveRemark?.id).toBe(
        clipCopy.remarks.editorAnnotateShape.id
      );
      expect(evaluateClipSituation({ ...base, annotationSubTool: 'text' }, NOW).proactiveRemark?.id).toBe(
        clipCopy.remarks.editorAnnotateText.id
      );

      const marked = evaluateClipSituation({ ...base, changeCount: 1 }, NOW);
      expect(marked.tapActions.map((c) => c.command)).toContain('trigger-undo');
    });

    it('coaches Sign steps, empty pad, signature text overlap, and post-sign Date/Initials', () => {
      const base = { ...getDefaultSituation(), surface: 'editor' as const, docState: 'small' as const, activeTool: 'sign' };
      expect(evaluateClipSituation({ ...base, signStep: 'create' }, NOW).proactiveRemark?.id).toBe(
        clipCopy.remarks.editorSignCreate.id
      );
      expect(evaluateClipSituation({ ...base, signStep: 'place' }, NOW).proactiveRemark?.id).toBe(
        clipCopy.remarks.editorSignPlace.id
      );
      expect(evaluateClipSituation({ ...base, signStep: 'adjust' }, NOW).proactiveRemark?.id).toBe(
        clipCopy.remarks.editorSignAdjust.id
      );

      const done = evaluateClipSituation({ ...base, signStep: 'done' }, NOW);
      expect(done.tapActions.map((c) => c.command)).toEqual(expect.arrayContaining(['add-sign-date', 'add-sign-initials']));

      const emptyPad = evaluateClipSituation({ ...base, signatureEmptyPadWarnedAt: NOW - 500 }, NOW);
      expect(emptyPad.proactiveRemark?.speech).toBe("Pad's empty.");

      const overlap = evaluateClipSituation({ ...base, signatureOverlapsText: true }, NOW);
      expect(overlap.proactiveRemark?.speech).toBe("That's covering text. Nudge it?");
      expect(overlap.tapActions.some((c) => c.command === 'nudge-signature')).toBe(true);
    });

    it('coaches Edit Text no-text fallback, match quality, Redact serious mode, and Compress sizes', () => {
      const base = { ...getDefaultSituation(), surface: 'editor' as const, docState: 'small' as const };
      const noText = evaluateClipSituation({ ...base, activeTool: 'edit-text', editTextNoTextFound: true }, NOW);
      expect(noText.proactiveRemark?.id).toBe(clipCopy.remarks.editorEditTextNoText.id);
      expect(noText.tapActions.some((c) => c.command === 'switch-subtool:text')).toBe(true);

      const applied = evaluateClipSituation({ ...base, activeTool: 'edit-text', editTextLastQuality: 'Good' }, NOW);
      expect(applied.contextLabel).toContain('Good match');
      expect(applied.tapActions.some((c) => c.command === 'open-compare')).toBe(true);

      const redact = evaluateClipSituation({ ...base, activeTool: 'redact', redactionBoxCount: 1 }, NOW);
      expect(redact.serious).toBe(true);
      expect(redact.ambientPose).toBe('serious');
      expect(redact.tapActions.some((c) => c.command === 'open-redaction-list')).toBe(true);

      const compress = evaluateClipSituation(
        { ...base, activeTool: 'compress', lastCompressBeforeBytes: 10 * 1024 * 1024, lastCompressAfterBytes: 2 * 1024 * 1024 },
        NOW
      );
      expect(compress.contextLabel).toBe('10.00 MB -> 2.00 MB');
    });
  });

  describe('3.2 & 3.3 Document & Behavior-Aware Coaching', () => {
    it('handles signed PDFs, large docs, many pages, stuck 20s, 3x undo, zoomed-in, tiny nudges, 30-min unsaved, and unapplied switch', () => {
      const base = { ...getDefaultSituation(), surface: 'editor' as const, docState: 'small' as const, activeTool: 'annotate' };

      const signed = evaluateClipSituation({ ...base, isSignedPdf: true }, NOW);
      expect(signed.serious).toBe(true);
      expect(signed.proactiveRemark?.id).toBe(clipCopy.remarks.editorSignedPdf.id);

      const large = evaluateClipSituation({ ...base, docState: 'large', pageCount: 150 }, NOW);
      expect(large.proactiveRemark?.speech).toBe("Big file. I'll keep things light.");

      const manyPages = evaluateClipSituation({ ...base, activeTool: 'organize', pageCount: 24, currentPageIndex: 0 }, NOW);
      expect(manyPages.tapActions.some((c) => c.command === 'open-jump-page')).toBe(true);

      const stuck = evaluateClipSituation({ ...base, stuckOnToolSec: 22 }, NOW);
      expect(stuck.proactiveRemark?.id).toBe(clipCopy.remarks.editorStuck.id);
      expect(stuck.tapActions.some((c) => c.command.startsWith('show-me:'))).toBe(true);

      const undoBurst = evaluateClipSituation({ ...base, recentUndoBurstCount: 3 }, NOW);
      expect(undoBurst.proactiveRemark?.speech).toBe('Rewinding a lot. Fresh start?');
      expect(undoBurst.tapActions.map((c) => c.command)).toEqual(
        expect.arrayContaining(['clear-page-marks', 'dismiss-remark'])
      );

      const zoomedIn = evaluateClipSituation({ ...base, zoomState: 'zoomed-in', zoom: 1.8 }, NOW);
      expect(zoomedIn.proactiveRemark?.speech).toBe('Lost? Fit brings you back.');
      expect(zoomedIn.tapActions.some((c) => c.command === 'zoom-fit')).toBe(true);

      const nudges = evaluateClipSituation({ ...base, tinyNudgeCount: 5 }, NOW);
      expect(nudges.tapActions.some((c) => c.command === 'zoom-in')).toBe(true);

      const unsaved30 = evaluateClipSituation({ ...base, unsavedEditDurationSec: 1850, changeCount: 4 }, NOW);
      expect(unsaved30.serious).toBe(true);
      expect(unsaved30.proactiveRemark?.id).toBe(clipCopy.remarks.editorLongUnsaved.id);

      const unapplied = evaluateClipSituation({ ...base, switchedWithoutApplyingTool: 'crop' }, NOW);
      expect(unapplied.proactiveRemark?.id).toBe(clipCopy.remarks.editorUnappliedSwitch.id);
    });
  });

  describe('3.6 & 3.7 Suppressions & Proactivity Rate Limits', () => {
    it('suppresses remarks during gestures, open keyboard, open sheet/modal, and honors Lively/Balanced/Quiet', () => {
      const base = { ...getDefaultSituation(), surface: 'editor' as const, docState: 'small' as const, activeTool: 'sign' };
      for (const flag of ['activeGesture', 'keyboardOpen', 'modalOrSheetOpen', 'toastShowing', 'isTourActive'] as const) {
        const res = evaluateProactiveAllowance({ ...base, [flag]: true }, { remarkId: 'test', speech: 'Test.' }, NOW);
        expect(res.allowed).toBe(false);
      }

      setClipProactivityPreference('quiet');
      const quiet = evaluateClipSituation({ ...base, proactivity: 'quiet' }, NOW);
      expect(quiet.proactiveRemark).toBeNull();

      setClipProactivityPreference('balanced');
      const balancedBlocked = evaluateProactiveAllowance(
        { ...base, proactivity: 'balanced', lastProactiveAt: NOW - 20_000 },
        { remarkId: 'test', speech: 'Test.' },
        NOW
      );
      expect(balancedBlocked.allowed).toBe(false);

      setClipProactivityPreference('lively');
      const livelyOk = evaluateProactiveAllowance(
        { ...base, proactivity: 'lively', lastProactiveAt: NOW - 15_000 },
        { remarkId: 'test', speech: 'Test.' },
        NOW
      );
      expect(livelyOk.allowed).toBe(true);
    });
  });
});
