import { useSyncExternalStore } from 'react';
import {
  ClipSituation,
  ClipSurface,
  DeviceFormFactor,
  MarketingSectionId,
  ProactivityLevel,
  ToolPageSectionId,
} from './types';
import {
  detectIsFirstVisit,
  getStoredProactivity,
  loadClipMemory,
  recordChipUsed,
  recordProactiveRemarkShown,
  recordRemarkDismissed,
  resetClipMemory,
  setSessionProactivityOverride,
  setStoredProactivity,
  acknowledgeDialItDown,
} from './memory';

const TOOL_SLUGS = new Set([
  'merge-pdf',
  'split-pdf',
  'compress-pdf',
  'edit-pdf',
  'sign-pdf',
  'rotate-pdf',
  'crop-pdf',
  'redact-pdf',
  'watermark-pdf',
  'add-page-numbers',
  'unlock-pdf',
  'image-to-pdf',
  'pdf-to-image',
  'organize-pdf',
  'flatten-pdf',
  'delete-pdf-pages',
  'extract-pdf-pages',
  'pdf-to-text',
  'txt-to-pdf',
  'protect-pdf',
]);

const TOOL_PAGE_SECTION_IDS = new Set<ToolPageSectionId>([
  'overview',
  'steps',
  'benefits',
  'faq',
  'related',
  'cta',
]);

const MARKETING_SECTION_IDS: MarketingSectionId[] = [
  'section-hero',
  'section-tools',
  'section-how-it-works',
  'section-what-you-get',
  'section-trade-offs',
  'section-meet-clip',
  'section-faq',
  'section-final-cta',
];

export function resolveSurfaceFromPath(pathname: string): {
  surface: ClipSurface;
  toolSlug: string | null;
} {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { surface: 'landing', toolSlug: null };
  if (clean.startsWith('/editor')) return { surface: 'editor', toolSlug: null };
  if (clean === '/privacy') return { surface: 'privacy', toolSlug: null };
  if (clean === '/security-model') return { surface: 'security-model', toolSlug: null };
  if (clean === '/terms') return { surface: 'terms', toolSlug: null };
  if (clean === '/about') return { surface: 'about', toolSlug: null };
  if (clean === '/how-it-works') return { surface: 'how-it-works', toolSlug: null };
  if (clean === '/faq') return { surface: 'faq', toolSlug: null };
  if (clean === '/contact') return { surface: 'contact', toolSlug: null };
  if (clean === '/diagnostics') return { surface: 'diagnostics', toolSlug: null };
  if (clean === '/clip-lab') return { surface: 'clip-lab', toolSlug: null };
  if (clean === '/licenses' || clean === '/third-party-licenses' || clean === '/type-specimen') {
    return { surface: 'other', toolSlug: null };
  }
  const seg = clean.slice(1);
  if (TOOL_SLUGS.has(seg) || seg.endsWith('-pdf')) {
    return { surface: 'tool-page', toolSlug: seg };
  }
  return { surface: '404', toolSlug: null };
}

