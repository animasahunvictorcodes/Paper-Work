import { ProactivityLevel } from './types';

export const CLIP_MEMORY_STORAGE_KEY = 'paperwork_clip_memory_v1';
export const CLIP_PROACTIVITY_STORAGE_KEY = 'paperwork_clip_proactivity';
export const CLIP_POSITION_OFFSET_KEY = 'paperwork_clip_offset_v1';

export interface ClipMemoryState {
  shownRemarkCounts: Record<string, number>;
  usedTipIds: Record<string, number>;
  usedChipCounts: Record<string, number>;
  consecutiveDismissals: number;
  dialDownOffered: boolean;
  recentProactiveTimestamps: number[];
  lastProactiveAt: number;
  firstVisitRecorded: boolean;
}

const DEFAULT_MEMORY: ClipMemoryState = {
  shownRemarkCounts: {},
  usedTipIds: {},
  usedChipCounts: {},
  consecutiveDismissals: 0,
  dialDownOffered: false,
  recentProactiveTimestamps: [],
  lastProactiveAt: 0,
  firstVisitRecorded: false,
};

let sessionProactivityOverride: ProactivityLevel | null = null;
let cachedIsFirstVisit: boolean | null = null;

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function loadClipMemory(): ClipMemoryState {
  if (!canUseStorage()) {
    return { ...DEFAULT_MEMORY };
  }
  try {
    const raw = window.localStorage.getItem(CLIP_MEMORY_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_MEMORY };
    }
    const parsed = JSON.parse(raw) as Partial<ClipMemoryState>;
    return {
      shownRemarkCounts:
        parsed.shownRemarkCounts && typeof parsed.shownRemarkCounts === 'object'
          ? parsed.shownRemarkCounts
          : {},
      usedTipIds:
        parsed.usedTipIds && typeof parsed.usedTipIds === 'object' ? parsed.usedTipIds : {},
      usedChipCounts:
        parsed.usedChipCounts && typeof parsed.usedChipCounts === 'object'
          ? parsed.usedChipCounts
          : {},
      consecutiveDismissals:
        typeof parsed.consecutiveDismissals === 'number' ? parsed.consecutiveDismissals : 0,
      dialDownOffered: Boolean(parsed.dialDownOffered),
      recentProactiveTimestamps: Array.isArray(parsed.recentProactiveTimestamps)
        ? parsed.recentProactiveTimestamps.filter((n): n is number => typeof n === 'number')
        : [],
      lastProactiveAt: typeof parsed.lastProactiveAt === 'number' ? parsed.lastProactiveAt : 0,
      firstVisitRecorded: Boolean(parsed.firstVisitRecorded),
    };
  } catch {
    return { ...DEFAULT_MEMORY };
  }
}

export function saveClipMemory(state: ClipMemoryState): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(CLIP_MEMORY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota / private browsing errors safely
  }
}

/**
 * Determine whether this device has visited before without mutating existing history counts.
 * Cached for the active session so the first visit stays consistent until reload.
 */
export function detectIsFirstVisit(): boolean {
  if (cachedIsFirstVisit !== null) return cachedIsFirstVisit;
  const mem = loadClipMemory();
  cachedIsFirstVisit = !mem.firstVisitRecorded;
  if (!mem.firstVisitRecorded && canUseStorage()) {
    saveClipMemory({ ...mem, firstVisitRecorded: true });
  }
  return cachedIsFirstVisit;
}

export function getStoredProactivity(): ProactivityLevel {
  if (sessionProactivityOverride) return sessionProactivityOverride;
  if (!canUseStorage()) return 'lively';
  try {
    const saved = window.localStorage.getItem(CLIP_PROACTIVITY_STORAGE_KEY);
    if (saved === 'quiet' || saved === 'balanced' || saved === 'lively') {
      return saved;
    }
  } catch {
    // Ignore storage read failures
  }
  return 'lively';
}

export function setStoredProactivity(level: ProactivityLevel): void {
  sessionProactivityOverride = null;
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(CLIP_PROACTIVITY_STORAGE_KEY, level);
  } catch {
    // Ignore storage errors
  }
}

export function setSessionProactivityOverride(level: ProactivityLevel | null): void {
  sessionProactivityOverride = level;
}

export function recordProactiveRemarkShown(remarkId: string, now = Date.now()): ClipMemoryState {
  const mem = loadClipMemory();
  const windowCutoff = now - 600_000;
  const recent = mem.recentProactiveTimestamps.filter((ts) => ts >= windowCutoff);
  recent.push(now);

  const next: ClipMemoryState = {
    ...mem,
    shownRemarkCounts: {
      ...mem.shownRemarkCounts,
      [remarkId]: (mem.shownRemarkCounts[remarkId] || 0) + 1,
    },
    recentProactiveTimestamps: recent.slice(-25),
    lastProactiveAt: now,
  };
  saveClipMemory(next);
  return next;
}

export function recordRemarkDismissed(): ClipMemoryState {
  const mem = loadClipMemory();
  const consecutiveDismissals = mem.consecutiveDismissals + 1;
  const next: ClipMemoryState = {
    ...mem,
    consecutiveDismissals,
    dialDownOffered: mem.dialDownOffered || consecutiveDismissals >= 3,
  };
  saveClipMemory(next);
  return next;
}

export function recordChipUsed(chipId: string, tipId?: string): ClipMemoryState {
  const mem = loadClipMemory();
  const next: ClipMemoryState = {
    ...mem,
    consecutiveDismissals: 0,
    usedChipCounts: {
      ...mem.usedChipCounts,
      [chipId]: (mem.usedChipCounts[chipId] || 0) + 1,
    },
    usedTipIds: tipId
      ? {
          ...mem.usedTipIds,
          [tipId]: (mem.usedTipIds[tipId] || 0) + 1,
        }
      : mem.usedTipIds,
  };
  saveClipMemory(next);
  return next;
}

export function acknowledgeDialItDown(switchToBalanced = true): ClipMemoryState {
  if (switchToBalanced) {
    sessionProactivityOverride = 'balanced';
  }
  const mem = loadClipMemory();
  const next: ClipMemoryState = {
    ...mem,
    consecutiveDismissals: 0,
    dialDownOffered: false,
  };
  saveClipMemory(next);
  return next;
}

export function resetClipMemory(): ClipMemoryState {
  sessionProactivityOverride = null;
  cachedIsFirstVisit = null;
  const reset: ClipMemoryState = {
    ...DEFAULT_MEMORY,
    firstVisitRecorded: true,
  };
  if (canUseStorage()) {
    try {
      window.localStorage.removeItem(CLIP_MEMORY_STORAGE_KEY);
      window.localStorage.setItem(CLIP_PROACTIVITY_STORAGE_KEY, 'lively');
      window.localStorage.removeItem(CLIP_POSITION_OFFSET_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  saveClipMemory(reset);
  return reset;
}

export function getClipMemorySummary(mem = loadClipMemory()): {
  remarksShownTotal: number;
  tipsUsedTotal: number;
  consecutiveDismissals: number;
  proactivity: ProactivityLevel;
} {
  const remarksShownTotal = Object.values(mem.shownRemarkCounts).reduce((a, b) => a + b, 0);
  const tipsUsedTotal = Object.values(mem.usedTipIds).reduce((a, b) => a + b, 0);
  return {
    remarksShownTotal,
    tipsUsedTotal,
    consecutiveDismissals: mem.consecutiveDismissals,
    proactivity: getStoredProactivity(),
  };
}
