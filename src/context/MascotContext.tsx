import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { sounds } from '../services/soundEffects';
import { getClipSituationSnapshot } from '../clip/situationStore';
import { evaluateClipSituation } from '../clip/rules';

export type MascotExpression =
  | 'idle'
  | 'curious'
  | 'wave'
  | 'working'
  | 'thinking'
  | 'happy'
  | 'delighted'
  | 'proud'
  | 'surprised'
  | 'confused'
  | 'sleepy'
  | 'serious'
  | 'blink'
  | 'glance'
  | 'wince'
  | 'startled'
  | 'asleep';

export type MascotProp =
  | 'none'
  | 'merge'
  | 'split'
  | 'sign'
  | 'edit-text'
  | 'redact'
  | 'compress'
  | 'crop'
  | 'unlock'
  | 'watermark'
  | 'image-to-pdf'
  | 'page-numbers'
  | 'offline';

export type MascotEffect = 'none' | 'zzz' | 'sparkle' | 'sweat' | 'motion';

let clipMenuSuppressClickUntil = 0;
export function getClipMenuSuppressClickUntil(): number {
  return clipMenuSuppressClickUntil;
}
export function clearClipMenuSuppressClick(): void {
  clipMenuSuppressClickUntil = 0;
}

export type MascotEventPriority = 'ambient' | 'hint' | 'success' | 'processing' | 'drag-over' | 'error';

type MascotBusListener = (
  event: string,
  payload?: {
    expression?: MascotExpression;
    prop?: MascotProp;
    effect?: MascotEffect;
    speech?: string;
    priority?: MascotEventPriority;
    duration?: number;
  }
) => void;

class MascotEventBus {
  private listeners: MascotBusListener[] = [];
  subscribe(fn: MascotBusListener) {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== fn);
    };
  }
  emit(
    event: string,
    payload?: {
      expression?: MascotExpression;
      prop?: MascotProp;
      effect?: MascotEffect;
      speech?: string;
      priority?: MascotEventPriority;
      duration?: number;
    }
  ) {
    for (const fn of this.listeners) {
      try {
        fn(event, payload);
      } catch (e) {
        console.error(e);
      }
    }
  }
}

export const mascotEventBus = new MascotEventBus();

const PRIORITY_LEVELS: Record<MascotEventPriority, number> = {
  ambient: 1,
  hint: 2,
  success: 3,
  processing: 4,
  'drag-over': 5,
  error: 6,
};

export interface ClipAnchorRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface MascotContextType {
  expression: MascotExpression;
  prop: MascotProp;
  effect: MascotEffect;
  speech: string | null;
  pupilOffset: { x: number; y: number };
  hushClip: boolean;
  setHushClip: (hush: boolean) => void;
  toggleHushClip: () => void;
  emit: (
    event: string,
    payload?: {
      expression?: MascotExpression;
      prop?: MascotProp;
      effect?: MascotEffect;
      speech?: string;
      priority?: MascotEventPriority;
      duration?: number;
    }
  ) => void;
  triggerPoke: () => void;
  isPoked: boolean;
  pokeReaction: string | null;

  // Clip Menu
  isClipMenuOpen: boolean;
  clipMenuAnchorRect: ClipAnchorRect | null;
  openClipMenu: (
    anchorEl?: HTMLElement | ClipAnchorRect | null,
    opts?: { fromLongPress?: boolean }
  ) => void;
  closeClipMenu: () => void;
  toggleClipMenu: () => void;

  isContextBubbleOpen: boolean;
  contextBubbleAnchorRect: ClipAnchorRect | null;
  openContextBubble: (anchorEl?: HTMLElement | ClipAnchorRect | null) => void;
  closeContextBubble: () => void;
  toggleContextBubble: (anchorEl?: HTMLElement | ClipAnchorRect | null) => void;

  moveClipDirection: (dir: 'up' | 'down' | 'left' | 'right' | 'reset') => void;

  // Quick Actions Command Palette
  isQuickActionsOpen: boolean;
  openQuickActions: () => void;
  closeQuickActions: () => void;
  toggleQuickActions: () => void;

  // Explain Mode
  isExplainMode: boolean;
  toggleExplainMode: () => void;
  setExplainMode: (val: boolean) => void;

  // Show Me Pointer
  showMeTarget: string | null;
  triggerShowMe: (targetId: string) => void;
  clearShowMe: () => void;