export function getDefaultSituation(): ClipSituation {
  return {
    surface: 'landing',
    route: '/',
    toolSlug: null,
    marketingSection: 'section-hero',
    scrollDepthPct: 0,
    scrollVelocityPxPerSec: 0,
    timeOnPageSec: 0,
    lingeringOnPrimaryCta: false,
    lingeringOnToolsGrid: false,
    hoveredToolCardSlug: null,
    activeHowItWorksStep: 0,
    faqItemOpen: false,
    lastFaqClosedAt: 0,
    ctaHesitationCount: 0,
    hasShownHesitationNudge: false,
    hasSavedSession: false,
    toolPageSection: null,
    isFirstVisit: true,
    hasExplainableTargets: false,
    hasTourOnSurface: false,

    docState: 'none',
    pageCount: 0,
    currentPageIndex: 0,
    activeTool: 'none',
    annotationSubTool: 'pen',
    toolStep: 'pick',
    selectedObjectType: 'none',
    selectedPageCount: 0,
    signStep: 'create',
    signatureEmptyPadWarnedAt: 0,
    signatureOverlapsText: false,
    editTextNoTextFound: false,
    editTextLastQuality: null,
    redactionBoxCount: 0,
    lastCompressBeforeBytes: 0,
    lastCompressAfterBytes: 0,
    isSignedPdf: false,
    stuckOnToolSec: 0,
    tinyNudgeCount: 0,
    unsavedEditDurationSec: 0,
    switchedWithoutApplyingTool: null,
    changeCount: 0,
    canUndo: false,
    canRedo: false,
    recentUndoBurstCount: 0,
    lastAction: null,
    lastActionTimestamp: 0,
    exportState: 'idle',
    exportProgressPct: 0,
    exportPhase: null,
    zoomState: 'fitted',
    zoom: 1,
    modalOrSheetOpen: false,
    keyboardOpen: false,
    activeGesture: false,
    fileCheck: 'none',
    recentError: null,
    toastShowing: false,
    isTourActive: false,

    formFactor: 'desktop',
    pointerType: 'mouse',
    hardwareKeyboardLikely: true,
    isStandalone: false,
    isInstallable: false,
    isIOS: false,
    isOnline: true,
    tier: 'standard',
    theme: 'light',
    textScale: 100,
    reducedMotion: false,
    isDebugMode: false,

    expression: 'idle',
    prop: 'none',
    screenPosition: 'right',
    idleLevel: 'active',
    proactivity: 'lively',
    hushClip: false,
    shownRemarkCounts: {},
    usedTipIds: {},
    usedChipCounts: {},
    consecutiveDismissals: 0,
    dialDownOffered: false,
    recentProactiveTimestamps: [],
    lastProactiveAt: 0,
  };
}

let situation: ClipSituation = getDefaultSituation();
let overrideSituation: ClipSituation | null = null;
const listeners = new Set<() => void>();

let deferredInstallPrompt: { prompt?: () => Promise<void>; userChoice?: Promise<{ outcome: string }> } | null = null;

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

function shallowChanged(prev: ClipSituation, next: ClipSituation): boolean {
  const keys = Object.keys(next) as (keyof ClipSituation)[];
  for (const k of keys) {
    if (prev[k] !== next[k]) return true;
  }
  return false;
}

export function getClipSituationSnapshot(): ClipSituation {
  return overrideSituation || situation;
}

