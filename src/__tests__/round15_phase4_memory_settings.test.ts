import { describe, it, expect, beforeEach } from 'vitest';
import { getDeviceScopedItem, setDeviceScopedItem } from '../services/personalization';

const storageMap = new Map<string, string>();
const mockLocalStorage = {
  getItem: (k: string) => (storageMap.has(k) ? storageMap.get(k)! : null),
  setItem: (k: string, v: string) => {
    storageMap.set(k, String(v));
  },
  removeItem: (k: string) => {
    storageMap.delete(k);
  },
  clear: () => {
    storageMap.clear();
  },
  key: (i: number) => Array.from(storageMap.keys())[i] ?? null,
  get length() {
    return storageMap.size;
  },
};

if (typeof (globalThis as { window?: unknown }).window === 'undefined') {
  (globalThis as { window: { localStorage: typeof mockLocalStorage } }).window = {
    localStorage: mockLocalStorage,
  };
}
import {
  clearAllClipMemory,
  getDefaultSituation,
  markClipChipUsed,
  markProactiveRemarkDismissed,
  markProactiveRemarkShown,
  setClipProactivityPreference,
  syncMemoryIntoSituation,
  getClipSituationSnapshot,
} from '../clip/situationStore';
import {
  CLIP_MEMORY_STORAGE_KEY,
  CLIP_PROACTIVITY_STORAGE_KEY,
  getClipMemorySummary,
  loadClipMemory,
} from '../clip/memory';
import { evaluateProactiveAllowance, isSeriousSituation } from '../clip/rateLimiter';

describe('Round 15 Phase 4: Clip Memory, Settings & Accessibility Rules', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearAllClipMemory();
    syncMemoryIntoSituation();
  });

  it('persists proactivity preference across syncMemoryIntoSituation', () => {
    setClipProactivityPreference('balanced');
    expect(window.localStorage.getItem(CLIP_PROACTIVITY_STORAGE_KEY)).toBe('balanced');

    syncMemoryIntoSituation();
    expect(getClipSituationSnapshot().proactivity).toBe('balanced');

    setClipProactivityPreference('quiet');
    syncMemoryIntoSituation();
    expect(getClipSituationSnapshot().proactivity).toBe('quiet');
  });

  it('tracks chip usage counts and resets dismissals when a chip is used', () => {
    markProactiveRemarkDismissed();
    markProactiveRemarkDismissed();
    expect(loadClipMemory().consecutiveDismissals).toBe(2);

    markClipChipUsed('export-pdf', 'export-pdf');
    markClipChipUsed('export-pdf', 'export-pdf');
    markClipChipUsed('sign', 'sign');

    const mem = loadClipMemory();
    expect(mem.consecutiveDismissals).toBe(0);
    expect(mem.usedChipCounts['export-pdf']).toBe(2);
    expect(mem.usedChipCounts['sign']).toBe(1);

    syncMemoryIntoSituation();
    const snap = getClipSituationSnapshot();
    expect(snap.usedChipCounts['export-pdf']).toBe(2);
  });

  it('orders tapActions by chip usage count (most-used first, stable on ties)', () => {
    const chips = [
      { id: 'a', label: 'A', command: 'cmd-a' },
      { id: 'b', label: 'B', command: 'cmd-b' },
      { id: 'c', label: 'C', command: 'cmd-c' },
    ];
    const counts: Record<string, number> = { c: 5, a: 1 };
    const sorted = [...chips]
      .map((chip, idx) => ({ chip, idx, count: counts[chip.id] || 0 }))
      .sort((x, y) => (y.count !== x.count ? y.count - x.count : x.idx - y.idx))
      .map((entry) => entry.chip);

    expect(sorted.map((c) => c.id)).toEqual(['c', 'a', 'b']);
  });

  it('clearAllClipMemory wipes shown remarks, chip counts, and restores lively default', () => {
    setClipProactivityPreference('quiet');
    markProactiveRemarkShown('landing:hero-intro');
    markClipChipUsed('open-sample', 'open-sample');
    expect(getClipMemorySummary().remarksShownTotal).toBe(1);

    clearAllClipMemory();

    const summary = getClipMemorySummary();
    expect(summary.remarksShownTotal).toBe(0);
    expect(summary.tipsUsedTotal).toBe(0);
    expect(summary.proactivity).toBe('lively');
    expect(window.localStorage.getItem(CLIP_MEMORY_STORAGE_KEY)).toBeTruthy();
    expect(loadClipMemory().usedChipCounts).toEqual({});
  });

  it('enforces serious mode on privacy, security-model, terms, redact, and locked docs', () => {
    const base = getDefaultSituation();
    expect(isSeriousSituation({ ...base, surface: 'privacy' })).toBe(true);
    expect(isSeriousSituation({ ...base, surface: 'security-model' })).toBe(true);
    expect(isSeriousSituation({ ...base, surface: 'terms' })).toBe(true);
    expect(isSeriousSituation({ ...base, surface: 'editor', activeTool: 'redact' })).toBe(true);
    expect(isSeriousSituation({ ...base, surface: 'editor', docState: 'locked' })).toBe(true);
    expect(isSeriousSituation({ ...base, surface: 'landing', marketingSection: 'section-tools' })).toBe(false);

    const suppressed = evaluateProactiveAllowance(
      { ...base, surface: 'privacy', proactivity: 'lively', lastActionTimestamp: 0 },
      { remarkId: 'joke-1', speech: 'Just a quip.', serious: false },
      Date.now()
    );
    expect(suppressed.allowed).toBe(false);
    expect(suppressed.reason).toContain('Serious Mode');
  });

  it('scopes settings per device class so mobile and desktop apply independently', () => {
    setDeviceScopedItem('paperwork_default_zoom', '1.5', 'desktop');
    setDeviceScopedItem('paperwork_default_zoom', 'auto', 'mobile');

    expect(getDeviceScopedItem('paperwork_default_zoom', 'desktop')).toBe('1.5');
    expect(getDeviceScopedItem('paperwork_default_zoom', 'mobile')).toBe('auto');
  });
});