  // Pick up & Drop (landing/tool pages)
  isClipPickedUp: boolean;
  setIsClipPickedUp: (val: boolean) => void;
  clipOffset: { x: number; y: number };
  setClipOffset: (pos: { x: number; y: number }) => void;
  resetClipPosition: () => void;
  isClipMoved: boolean;
  setIsClipMoved: (val: boolean) => void;

  // Tour
  tourSeen: boolean;
  setTourSeen: (seen: boolean) => void;
  replayTour: () => void;
  isTourActive: boolean;
  setIsTourActive: (active: boolean) => void;

  // Paper Plane
  isPaperPlaneFlying: boolean;
  triggerPaperPlane: () => void;

  // Phone Shell Settings (Requirement A1, A3, A4)
  clipSide: 'left' | 'right';
  setClipSide: (side: 'left' | 'right') => void;
  toggleClipSide: () => void;
  hapticsEnabled: boolean;
  setHapticsEnabled: (enabled: boolean) => void;
  toggleHaptics: () => void;
  triggerHaptic: (ms?: number) => void;
  eventHistory: { timestamp: number; event: string; expression: MascotExpression }[];
}

const MascotContext = createContext<MascotContextType | null>(null);

const DRY_AMBIENT_QUIPS = [
  'Still keeping your files private.',
  'I folded this corner myself.',
  'Zero bytes sent to any server. Ever.',
  'Your documents never leave your browser.',
  'Watching your cursor. It is fascinating.',
  '100% in your browser. Not even Google sees this.',
  'No accounts, no trackers, no email spam.',
  'Pull your Wi-Fi cable. Everything still works.',
];