export function subscribeClipSituation(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useClipSituation(): ClipSituation {
  return useSyncExternalStore(
    subscribeClipSituation,
    getClipSituationSnapshot,
    getDefaultSituation
  );
}

export function updateClipSituation(patch: Partial<ClipSituation>): void {
  const next = { ...situation, ...patch };
  if (shallowChanged(situation, next)) {
    situation = next;
    notify();
  }
}

export function setClipSituationSimulatorOverride(sim: ClipSituation | null): void {
  overrideSituation = sim;
  notify();
}

export function syncMemoryIntoSituation(): void {
  const mem = loadClipMemory();
  updateClipSituation({
    proactivity: getStoredProactivity(),
    shownRemarkCounts: mem.shownRemarkCounts,
    usedTipIds: mem.usedTipIds,
    usedChipCounts: mem.usedChipCounts,
    consecutiveDismissals: mem.consecutiveDismissals,
    dialDownOffered: mem.dialDownOffered,
    recentProactiveTimestamps: mem.recentProactiveTimestamps,
    lastProactiveAt: mem.lastProactiveAt,
  });
}

export function setClipProactivityPreference(level: ProactivityLevel): void {
  setStoredProactivity(level);
  updateClipSituation({ proactivity: level });
}

export function setClipSessionProactivity(level: ProactivityLevel | null): void {
  setSessionProactivityOverride(level);
  updateClipSituation({ proactivity: getStoredProactivity() });
}

export function markProactiveRemarkShown(remarkId: string): void {
  const mem = recordProactiveRemarkShown(remarkId);
  updateClipSituation({
    shownRemarkCounts: mem.shownRemarkCounts,
    recentProactiveTimestamps: mem.recentProactiveTimestamps,
    lastProactiveAt: mem.lastProactiveAt,
    ...(remarkId === 'landing:cta-hesitate' ? { hasShownHesitationNudge: true } : {}),
  });
}

export function markProactiveRemarkDismissed(): void {
  const mem = recordRemarkDismissed();
  updateClipSituation({
    consecutiveDismissals: mem.consecutiveDismissals,
    dialDownOffered: mem.dialDownOffered,
  });
}

export function markClipChipUsed(chipId: string, tipId?: string): void {
  const mem = recordChipUsed(chipId, tipId);
  updateClipSituation({
    consecutiveDismissals: mem.consecutiveDismissals,
    usedChipCounts: mem.usedChipCounts,
    usedTipIds: mem.usedTipIds,
  });
}

export function applyDialItDownToBalanced(): void {
  const mem = acknowledgeDialItDown(true);
  updateClipSituation({
    proactivity: getStoredProactivity(),
    consecutiveDismissals: mem.consecutiveDismissals,
    dialDownOffered: mem.dialDownOffered,
  });
}

export function clearAllClipMemory(): void {
  const mem = resetClipMemory();
  updateClipSituation({
    proactivity: 'lively',
    shownRemarkCounts: mem.shownRemarkCounts,
    usedTipIds: mem.usedTipIds,
    usedChipCounts: mem.usedChipCounts,
    consecutiveDismissals: mem.consecutiveDismissals,
    dialDownOffered: mem.dialDownOffered,
    recentProactiveTimestamps: mem.recentProactiveTimestamps,
    lastProactiveAt: mem.lastProactiveAt,
  });
}

export function recordClipUserAction(action: string): void {
  const now = Date.now();
  const prevBurst = action === 'undo' && now - situation.lastActionTimestamp < 10_000
    ? situation.recentUndoBurstCount + 1
    : action === 'undo'
    ? 1
    : 0;
  const nextTinyNudge = action === 'nudge' ? situation.tinyNudgeCount + 1 : 0;
  updateClipSituation({
    lastAction: action,
    lastActionTimestamp: now,
    recentUndoBurstCount: prevBurst,
    tinyNudgeCount: nextTinyNudge,
    stuckOnToolSec: 0,
  });
}

export function triggerPwaInstallPrompt(): boolean {
  if (deferredInstallPrompt && typeof deferredInstallPrompt.prompt === 'function') {
    deferredInstallPrompt.prompt().catch(() => {});
    return true;
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('paperwork-request-install'));
  }
  return false;
}

export function detectDeviceEnvironment(): Pick<
  ClipSituation,
  | 'formFactor'
  | 'pointerType'
  | 'hardwareKeyboardLikely'
  | 'isStandalone'
  | 'isIOS'
  | 'isOnline'
  | 'reducedMotion'
  | 'tier'
  | 'theme'
  | 'isDebugMode'
> {
  if (typeof window === 'undefined') {
    return {
      formFactor: 'desktop',
      pointerType: 'mouse',
      hardwareKeyboardLikely: true,
      isStandalone: false,
      isIOS: false,
      isOnline: true,
      reducedMotion: false,
      tier: 'standard',
      theme: 'light',
      isDebugMode: false,
    };
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const anyFinePointer = window.matchMedia?.('(any-pointer: fine)').matches ?? false;
  const isPhone = width < 768 || (coarsePointer && height < 500);
  const formFactor: DeviceFormFactor = isPhone ? 'phone' : width < 1180 ? 'tablet' : 'desktop';
  const pointerType: 'touch' | 'mouse' = coarsePointer && !anyFinePointer ? 'touch' : 'mouse';
  const hardwareKeyboardLikely = formFactor !== 'phone' && anyFinePointer;

  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as { standalone?: boolean }).standalone === true;

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
  const reducedMotion =
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  let tier: 'standard' | 'lite' = 'standard';
  try {
    const perfPref = window.localStorage.getItem('paperwork_performance_mode');
    if (perfPref === 'lite') {
      tier = 'lite';
    } else if (perfPref !== 'standard') {
      const mem = (navigator as { deviceMemory?: number }).deviceMemory;
      if (typeof mem === 'number' && mem <= 2) tier = 'lite';
    }
  } catch {}

  const isDark = document.documentElement.classList.contains('dark');
  const isDebugMode =
    typeof window !== 'undefined' &&
    (new URLSearchParams(window.location.search).get('debug') === '1' || import.meta.env.DEV);

  return {
    formFactor,
    pointerType,
    hardwareKeyboardLikely,
    isStandalone,
    isIOS,
    isOnline,
    reducedMotion,
    tier,
    theme: isDark ? 'dark' : 'light',
    isDebugMode,
  };
}

