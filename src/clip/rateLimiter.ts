import { ClipSituation, ProactivityLevel } from './types';

export interface ProactivityBudget {
  minGapMs: number;
  maxPerTenMinutes: number;
}

export const PROACTIVITY_BUDGETS: Record<ProactivityLevel, ProactivityBudget> = {
  lively: { minGapMs: 12_000, maxPerTenMinutes: 10 },
  balanced: { minGapMs: 40_000, maxPerTenMinutes: 4 },
  quiet: { minGapMs: Infinity, maxPerTenMinutes: 0 },
};

const SERIOUS_SURFACES = new Set(['privacy', 'security-model', 'terms']);

export function isSeriousSituation(situation: ClipSituation): boolean {
  if (SERIOUS_SURFACES.has(situation.surface)) return true;
  if (situation.marketingSection === 'section-trade-offs') return true;
  if (situation.surface === 'tool-page' && (situation.toolSlug === 'redact-pdf' || situation.toolSlug === 'unlock-pdf' || situation.toolSlug === 'protect-pdf')) {
    return true;
  }
  if (situation.activeTool === 'redact' || situation.activeTool === 'unlock' || situation.activeTool === 'protect') {
    return true;
  }
  if (situation.docState === 'locked') return true;
  if (situation.isSignedPdf && situation.changeCount > 0) return true;
  if (situation.unsavedEditDurationSec >= 1800 && situation.changeCount > 0) return true;
  if (situation.recentError !== null || situation.exportState === 'error') return true;
  return false;
}

export interface RateLimitDecision {
  allowed: boolean;
  reason: string;
}

export function evaluateProactiveAllowance(
  situation: ClipSituation,
  candidate: {
    remarkId?: string;
    speech?: string;
    cooldownMs?: number;
    maxShowsPerDevice?: number;
    serious?: boolean;
  } | null,
  now = Date.now()
): RateLimitDecision {
  if (!candidate || !candidate.remarkId || !candidate.speech) {
    return { allowed: false, reason: 'No remark proposed by matching rule' };
  }

  if (situation.hushClip) {
    return { allowed: false, reason: 'Hush Clip is enabled' };
  }

  if (situation.isTourActive) {
    return { allowed: false, reason: 'Suppressed during active tour' };
  }

  if (situation.activeGesture) {
    return { allowed: false, reason: 'Suppressed during active gesture' };
  }

  if (situation.keyboardOpen) {
    return { allowed: false, reason: 'Suppressed while on-screen keyboard is open' };
  }

  if (situation.modalOrSheetOpen) {
    return { allowed: false, reason: 'Suppressed while a modal or bottom sheet is open' };
  }

  if (situation.toastShowing) {
    return { allowed: false, reason: 'Suppressed while a toast notification is visible' };
  }

  if (situation.scrollVelocityPxPerSec > 900) {
    return { allowed: false, reason: 'Suppressed while scrolling quickly' };
  }

  if (situation.proactivity === 'quiet') {
    return { allowed: false, reason: 'Proactivity is set to Quiet' };
  }

  if (situation.lastActionTimestamp > 0 && now - situation.lastActionTimestamp < 2000) {
    return { allowed: false, reason: 'Waiting 2s after user last action' };
  }

  const seriousContext = isSeriousSituation(situation);
  if (seriousContext && !candidate.serious) {
    return { allowed: false, reason: 'Suppressed in Serious Mode (non-essential remark)' };
  }

  // Max per-device show cap (default 2)
  const maxShows = candidate.maxShowsPerDevice ?? 2;
  const shownCount = situation.shownRemarkCounts[candidate.remarkId] || 0;
  if (shownCount >= maxShows) {
    return {
      allowed: false,
      reason: `Remark "${candidate.remarkId}" reached per-device limit (${shownCount}/${maxShows})`,
    };
  }

  // Min gap between proactive remarks
  const budget = PROACTIVITY_BUDGETS[situation.proactivity];
  const requiredGapMs = Math.max(budget.minGapMs, candidate.cooldownMs ?? 0);
  if (situation.lastProactiveAt > 0 && now - situation.lastProactiveAt < requiredGapMs) {
    const remainingSec = Math.ceil((requiredGapMs - (now - situation.lastProactiveAt)) / 1000);
    return {
      allowed: false,
      reason: `Rate limit: ${remainingSec}s remaining before next remark (${situation.proactivity})`,
    };
  }

  // Rolling 10-minute cap
  const tenMinAgo = now - 600_000;
  const recentInWindow = situation.recentProactiveTimestamps.filter((ts) => ts >= tenMinAgo);
  if (recentInWindow.length >= budget.maxPerTenMinutes) {
    return {
      allowed: false,
      reason: `10-minute cap reached (${recentInWindow.length}/${budget.maxPerTenMinutes} in ${situation.proactivity})`,
    };
  }

  return {
    allowed: true,
    reason: `Allowed under ${situation.proactivity} budget (${recentInWindow.length}/${budget.maxPerTenMinutes} in 10m)`,
  };
}