export const MascotProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [expression, setExpression] = useState<MascotExpression>('idle');
  const [prop, setProp] = useState<MascotProp>('none');
  const [effect, setEffect] = useState<MascotEffect>('none');
  const [speech, setSpeech] = useState<string | null>(null);
  const [pupilOffset, setPupilOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPoked, setIsPoked] = useState(false);
  const [pokeReaction, setPokeReaction] = useState<string | null>(null);

  // Overlay States
  const [isClipMenuOpen, setIsClipMenuOpen] = useState(false);
  const [clipMenuAnchorRect, setClipMenuAnchorRect] = useState<ClipAnchorRect | null>(null);
  const [isContextBubbleOpen, setIsContextBubbleOpen] = useState(false);
  const [contextBubbleAnchorRect, setContextBubbleAnchorRect] = useState<ClipAnchorRect | null>(null);
  const [isQuickActionsOpen, setIsQuickActionsOpen] = useState(false);
  const [isExplainMode, setIsExplainMode] = useState(false);
  const [showMeTarget, setShowMeTarget] = useState<string | null>(null);
  const [isPaperPlaneFlying, setIsPaperPlaneFlying] = useState(false);

  // Pick up & Drop state (landing/tool pages)
  const [isClipPickedUp, setIsClipPickedUp] = useState(false);
  const [clipOffset, setClipOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isClipMoved, setIsClipMoved] = useState(false);

  // Tour state (deterministic SSR default; synced from localStorage after mount)
  const [tourSeen, setTourSeenState] = useState<boolean>(false);

  const [isTourActive, setIsTourActive] = useState(false);

  const setTourSeen = (seen: boolean) => {
    setTourSeenState(seen);
    try {
      localStorage.setItem('paperwork_tour_seen', String(seen));
    } catch {
      // ignore
    }
  };

  const replayTour = () => {
    setIsTourActive(true);
  };

  // Hush Clip preference (deterministic SSR default; synced after mount)
  const [hushClip, setHushClipState] = useState<boolean>(false);

  const setHushClip = (val: boolean) => {
    setHushClipState(val);
    sounds.setMuted(val);
    try {
      localStorage.setItem('paperwork_hush_clip', String(val));
    } catch {
      // ignore
    }
  };

  const toggleHushClip = () => setHushClip(!hushClip);

  // Phone Shell Settings (A1, A3, A4; deterministic SSR default, synced after mount)
  const [clipSide, setClipSideState] = useState<'left' | 'right'>('right');

  const setClipSide = (side: 'left' | 'right') => {
    setClipSideState(side);
    try {
      localStorage.setItem('paperwork_clip_side', side);
    } catch {}
  };

  const toggleClipSide = () => setClipSide(clipSide === 'right' ? 'left' : 'right');

  const [hapticsEnabled, setHapticsEnabledState] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (localStorage.getItem('paperwork_tour_seen') === 'true') {
        setTourSeenState(true);
      }
      const savedHush = localStorage.getItem('paperwork_hush_clip');
      if (savedHush !== null) {
        const val = savedHush === 'true';
        setHushClipState(val);
        sounds.setMuted(val);
      } else if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        setHushClipState(true);
        sounds.setMuted(true);
      }
      const savedSide = localStorage.getItem('paperwork_clip_side');
      if (savedSide === 'left' || savedSide === 'right') {
        setClipSideState(savedSide);
      }
      if (localStorage.getItem('paperwork_clip_haptics') === 'true') {
        setHapticsEnabledState(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setHapticsEnabled = (enabled: boolean) => {
    setHapticsEnabledState(enabled);
    try {
      localStorage.setItem('paperwork_clip_haptics', String(enabled));
    } catch {}
  };

  const toggleHaptics = () => setHapticsEnabled(!hapticsEnabled);

  const triggerHaptic = useCallback(
    (ms = 10) => {
      if (hushClip || !hapticsEnabled) return;
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
          navigator.vibrate(ms);
        } catch {}
      }
    },
    [hushClip, hapticsEnabled]
  );

  // Event history tracking for diagnostics / A9 Clip Lab
  const [eventHistory, setEventHistory] = useState<{ timestamp: number; event: string; expression: MascotExpression }[]>([]);

  // Active priority and timeout
  const currentPriorityRef = useRef<number>(0);
  const stateTimerRef = useRef<number | null>(null);
  const speechTimerRef = useRef<number | null>(null);
  const lastActiveTimeRef = useRef<number>(Date.now());
  const fastClickCountRef = useRef<number>(0);
  const fastClickTimerRef = useRef<number | null>(null);

  // Event emitter with priority control and A4 event bus mappings
  const emit = useCallback(
    (
      event: string,
      payload?: {
        expression?: MascotExpression;
        prop?: MascotProp;
        effect?: MascotEffect;
        speech?: string;
        priority?: MascotEventPriority;
        duration?: number;
      }
    ) => {
      // Default event bus mapping from A4
      let targetExpr = payload?.expression;
      let targetProp = payload?.prop;
      let targetEffect = payload?.effect;
      let targetDuration = payload?.duration;

      if (!targetExpr) {
        switch (event) {
          case 'tool-switch':
            targetExpr = 'idle';
            targetDuration = 1200;
            break;
          case 'file-opened':
            targetExpr = 'wave';
            targetDuration = 2500;
            break;
          case 'page-change':
            targetExpr = 'glance';
            targetDuration = 1000;
            break;
          case 'object-placed':
          case 'signature-placed':
            targetExpr = 'happy';
            targetDuration = 1500;
            break;
          case 'text-edit-applied':
            targetExpr = 'happy';
            targetDuration = 1500;
            break;
          case 'redaction-added':
            targetExpr = 'serious';
            targetDuration = 1800;
            break;
          case 'delete':
            targetExpr = 'wince';
            targetDuration = 1500;
            break;
          case 'undo':
            targetExpr = 'glance';
            targetDuration = 1200;
            break;
          case 'error':
            targetExpr = 'confused';
            targetDuration = 2500;
            targetEffect = 'motion';
            break;
          case 'export-start':
            targetExpr = 'working';
            targetDuration = 2500;
            break;
          case 'export-progress':
            targetExpr = 'thinking';
            targetDuration = 2500;
            break;
          case 'export-done':
            targetExpr = 'delighted';
            targetDuration = 3000;
            break;
          case 'offline':
            targetExpr = 'curious';
            targetProp = 'offline';
            targetDuration = 3000;
            break;
          case 'online':
            targetExpr = 'happy';
            targetDuration = 2000;
            break;
          case 'new-version':
            targetExpr = 'wave';
            targetDuration = 3000;
            break;
          case 'ask_clip_start':
            targetExpr = 'thinking';
            targetDuration = 3000;
            break;
          case 'ask_clip_done':
            targetExpr = 'happy';
            targetDuration = 2000;
            break;
          default:
            targetExpr = 'idle';
        }
      }

      // Record event history for diagnostics / A9 Clip lab
      setEventHistory((prev) => [
        { timestamp: Date.now(), event, expression: targetExpr || 'idle' },
        ...prev,
      ].slice(0, 20));

      const priority = payload?.priority || 'hint';
      const priorityVal = PRIORITY_LEVELS[priority];

      if (priorityVal < currentPriorityRef.current) {
        return;
      }

      currentPriorityRef.current = priorityVal;
      if (stateTimerRef.current) clearTimeout(stateTimerRef.current);
      if (speechTimerRef.current) clearTimeout(speechTimerRef.current);

      if (targetExpr) setExpression(targetExpr);
      if (targetProp !== undefined) setProp(targetProp);
      if (targetEffect !== undefined) setEffect(targetEffect);

      // Trigger subtle haptic on notable moments
      if (['object-placed', 'signature-placed', 'export-done', 'delete'].includes(event)) {
        triggerHaptic(10);
      }

      // Handle speech (enforce max 12 words, 4-6s)
      if (payload?.speech && !hushClip) {
        const words = payload.speech.split(/\s+/).slice(0, 12).join(' ');
        setSpeech(words);

        const speechDuration = payload.duration || 4500;
        speechTimerRef.current = window.setTimeout(() => {
          setSpeech(null);
        }, speechDuration);
      } else if (payload?.speech === null) {
        setSpeech(null);
      }

      // Reset to idle after duration
      const duration = Math.max(1000, targetDuration || payload?.duration || 2500);
      stateTimerRef.current = window.setTimeout(() => {
        setExpression('idle');
        setEffect('none');
        currentPriorityRef.current = 0;
      }, duration);
    },
    [hushClip, triggerHaptic]
  );

  // Connect external mascotEventBus to context emitter
  useEffect(() => {
    return mascotEventBus.subscribe((event, payload) => {
      emit(event, payload);
    });
  }, [emit]);

  // Pupil cursor & focus tracking via CSS Custom Properties (Item 12: zero React re-renders)
  useEffect(() => {
    if (hushClip || typeof window === 'undefined') {
      document.documentElement.style.setProperty('--clip-pupil-x', '0px');
      document.documentElement.style.setProperty('--clip-pupil-y', '0px');
      return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let rAFId: number;
    let targetX = 0;
    let targetY = 0;

    const updatePupilsToward = (clientX: number, clientY: number) => {
      const normX = (clientX / window.innerWidth) * 2 - 1;
      const normY = (clientY / window.innerHeight) * 2 - 1;

      targetX = Math.max(-2.5, Math.min(2.5, normX * 2.5));
      targetY = Math.max(-2.5, Math.min(2.5, normY * 2.5));

      cancelAnimationFrame(rAFId);
      rAFId = requestAnimationFrame(() => {
        document.documentElement.style.setProperty('--clip-pupil-x', `${targetX}px`);
        document.documentElement.style.setProperty('--clip-pupil-y', `${targetY}px`);
      });
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (document.hidden || e.pointerType === 'touch') return;
      lastActiveTimeRef.current = Date.now();
      updatePupilsToward(e.clientX, e.clientY);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (document.hidden) return;
      lastActiveTimeRef.current = Date.now();
      if (e.pointerType === 'touch') {
        updatePupilsToward(e.clientX, e.clientY);
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (document.hidden) return;
      lastActiveTimeRef.current = Date.now();
      const target = e.target as HTMLElement;
      if (target && target.getBoundingClientRect) {
        const rect = target.getBoundingClientRect();
        updatePupilsToward(rect.left + rect.width / 2, rect.top + rect.height / 2);
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('focusin', handleFocusIn, { passive: true });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('focusin', handleFocusIn);
      cancelAnimationFrame(rAFId);
    };
  }, [hushClip]);

  // Idle ladder: 20s yawn, 45s sleep (zzz) & gentle tab-return wave - Pauses when tab is hidden or hushClip (P4.4)
  useEffect(() => {
    if (hushClip || typeof window === 'undefined') return;

    let timer: number;
    let waveTimer: number | null = null;
    let hiddenAt = 0;

    const checkIdle = () => {
      if (document.hidden || hushClip) return;
      const elapsed = Date.now() - lastActiveTimeRef.current;
      if (currentPriorityRef.current === 0) {
        if (elapsed > 45000 && expression !== 'sleepy') {
          setExpression('sleepy');
          setEffect('zzz');
        } else if (elapsed > 20000 && elapsed <= 25000 && expression === 'idle') {
          setExpression('sleepy');
          setTimeout(() => {
            if (Date.now() - lastActiveTimeRef.current < 45000) {
              setExpression('idle');
            }
          }, 2000);
        }
      }
      timer = window.setTimeout(checkIdle, 5000);
    };

    timer = window.setTimeout(checkIdle, 5000);

    const handleVisibility = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        clearTimeout(timer);
        if (waveTimer) {
          clearTimeout(waveTimer);
          waveTimer = null;
        }
      } else {
        const awayMs = hiddenAt ? Date.now() - hiddenAt : 0;
        hiddenAt = 0;
        lastActiveTimeRef.current = Date.now();
        clearTimeout(timer);
        timer = window.setTimeout(checkIdle, 5000);

        const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const currentDecision = evaluateClipSituation(getClipSituationSnapshot());
        if (
          awayMs >= 2000 &&
          !isReduced &&
          !hushClip &&
          !currentDecision.serious &&
          currentPriorityRef.current === 0
        ) {
          setExpression('wave');
          setEffect('none');
          waveTimer = window.setTimeout(() => {
            setExpression((prev) => (prev === 'wave' ? 'idle' : prev));
          }, 1600);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearTimeout(timer);
      if (waveTimer) clearTimeout(waveTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [hushClip, expression]);

  // Wake up on any user interaction
  useEffect(() => {
    const handleActivity = () => {
      lastActiveTimeRef.current = Date.now();
      if (expression === 'sleepy' || effect === 'zzz') {
        setExpression('surprised');
        setEffect('none');
        setTimeout(() => setExpression('idle'), 1200);
      }
    };

    window.addEventListener('keydown', handleActivity, { passive: true });
    window.addEventListener('click', handleActivity, { passive: true });

    return () => {
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('click', handleActivity);
    };
  }, [expression, effect]);

  // Network offline and online listeners
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOffline = () => {
      emit('offline', {
        expression: 'curious',
        prop: 'offline',
        speech: 'Offline. Every tool still works.',
        priority: 'hint',
        duration: 5000,
      });
    };

    const handleOnline = () => {
      emit('online', {
        expression: 'happy',
        prop: 'none',
        speech: 'Back online. Ready to work.',
        priority: 'hint',
        duration: 4000,
      });
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [emit]);

  // Global Keyboard Shortcuts (Ctrl+K, '/', '?', Escape)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // 1. Ctrl+K or Cmd+K: Quick Actions
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsQuickActionsOpen((prev) => !prev);
        return;
      }

      // Ignore single character shortcuts if typing in an editable field
      const active = document.activeElement;
      const isEditing =
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          (active as HTMLElement).isContentEditable);

      if (isEditing) return;

      // 2. '/' opens Quick Actions
      if (e.key === '/') {
        e.preventDefault();
        setIsQuickActionsOpen(true);
        return;
      }

      // 3. '.' or '?' opens Clip Menu
      if (e.key === '.' || e.key === '?') {
        e.preventDefault();
        setIsContextBubbleOpen(false);
        setIsClipMenuOpen((prev) => !prev);
        return;
      }

      // 4. Escape closes any open mascot overlays
      if (e.key === 'Escape') {
        if (isContextBubbleOpen) {
          setIsContextBubbleOpen(false);
        } else if (isQuickActionsOpen) {
          setIsQuickActionsOpen(false);
        } else if (isClipMenuOpen) {
          setIsClipMenuOpen(false);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isQuickActionsOpen, isClipMenuOpen, isContextBubbleOpen]);

  // Click on Clip poke handler & Paper Plane Easter Egg
  const triggerPoke = useCallback(() => {
    lastActiveTimeRef.current = Date.now();
    setIsPoked(true);
    setTimeout(() => setIsPoked(false), 500);

    sounds.playPop();

    fastClickCountRef.current += 1;
    if (fastClickTimerRef.current) clearTimeout(fastClickTimerRef.current);

    fastClickTimerRef.current = window.setTimeout(() => {
      fastClickCountRef.current = 0;
    }, 1500);

    // Easter egg: 5 rapid taps -> "Okay, I'm awake."
    if (fastClickCountRef.current === 5) {
      emit('five_taps', {
        expression: 'surprised',
        speech: "Okay, I'm awake.",
        priority: 'hint',
        duration: 2800,
      });
      return;
    }

    // Easter egg: 10 fast clicks folds into a paper plane!
    if (fastClickCountRef.current >= 10) {
      fastClickCountRef.current = 0;
      if (isClipMenuOpen || isQuickActionsOpen) return;

      const isReduced =
        hushClip ||
        (typeof window !== 'undefined' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches);

      if (isReduced) {
        emit('plane_reduced', {
          expression: 'serious',
          speech: 'Okay, okay.',
          priority: 'hint',
          duration: 3000,
        });
      } else {
        setIsPaperPlaneFlying(true);
        sounds.playPop();
        emit('plane_fly', {
          expression: 'surprised',
          speech: 'Folded into flight mode!',
          priority: 'success',
          duration: 2500,
        });
        setTimeout(() => {
          setIsPaperPlaneFlying(false);
          emit('plane_land', {
            expression: 'proud',
            speech: 'Safe landing.',
            priority: 'ambient',
            duration: 2000,
          });
        }, 2200);
      }
      return;
    }

    const reactions: { exp: MascotExpression; prop?: MascotProp; effect?: MascotEffect; speech: string }[] = [
      { exp: 'happy', speech: 'Still 100% on your device.' },
      { exp: 'proud', speech: 'I folded this corner myself.' },
      { exp: 'wave', speech: 'Hi there! Need document help?' },
      { exp: 'delighted', effect: 'sparkle', speech: 'Zero servers. That is our promise.' },
      { exp: 'curious', speech: 'Watching your cursor. Fascinating.' },
      { exp: 'serious', speech: 'Your documents never leave your browser.' },
    ];

    const pick = reactions[Math.floor(Math.random() * reactions.length)];
    emit('poke', {
      expression: pick.exp,
      prop: pick.prop,
      effect: pick.effect,
      speech: pick.speech,
      priority: 'hint',
      duration: 3500,
    });
  }, [emit, hushClip, isClipMenuOpen, isQuickActionsOpen]);

  const triggerPaperPlane = () => {
    setIsPaperPlaneFlying(true);
    setTimeout(() => setIsPaperPlaneFlying(false), 2200);
  };

  const resetClipPosition = useCallback(() => {
    setClipOffset({ x: 0, y: 0 });
    setIsClipMoved(false);
    sounds.playPop();
  }, []);

  const triggerShowMe = useCallback((targetId: string) => {
    setShowMeTarget(targetId);
  }, []);

  const clearShowMe = useCallback(() => {
    setShowMeTarget(null);
  }, []);

  const resolveAnchorRect = useCallback(
    (anchorEl?: HTMLElement | ClipAnchorRect | null): ClipAnchorRect | null => {
      if (!anchorEl) return null;
      if (typeof (anchorEl as HTMLElement).getBoundingClientRect === 'function') {
        const r = (anchorEl as HTMLElement).getBoundingClientRect();
        return { left: r.left, top: r.top, width: r.width, height: r.height };
      }
      const box = anchorEl as ClipAnchorRect;
      if (typeof box.left === 'number' && typeof box.top === 'number') {
        return box;
      }
      return null;
    },
    []
  );

  const openClipMenu = useCallback(
    (
      anchorEl?: HTMLElement | ClipAnchorRect | null,
      opts?: { fromLongPress?: boolean }
    ) => {
      clipMenuSuppressClickUntil = opts?.fromLongPress ? Date.now() + 300 : 0;
      setIsContextBubbleOpen(false);
      setClipMenuAnchorRect(resolveAnchorRect(anchorEl));
      setIsClipMenuOpen(true);
    },
    [resolveAnchorRect]
  );

  const openContextBubble = useCallback(
    (anchorEl?: HTMLElement | ClipAnchorRect | null) => {
      if (isTourActive) return;
      setIsClipMenuOpen(false);
      setContextBubbleAnchorRect(resolveAnchorRect(anchorEl));
      setIsContextBubbleOpen(true);
    },
    [isTourActive, resolveAnchorRect]
  );

  const toggleContextBubble = useCallback(
    (anchorEl?: HTMLElement | ClipAnchorRect | null) => {
      if (isTourActive) return;
      setIsClipMenuOpen(false);
      if (anchorEl) {
        setContextBubbleAnchorRect(resolveAnchorRect(anchorEl));
      }
      setIsContextBubbleOpen((prev) => !prev);
    },
    [isTourActive, resolveAnchorRect]
  );

  const moveClipDirection = useCallback(
    (dir: 'up' | 'down' | 'left' | 'right' | 'reset') => {
      if (dir === 'left') setClipSide('left');
      if (dir === 'right') setClipSide('right');
      if (dir === 'reset') {
        resetClipPosition();
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('clip-move-direction', { detail: { dir } }));
      }
    },
    [resetClipPosition, setClipSide]
  );

  return (
    <MascotContext.Provider
      value={{
        expression,
        prop,
        effect,
        speech,
        pupilOffset,
        hushClip,
        setHushClip,
        toggleHushClip,
        emit,
        triggerPoke,
        isPoked,
        pokeReaction,

        isClipMenuOpen,
        clipMenuAnchorRect,
        openClipMenu,
        closeClipMenu: () => setIsClipMenuOpen(false),
        toggleClipMenu: () => setIsClipMenuOpen((p) => !p),

        isContextBubbleOpen,
        contextBubbleAnchorRect,
        openContextBubble,
        closeContextBubble: () => setIsContextBubbleOpen(false),
        toggleContextBubble,

        moveClipDirection,

        isQuickActionsOpen,
        openQuickActions: () => setIsQuickActionsOpen(true),
        closeQuickActions: () => setIsQuickActionsOpen(false),
        toggleQuickActions: () => setIsQuickActionsOpen((p) => !p),

        isExplainMode,
        toggleExplainMode: () => setIsExplainMode((p) => !p),
        setExplainMode: setIsExplainMode,

        showMeTarget,
        triggerShowMe,
        clearShowMe,

        isClipPickedUp,
        setIsClipPickedUp,
        clipOffset,
        setClipOffset,
        resetClipPosition,
        isClipMoved,
        setIsClipMoved,

        tourSeen,
        setTourSeen,
        replayTour,
        isTourActive,
        setIsTourActive,

        isPaperPlaneFlying,
        triggerPaperPlane,

        // Phone Shell Settings (A1, A3, A4, A9)
        clipSide,
        setClipSide,
        toggleClipSide,
        hapticsEnabled,
        setHapticsEnabled,
        toggleHaptics,
        triggerHaptic,
        eventHistory,
      }}
    >
      {children}
    </MascotContext.Provider>
  );
};

const noop = () => {};

export const DEFAULT_MASCOT_CONTEXT: MascotContextType = {
  expression: 'idle',
  prop: 'none',
  effect: 'none',
  speech: null,
  pupilOffset: { x: 0, y: 0 },
  hushClip: false,
  setHushClip: noop,
  toggleHushClip: noop,
  emit: noop,
  triggerPoke: noop,
  isPoked: false,
  pokeReaction: null,
  isClipMenuOpen: false,
  clipMenuAnchorRect: null,
  openClipMenu: noop,
  closeClipMenu: noop,
  toggleClipMenu: noop,
  isContextBubbleOpen: false,
  contextBubbleAnchorRect: null,
  openContextBubble: noop,
  closeContextBubble: noop,
  toggleContextBubble: noop,
  moveClipDirection: noop,
  isQuickActionsOpen: false,
  openQuickActions: noop,
  closeQuickActions: noop,
  toggleQuickActions: noop,
  isExplainMode: false,
  toggleExplainMode: noop,
  setExplainMode: noop,
  showMeTarget: null,
  triggerShowMe: noop,
  clearShowMe: noop,
  isClipPickedUp: false,
  setIsClipPickedUp: noop,
  clipOffset: { x: 0, y: 0 },
  setClipOffset: noop,
  resetClipPosition: noop,
  isClipMoved: false,
  setIsClipMoved: noop,
  tourSeen: false,
  setTourSeen: noop,
  replayTour: noop,
  isTourActive: false,
  setIsTourActive: noop,
  isPaperPlaneFlying: false,
  triggerPaperPlane: noop,
  clipSide: 'right',
  setClipSide: noop,
  toggleClipSide: noop,
  hapticsEnabled: false,
  setHapticsEnabled: noop,
  toggleHaptics: noop,
  triggerHaptic: noop,
  eventHistory: [],
};

export const useMascot = (): MascotContextType => {
  const ctx = useContext(MascotContext);
  return ctx ?? DEFAULT_MASCOT_CONTEXT;
};