let initialized = false;
let cleanupObservers: (() => void) | null = null;
let routeStartTime = Date.now();
let sectionObserver: IntersectionObserver | null = null;

export function syncClipRoute(pathname: string, search = ''): void {
  const { surface, toolSlug } = resolveSurfaceFromPath(pathname);
  routeStartTime = Date.now();

  if (sectionObserver) {
    sectionObserver.disconnect();
    sectionObserver = null;
  }

  const explainCount =
    typeof document !== 'undefined' ? document.querySelectorAll('[data-clip-explain]').length : 0;

  const isDebugMode =
    (search && new URLSearchParams(search).get('debug') === '1') ||
    (typeof import.meta !== 'undefined' && Boolean(import.meta.env?.DEV));

  updateClipSituation({
    ...detectDeviceEnvironment(),
    surface,
    route: pathname + search,
    toolSlug,
    marketingSection: surface === 'landing' ? 'section-hero' : null,
    scrollDepthPct: 0,
    scrollVelocityPxPerSec: 0,
    timeOnPageSec: 0,
    lingeringOnPrimaryCta: false,
    lingeringOnToolsGrid: false,
    hoveredToolCardSlug: null,
    activeHowItWorksStep: 0,
    faqItemOpen: false,
    lastFaqClosedAt: 0,
    ctaHesitationCount: 0,
    hasSavedSession: false,
    toolPageSection: surface === 'tool-page' ? 'overview' : null,
    selectedPageCount: 0,
    signStep: 'create',
    signatureEmptyPadWarnedAt: 0,
    signatureOverlapsText: false,
    editTextNoTextFound: false,
    editTextLastQuality: null,
    redactionBoxCount: 0,
    lastCompressBeforeBytes: 0,
    lastCompressAfterBytes: 0,
    isSignedPdf: false,
    stuckOnToolSec: 0,
    tinyNudgeCount: 0,
    unsavedEditDurationSec: 0,
    switchedWithoutApplyingTool: null,
    hasExplainableTargets: explainCount > 0,
    hasTourOnSurface: surface === 'editor',
    isDebugMode,
  });

  if (typeof window !== 'undefined' && surface === 'landing') {
    import('idb-keyval')
      .then(({ get }) => get('paperwork_autosave_edits'))
      .then((saved) => {
        if (situation.surface === 'landing') {
          updateClipSituation({ hasSavedSession: Boolean(saved) });
        }
      })
      .catch(() => {});
  }

  if (typeof window !== 'undefined' && (surface === 'landing' || surface === 'tool-page') && typeof IntersectionObserver !== 'undefined') {
    window.setTimeout(() => {
      if (situation.surface !== surface) return;
      if (surface === 'landing') {
        sectionObserver = new IntersectionObserver(
          (entries) => {
            let bestId: MarketingSectionId | null = null;
            let bestRatio = 0;
            let bestHowStep: 0 | 1 | 2 | 3 = situation.activeHowItWorksStep;
            let howStepRatio = 0;

            for (const entry of entries) {
              const targetEl = entry.target as HTMLElement;
              const howStepAttr = targetEl.getAttribute('data-how-step');
              if (howStepAttr) {
                if (entry.isIntersecting && entry.intersectionRatio >= howStepRatio) {
                  const parsed = Number(howStepAttr);
                  if (parsed === 1 || parsed === 2 || parsed === 3) {
                    bestHowStep = parsed;
                    howStepRatio = entry.intersectionRatio;
                  }
                }
                continue;
              }
              if (entry.isIntersecting && entry.intersectionRatio >= bestRatio) {
                const id = targetEl.id as MarketingSectionId;
                if (MARKETING_SECTION_IDS.includes(id)) {
                  bestId = id;
                  bestRatio = entry.intersectionRatio;
                }
              }
            }

            const patch: Partial<ClipSituation> = {};
            if (bestId && bestId !== situation.marketingSection) {
              patch.marketingSection = bestId;
              if (bestId !== 'section-how-it-works') {
                patch.activeHowItWorksStep = 0;
              }
              if (bestId !== 'section-tools' && situation.lingeringOnToolsGrid) {
                patch.lingeringOnToolsGrid = false;
              }
            }
            if (howStepRatio > 0 && bestHowStep !== situation.activeHowItWorksStep) {
              patch.activeHowItWorksStep = bestHowStep;
            }
            if (Object.keys(patch).length > 0) {
              updateClipSituation(patch);
            }
          },
          { threshold: [0.25, 0.55] }
        );
        for (const id of MARKETING_SECTION_IDS) {
          const el = document.getElementById(id);
          if (el) sectionObserver.observe(el);
        }
        document.querySelectorAll('[data-how-step]').forEach((el) => {
          sectionObserver?.observe(el);
        });
      } else if (surface === 'tool-page') {
        sectionObserver = new IntersectionObserver(
          (entries) => {
            let bestSection: ToolPageSectionId | null = null;
            let bestRatio = 0;
            for (const entry of entries) {
              const attr = (entry.target as HTMLElement).getAttribute('data-tool-section') as ToolPageSectionId | null;
              if (attr && TOOL_PAGE_SECTION_IDS.has(attr) && entry.isIntersecting && entry.intersectionRatio >= bestRatio) {
                bestSection = attr;
                bestRatio = entry.intersectionRatio;
              }
            }
            if (bestSection && bestSection !== situation.toolPageSection) {
              updateClipSituation({ toolPageSection: bestSection });
            }
          },
          { threshold: [0.25, 0.55] }
        );
        document.querySelectorAll('[data-tool-section]').forEach((el) => {
          sectionObserver?.observe(el);
        });
      }
    }, 60);
  }
}

