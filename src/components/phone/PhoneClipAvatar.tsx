import React, { useState, useEffect, useRef } from 'react';
import { useEditorStore, EditorTool } from '../../store/editorStore';
import { useMascot, MascotProp, MascotExpression } from '../../context/MascotContext';
import { Mascot } from '../brand/Mascot';
import { clipToolTips } from '../../copy';
import { X, Lightbulb } from 'lucide-react';
import { updateClipSituation, useClipSituation } from '../../clip/situationStore';

interface PhoneClipAvatarProps {
  onOpenHelp?: () => void;
  onOpenSettings?: () => void;
  onReplayTour?: () => void;
  className?: string;
}

export const PhoneClipAvatar: React.FC<PhoneClipAvatarProps> = ({
  className = '',
}) => {
  const { activeTool, isGestureActive } = useEditorStore();
  const {
    hushClip,
    isTourActive,
    openContextBubble,
    openClipMenu,
    closeClipMenu,
    isContextBubbleOpen,
    isClipMenuOpen,
    clipSide,
    triggerHaptic,
  } = useMascot();
  const clipSituation = useClipSituation();

  const [isPressed, setIsPressed] = useState(false);
  const [isHopping, setIsHopping] = useState(false);
  const [tipBubbleOpen, setTipBubbleOpen] = useState(false);
  const [currentTipText, setCurrentTipText] = useState('');
  const [currentTipAction, setCurrentTipAction] = useState<string | null>(null);

  const [customPos, setCustomPos] = useState<{ x: number; y: number } | null>(() => {
    if (typeof localStorage === 'undefined') return null;
    try {
      const saved = localStorage.getItem('paperwork_phone_clip_pos');
      if (saved) return JSON.parse(saved);
    } catch {}
    return null;
  });
  const [isDragging, setIsDragging] = useState(false);
  const avatarBtnRef = useRef<HTMLButtonElement>(null);
  const asideRef = useRef<HTMLElement>(null);
  const dragRafRef = useRef<number | null>(null);
  const pendingDragRef = useRef<{ dx: number; dy: number } | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    initialX: number;
    initialY: number;
    hasMoved: boolean;
  }>({ startX: 0, startY: 0, initialX: 0, initialY: 0, hasMoved: false });

  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLongPressRef = useRef(false);
  const tipDismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastToolRef = useRef<EditorTool>(activeTool);
  const lastQuipTimeRef = useRef<number>(Date.now());
  const isPointerActiveRef = useRef<boolean>(false);
  const justDraggedUntilRef = useRef<number>(0);
  const rapidTapCountRef = useRef<number>(0);
  const lastRapidTapAtRef = useRef<number>(0);
  const { emit } = useMascot();

  // Reset rapid-tap streak if the context bubble was externally closed (e.g. Escape)
  useEffect(() => {
    if (!isContextBubbleOpen) {
      rapidTapCountRef.current = 0;
    }
  }, [isContextBubbleOpen]);

  // Move Clip via ClipMenu directional controls
  useEffect(() => {
    const onMoveDir = (e: Event) => {
      const dir = (e as CustomEvent<{ dir?: string }>).detail?.dir;
      if (!dir) return;
      if (dir === 'reset') {
        try {
          localStorage.removeItem('paperwork_phone_clip_pos');
        } catch {}
        setCustomPos(null);
        return;
      }
      const winW = typeof window !== 'undefined' ? window.innerWidth : 360;
      const winH = typeof window !== 'undefined' ? window.innerHeight : 640;
      const step = 40;
      setCustomPos((prev) => {
        const base =
          prev || {
            x: clipSide === 'left' ? 12 : Math.max(12, winW - 68),
            y: Math.max(56, winH - 120),
          };
        let nextX = base.x;
        let nextY = base.y;
        if (dir === 'left') nextX = 12;
        if (dir === 'right') nextX = Math.max(12, winW - 68);
        if (dir === 'up') nextY = Math.max(56, base.y - step);
        if (dir === 'down') nextY = Math.min(winH - 120, base.y + step);
        const nextPos = { x: nextX, y: nextY };
        try {
          localStorage.setItem('paperwork_phone_clip_pos', JSON.stringify(nextPos));
        } catch {}
        return nextPos;
      });
    };
    window.addEventListener('clip-move-direction', onMoveDir);
    return () => window.removeEventListener('clip-move-direction', onMoveDir);
  }, [clipSide]);

  // Review hook listener (VITE_REVIEW / dev review only)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleClipReview = (e: CustomEvent<{ pos?: { x: number; y: number }; openMenu?: boolean }>) => {
      if (e.detail?.pos) {
        setCustomPos(e.detail.pos);
      }
      if (e.detail?.openMenu === true) {
        openClipMenu(avatarBtnRef.current);
      } else if (e.detail?.openMenu === false) {
        closeClipMenu();
      }
    };
    window.addEventListener('review-clip-avatar', handleClipReview as EventListener);
    return () => window.removeEventListener('review-clip-avatar', handleClipReview as EventListener);
  }, [closeClipMenu, openClipMenu]);

  // Sync corner edge state into situation
  useEffect(() => {
    const winW = typeof window !== 'undefined' ? window.innerWidth : 360;
    const winH = typeof window !== 'undefined' ? window.innerHeight : 640;
    if (customPos) {
      const horiz = customPos.x < winW / 2 ? 'left' : 'right';
      const vert = customPos.y < winH / 2 ? 'top' : 'bottom';
      updateClipSituation({ screenPosition: `${vert}-${horiz}` as 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' });
    } else {
      updateClipSituation({ screenPosition: clipSide });
    }
  }, [clipSide, customPos]);

  const getToolProp = (tool: EditorTool): MascotProp => {
    switch (tool) {
      case 'organize': return 'merge';
      case 'annotate': return 'sign';
      case 'sign': return 'sign';
      case 'edit-text': return 'edit-text';
      case 'crop': return 'crop';
      case 'watermark': return 'watermark';
      case 'page-numbers': return 'page-numbers';
      case 'redact': return 'redact';
      case 'compress': return 'compress';
      case 'convert': return 'image-to-pdf';
      default: return 'none';
    }
  };

  const getToolExpression = (tool: EditorTool): MascotExpression => {
    if (tool === 'redact') return 'serious';
    if (tool === 'sign') return 'working';
    if (tool === 'organize') return 'happy';
    return 'idle';
  };

  useEffect(() => {
    if (hushClip) {
      setTipBubbleOpen(false);
      return;
    }

    if (lastToolRef.current !== activeTool) {
      lastToolRef.current = activeTool;
      setIsHopping(true);
      const hopTimer = setTimeout(() => setIsHopping(false), 400);

      const now = Date.now();
      const tipObj = clipToolTips[activeTool];
      const msg = tipObj?.tip || `Ready with ${activeTool.replace('-', ' ')} tools.`;

      if (now - lastQuipTimeRef.current >= 4000) {
        lastQuipTimeRef.current = now;
        setCurrentTipText(msg);
        setCurrentTipAction(null);
        setTipBubbleOpen(true);

        if (tipDismissTimerRef.current) clearTimeout(tipDismissTimerRef.current);
        tipDismissTimerRef.current = setTimeout(() => {
          setTipBubbleOpen(false);
        }, 4000);
      }

      return () => clearTimeout(hopTimer);
    }
  }, [activeTool, hushClip]);

  useEffect(() => {
    const onShowTip = (e: Event) => {
      if (hushClip) return;
      const customEvent = e as CustomEvent<{ text: string; actionLabel?: string }>;
      if (customEvent.detail?.text) {
        setCurrentTipText(customEvent.detail.text);
        setCurrentTipAction(customEvent.detail.actionLabel || null);
        setTipBubbleOpen(true);
        if (tipDismissTimerRef.current) clearTimeout(tipDismissTimerRef.current);
        tipDismissTimerRef.current = setTimeout(() => {
          setTipBubbleOpen(false);
        }, 4000);
      }
    };
    window.addEventListener('clip-phone-tip', onShowTip);
    return () => window.removeEventListener('clip-phone-tip', onShowTip);
  }, [hushClip]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (e.button === 2) return;
    setIsPressed(true);
    isLongPressRef.current = false;
    isPointerActiveRef.current = true;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}

    const rect = e.currentTarget.getBoundingClientRect();
    const curX = customPos ? customPos.x : rect.left;
    const curY = customPos ? customPos.y : rect.top;

    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialX: curX,
      initialY: curY,
      hasMoved: false,
    };

    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      if (isPointerActiveRef.current && !dragRef.current.hasMoved) {
        isLongPressRef.current = true;
        setIsPressed(false);
        triggerHaptic(15);
        setTipBubbleOpen(false);
        if (!isTourActive) {
          openClipMenu(avatarBtnRef.current, { fromLongPress: true });
        }
      }
    }, 450);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isPointerActiveRef.current) return;
    const rawDx = e.clientX - dragRef.current.startX;
    const rawDy = e.clientY - dragRef.current.startY;
    const dist = Math.hypot(rawDx, rawDy);

    if (dist > 6 || dragRef.current.hasMoved) {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      if (!dragRef.current.hasMoved) {
        dragRef.current.hasMoved = true;
        setIsDragging(true);
      }

      const winW = typeof window !== 'undefined' ? window.innerWidth : 360;
      const winH = typeof window !== 'undefined' ? window.innerHeight : 640;
      const clampedX = Math.max(8, Math.min(winW - 64, dragRef.current.initialX + rawDx));
      const clampedY = Math.max(56, Math.min(winH - 80, dragRef.current.initialY + rawDy));
      const dx = clampedX - dragRef.current.initialX;
      const dy = clampedY - dragRef.current.initialY;

      // GPU-composited transform only (no React re-render or left/top layout thrash while dragging)
      pendingDragRef.current = { dx, dy };
      if (dragRafRef.current === null) {
        dragRafRef.current = requestAnimationFrame(() => {
          dragRafRef.current = null;
          if (asideRef.current && pendingDragRef.current) {
            const { dx: tx, dy: ty } = pendingDragRef.current;
            asideRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
          }
        });
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isPointerActiveRef.current) return;
    isPointerActiveRef.current = false;

    if (dragRafRef.current !== null) {
      cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    pendingDragRef.current = null;
    if (asideRef.current) {
      asideRef.current.style.transform = '';
    }

    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}

    setIsPressed(false);

    if (dragRef.current.hasMoved) {
      setIsDragging(false);
      justDraggedUntilRef.current = Date.now() + 350;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      const winW = typeof window !== 'undefined' ? window.innerWidth : 360;
      const winH = typeof window !== 'undefined' ? window.innerHeight : 640;
      const curX = Math.max(8, Math.min(winW - 64, dragRef.current.initialX + dx));
      const curY = Math.max(56, Math.min(winH - 80, dragRef.current.initialY + dy));

      const snapToLeft = curX + 28 < winW / 2;
      const snappedX = snapToLeft ? 12 : Math.max(8, winW - 68);
      const snappedY = Math.max(56, Math.min(winH - 120, curY));

      const newPos = { x: snappedX, y: snappedY };
      setCustomPos(newPos);
      try {
        localStorage.setItem('paperwork_phone_clip_pos', JSON.stringify(newPos));
      } catch {}
      triggerHaptic(10);
      return;
    }

    if (!isLongPressRef.current) {
      triggerHaptic(10);
      setIsHopping(true);
      setTimeout(() => setIsHopping(false), 300);
      setTipBubbleOpen(false);
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    isPointerActiveRef.current = false;
    if (dragRafRef.current !== null) {
      cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    pendingDragRef.current = null;
    if (asideRef.current) {
      asideRef.current.style.transform = '';
    }
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    setIsPressed(false);
    setIsDragging(false);
  };

  if (clipSituation.keyboardOpen || clipSituation.modalOrSheetOpen) {
    return null;
  }

  return (
    <aside
      ref={asideRef}
      data-tour="phone-clip-avatar"
      aria-label="Clip companion"
      style={customPos ? {
        position: 'fixed',
        left: `${customPos.x}px`,
        top: `${customPos.y}px`,
        zIndex: 35,
        touchAction: 'none',
        willChange: isDragging ? 'transform' : undefined,
        transition: isDragging ? 'none' : 'left 0.25s cubic-bezier(0.2, 0.8, 0.2, 1), top 0.25s ease-out',
      } : {
        position: 'fixed',
        bottom: 'calc(3.5rem + env(safe-area-inset-bottom, 0px) + 12px)',
        [clipSide]: 'calc(env(safe-area-inset-right, 0px) + 12px)',
        zIndex: 35,
        touchAction: 'none',
        willChange: isDragging ? 'transform' : undefined,
        transition: isDragging ? 'none' : 'transform 0.25s ease-out',
      }}
      className={`select-none transition-opacity duration-200 ${
        isGestureActive ? 'opacity-35 pointer-events-none' : 'opacity-100'
      } ${className}`}
    >
      <div className="relative">
        {tipBubbleOpen && !isClipMenuOpen && !isContextBubbleOpen && !hushClip && (
          <div
            role="status"
            className={`absolute bottom-full mb-2 ${
              clipSide === 'right' ? 'right-0' : 'left-0'
            } w-60 max-w-[calc(100vw-24px)] p-2.5 rounded-xl bg-paper-900 text-white dark:bg-paper-950 dark:text-paper-100 border border-paper-700/80 shadow-2xl z-40 text-xs font-sans animate-float-up`}
          >
            <div className="flex items-start justify-between gap-1 pb-1">
              <div className="flex items-center gap-1 font-sans font-bold text-[10px] uppercase tracking-wider text-paper-300">
                <Lightbulb className="w-3 h-3 text-paper-300 shrink-0" />
                <span>Clip tip</span>
              </div>
              <button
                type="button"
                onClick={() => setTipBubbleOpen(false)}
                className="p-1 -mr-1 -mt-1 text-paper-400 hover:text-white rounded"
                aria-label="Dismiss tip"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <p className="line-clamp-2 text-[11px] leading-snug font-sans text-paper-200 dark:text-paper-300">
              {currentTipText}
            </p>
            {currentTipAction && (
              <span className="mt-1 inline-block text-[10px] font-bold text-paper-300">
                {currentTipAction}
              </span>
            )}
            <div
              className={`absolute top-full ${
                clipSide === 'right' ? 'right-5' : 'left-5'
              } w-0 h-0 border-x-4 border-x-transparent border-t-4 border-t-paper-900 dark:border-t-paper-950`}
            />
          </div>
        )}

        {/* 56px Hit Area with 52px Inner Circular Avatar */}
        <button
          ref={avatarBtnRef}
          type="button"
          data-clip-interactive="true"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!isTourActive) {
              openClipMenu(avatarBtnRef.current);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && e.shiftKey && !isTourActive) {
              e.preventDefault();
              e.stopPropagation();
              openClipMenu(avatarBtnRef.current);
            }
          }}
          onClick={(e) => {
            if (
              isTourActive ||
              dragRef.current.hasMoved ||
              isLongPressRef.current ||
              Date.now() < justDraggedUntilRef.current
            ) {
              e.preventDefault();
              e.stopPropagation();
              return;
            }
            const now = Date.now();
            if (now - lastRapidTapAtRef.current > 400) {
              rapidTapCountRef.current = 1;
            } else {
              rapidTapCountRef.current += 1;
            }
            lastRapidTapAtRef.current = now;
            if (rapidTapCountRef.current === 5) {
              rapidTapCountRef.current = 0;
              emit('five_taps', {
                expression: 'surprised',
                speech: "Okay, I'm awake.",
                priority: 'hint',
                duration: 2800,
              });
              setCurrentTipText("Okay, I'm awake.");
              setCurrentTipAction(null);
              setTipBubbleOpen(true);
              if (tipDismissTimerRef.current) clearTimeout(tipDismissTimerRef.current);
              tipDismissTimerRef.current = setTimeout(() => setTipBubbleOpen(false), 2800);
              return;
            }
            setTipBubbleOpen(false);
            openContextBubble(avatarBtnRef.current);
          }}
          aria-label="Clip companion. Drag to edge, tap for context actions, hold for Clip menu."
          title="Clip companion (Drag anywhere, tap for actions, hold for menu)"
          style={{ touchAction: 'none' }}
          className={`w-14 h-14 min-w-[56px] min-h-[56px] flex items-center justify-center rounded-full p-0.5 focus:outline-none focus:ring-2 focus:ring-accent transition-transform duration-75 active:scale-[0.92] ${
            isPressed ? 'scale-[0.92]' : ''
          } ${isHopping ? '-translate-y-2' : ''}`}
        >
          <div className="w-[52px] h-[52px] rounded-full bg-paper-100 dark:bg-paper-800 border-2 border-paper-900/40 dark:border-paper-100/60 shadow-xl flex items-center justify-center overflow-hidden">
            <Mascot
              size={44}
              state={isPressed ? 'wince' : getToolExpression(activeTool)}
              prop={getToolProp(activeTool)}
              interactive={false}
              showSpeech={false}
            />
          </div>
        </button>
      </div>
    </aside>
  );
};