export function initClipSituationObservers(): () => void {
  if (typeof window === 'undefined') return () => {};
  if (initialized && cleanupObservers) return cleanupObservers;
  initialized = true;

  const mem = loadClipMemory();
  updateClipSituation({
    isFirstVisit: detectIsFirstVisit(),
    proactivity: getStoredProactivity(),
    shownRemarkCounts: mem.shownRemarkCounts,
    usedTipIds: mem.usedTipIds,
    usedChipCounts: mem.usedChipCounts,
    consecutiveDismissals: mem.consecutiveDismissals,
    dialDownOffered: mem.dialDownOffered,
    recentProactiveTimestamps: mem.recentProactiveTimestamps,
    lastProactiveAt: mem.lastProactiveAt,
    ...detectDeviceEnvironment(),
  });

  // Debounced scroll depth & velocity with idle decay (zero per-frame React re-renders)
  let lastScrollY = window.scrollY;
  let lastScrollAt = performance.now();
  let scrollDebounce: number | null = null;
  let scrollDecayTimer: number | null = null;
  let currentVelocity = 0;

  const onScroll = () => {
    const now = performance.now();
    const dt = Math.max(16, now - lastScrollAt);
    const dy = Math.abs(window.scrollY - lastScrollY);
    currentVelocity = Math.round((dy / dt) * 1000);
    lastScrollY = window.scrollY;
    lastScrollAt = now;

    if (scrollDebounce) window.clearTimeout(scrollDebounce);
    scrollDebounce = window.setTimeout(() => {
      const docHeight = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const depth = Math.min(100, Math.max(0, Math.round((window.scrollY / docHeight) * 100)));
      updateClipSituation({
        scrollDepthPct: depth,
        scrollVelocityPxPerSec: currentVelocity,
      });
    }, 140);

    if (scrollDecayTimer) window.clearTimeout(scrollDecayTimer);
    scrollDecayTimer = window.setTimeout(() => {
      currentVelocity = 0;
      if (situation.scrollVelocityPxPerSec !== 0) {
        updateClipSituation({ scrollVelocityPxPerSec: 0 });
      }
    }, 450);
  };

  // Tool card hover/touch & primary CTA linger/hesitation without per-frame React updates
  let ctaLingerTimer: number | null = null;
  let hoverDebounce: number | null = null;
  let ctaHoveredActive = false;

  const onPointerOver = (e: PointerEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    if (e.pointerType !== 'touch') {
      const toolEl = target.closest?.('[data-clip-tool-slug]') as HTMLElement | null;
      const slug = toolEl?.getAttribute('data-clip-tool-slug') || null;
      if (slug !== situation.hoveredToolCardSlug) {
        if (hoverDebounce) window.clearTimeout(hoverDebounce);
        hoverDebounce = window.setTimeout(() => {
          updateClipSituation({
            hoveredToolCardSlug: slug,
            ...(slug ? { lingeringOnToolsGrid: false } : {}),
          });
        }, 120);
      }
    }

    const ctaEl = target.closest?.('[data-clip-cta="primary"]') as HTMLElement | null;
    if (ctaEl) {
      ctaHoveredActive = true;
      if (!ctaLingerTimer) {
        ctaLingerTimer = window.setTimeout(() => {
          updateClipSituation({ lingeringOnPrimaryCta: true });
        }, 1600);
      }
    } else if (ctaLingerTimer) {
      window.clearTimeout(ctaLingerTimer);
      ctaLingerTimer = null;
      if (situation.lingeringOnPrimaryCta) {
        updateClipSituation({ lingeringOnPrimaryCta: false });
      }
    }
  };

  const onPointerOut = (e: PointerEvent) => {
    if (!ctaHoveredActive) return;
    const target = e.target as HTMLElement | null;
    const related = e.relatedTarget as HTMLElement | null;
    const leftCta = target?.closest?.('[data-clip-cta="primary"]');
    const enteredSameCta = related?.closest?.('[data-clip-cta="primary"]');
    if (leftCta && !enteredSameCta) {
      ctaHoveredActive = false;
      updateClipSituation({
        ctaHesitationCount: situation.ctaHesitationCount + 1,
      });
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    if (e.pointerType === 'touch') {
      const toolEl = target.closest?.('[data-clip-tool-slug]') as HTMLElement | null;
      const slug = toolEl?.getAttribute('data-clip-tool-slug') || null;
      if (slug !== situation.hoveredToolCardSlug) {
        updateClipSituation({
          hoveredToolCardSlug: slug,
          ...(slug ? { lingeringOnToolsGrid: false } : {}),
        });
      }
      const ctaEl = target.closest?.('[data-clip-cta="primary"]') as HTMLElement | null;
      if (ctaEl) {
        updateClipSituation({
          ctaHesitationCount: situation.ctaHesitationCount + 1,
        });
      }
    }
  };

  const onClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    const ctaEl = target?.closest?.('[data-clip-cta="primary"]') as HTMLElement | null;
    if (ctaEl) {
      ctaHoveredActive = false;
      updateClipSituation({
        ctaHesitationCount: 0,
        lingeringOnPrimaryCta: false,
      });
    }
  };

  // Virtual keyboard + viewport resize check (debounced)
  let resizeTimer: number | null = null;
  const onViewportChange = () => {
    if (resizeTimer) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const vpHeight = window.visualViewport?.height ?? window.innerHeight;
      const env = detectDeviceEnvironment();
      const keyboardOpen = env.formFactor === 'phone' && window.innerHeight - vpHeight > 140;
      const explainCount = document.querySelectorAll('[data-clip-explain]').length;
      updateClipSituation({
        ...env,
        keyboardOpen,
        hasExplainableTargets: explainCount > 0,
      });
    }, 120);
  };

  const onOnline = () => updateClipSituation({ isOnline: true });
  const onOffline = () => updateClipSituation({ isOnline: false });

  const onBeforeInstallPrompt = (e: Event) => {
    deferredInstallPrompt = e as unknown as {
      prompt?: () => Promise<void>;
      userChoice?: Promise<{ outcome: string }>;
    };
    updateClipSituation({ isInstallable: true });
  };

  const onAppInstalled = () => {
    deferredInstallPrompt = null;
    updateClipSituation({ isInstallable: false, isStandalone: true });
  };

  // Low-frequency dwell timer (2s) paused via visibilitychange without setInterval
  let dwellTimeout: number | null = null;
  let toolsEnteredAt = 0;
  let lastTrackedSection: MarketingSectionId | null = null;

  const scheduleDwellTick = () => {
    if (dwellTimeout) window.clearTimeout(dwellTimeout);
    if (document.hidden) return;
    dwellTimeout = window.setTimeout(() => {
      if (!document.hidden) {
        const now = Date.now();
        const elapsedSec = Math.floor((now - routeStartTime) / 1000);
        if (situation.marketingSection !== lastTrackedSection) {
          lastTrackedSection = situation.marketingSection;
          toolsEnteredAt = situation.marketingSection === 'section-tools' ? now : 0;
        }
        const explainCount = document.querySelectorAll('[data-clip-explain]').length;
        const heroLingerReady =
          situation.surface === 'landing' &&
          situation.marketingSection === 'section-hero' &&
          elapsedSec >= 6 &&
          !situation.hoveredToolCardSlug &&
          situation.scrollDepthPct < 5;
        const toolsLingerReady =
          situation.surface === 'landing' &&
          situation.marketingSection === 'section-tools' &&
          toolsEnteredAt > 0 &&
          now - toolsEnteredAt >= 6000 &&
          !situation.hoveredToolCardSlug;

        const patch: Partial<ClipSituation> = {
          hasExplainableTargets: explainCount > 0,
        };
        if (elapsedSec !== situation.timeOnPageSec) {
          patch.timeOnPageSec = elapsedSec;
        }
        if (heroLingerReady && !situation.lingeringOnPrimaryCta) {
          patch.lingeringOnPrimaryCta = true;
        }
        if (toolsLingerReady && !situation.lingeringOnToolsGrid) {
          patch.lingeringOnToolsGrid = true;
        }
        updateClipSituation(patch);
      }
      scheduleDwellTick();
    }, 2000);
  };
  const onVisibilityChange = () => {
    if (document.hidden) {
      if (dwellTimeout) {
        window.clearTimeout(dwellTimeout);
        dwellTimeout = null;
      }
    } else {
      scheduleDwellTick();
    }
  };
  scheduleDwellTick();

  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('pointerover', onPointerOver, { passive: true });
  document.addEventListener('pointerout', onPointerOut, { passive: true });
  document.addEventListener('pointerdown', onPointerDown, { passive: true });
  document.addEventListener('click', onClick, { passive: true });
  window.addEventListener('resize', onViewportChange, { passive: true });
  window.visualViewport?.addEventListener('resize', onViewportChange, { passive: true });
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
  window.addEventListener('appinstalled', onAppInstalled);
  document.addEventListener('visibilitychange', onVisibilityChange);

  cleanupObservers = () => {
    window.removeEventListener('scroll', onScroll);
    document.removeEventListener('pointerover', onPointerOver);
    document.removeEventListener('pointerout', onPointerOut);
    document.removeEventListener('pointerdown', onPointerDown);
    document.removeEventListener('click', onClick);
    window.removeEventListener('resize', onViewportChange);
    window.visualViewport?.removeEventListener('resize', onViewportChange);
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
    window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.removeEventListener('appinstalled', onAppInstalled);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (dwellTimeout) window.clearTimeout(dwellTimeout);
    if (sectionObserver) sectionObserver.disconnect();
    if (scrollDebounce) window.clearTimeout(scrollDebounce);
    if (scrollDecayTimer) window.clearTimeout(scrollDecayTimer);
    if (hoverDebounce) window.clearTimeout(hoverDebounce);
    if (ctaLingerTimer) window.clearTimeout(ctaLingerTimer);
    if (resizeTimer) window.clearTimeout(resizeTimer);
    initialized = false;
    cleanupObservers = null;
  };

  return cleanupObservers;
}
