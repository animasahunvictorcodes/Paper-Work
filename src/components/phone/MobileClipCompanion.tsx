import React, { useState, useEffect, useRef } from 'react';
import { useEditorStore, EditorTool } from '../../store/editorStore';
import { useMascot, MascotProp, MascotExpression } from '../../context/MascotContext';
import { Mascot } from '../brand/Mascot';
import { clipToolTips } from '../../copy';
import { Sparkles, X, ChevronRight, Search, HelpCircle, VolumeX, Lightbulb, GripVertical } from 'lucide-react';
import { useModalHistory } from '../../services/modalHistory';

interface MobileClipCompanionProps {
  onOpenHelp?: () => void;
  className?: string;
}

export const MobileClipCompanion: React.FC<MobileClipCompanionProps> = ({
  onOpenHelp,
  className = '',
}) => {
  const { activeTool } = useEditorStore();
  const { hushClip, toggleHushClip, openClipMenu, openQuickActions } = useMascot();

  const [cardOpen, setCardOpen] = useState(false);
  const [showBubble, setShowBubble] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dangleAngle, setDangleAngle] = useState(0);
  const [isSnapping, setIsSnapping] = useState(false);
  const bubbleTimerRef = useRef<number | null>(null);
  const prevToolRef = useRef<EditorTool>(activeTool);

  // Moveable drag coordinates state (persists during user session)
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = sessionStorage.getItem('clip_mobile_pos');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
            return parsed;
          }
        }
      } catch {}
      // Default initial position: left-3, 135px above bottom so it never covers bottom nav (56px) or page button
      return {
        x: 12,
        y: Math.max(100, window.innerHeight - 135),
      };
    }
    return { x: 12, y: 550 };
  });

  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ clientX: number; clientY: number; startX: number; startY: number; moved: boolean }>({
    clientX: 0,
    clientY: 0,
    startX: 0,
    startY: 0,
    moved: false,
  });

  // Map active tool to mascot prop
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

  const currentTip = clipToolTips[activeTool]?.tip || 'Tap to edit, sign, annotate, or navigate pages.';

  // Show a contextual tip bubble for 4 seconds when the user changes tools
  useEffect(() => {
    if (hushClip) return;
    if (prevToolRef.current !== activeTool) {
      prevToolRef.current = activeTool;
      setShowBubble(true);
      if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = window.setTimeout(() => {
        setShowBubble(false);
      }, 4000);
    }
    return () => {
      if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
    };
  }, [activeTool, hushClip]);

  // Back gesture dismisses the card popover
  useModalHistory(cardOpen, () => setCardOpen(false), 'clipCompanionCard');

  if (hushClip) {
    return null;
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    isDraggingRef.current = true;
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startX: pos.x,
      startY: pos.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.clientX;
    const dy = e.clientY - dragStartRef.current.clientY;

    if (!dragStartRef.current.moved && Math.hypot(dx, dy) > 5) {
      dragStartRef.current.moved = true;
      setIsDragging(true);
      setShowBubble(false);
    }

    if (dragStartRef.current.moved) {
      const angle = Math.max(-18, Math.min(18, dx * 1.5));
      setDangleAngle(angle);
      const maxX = Math.max(100, window.innerWidth - 72);
      const maxY = Math.max(100, window.innerHeight - 110);
      const newX = Math.min(maxX, Math.max(12, dragStartRef.current.startX + dx));
      const newY = Math.min(maxY, Math.max(56, dragStartRef.current.startY + dy));
      setPos({ x: newX, y: newY });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}

    if (!dragStartRef.current.moved) {
      // Tap without moving -> toggle guide card
      setIsDragging(false);
      setDangleAngle(0);
      setShowBubble(false);
      setCardOpen((prev) => !prev);
    } else {
      setIsDragging(false);
      setDangleAngle(0);
      // Snap to nearest screen edge (left or right) (Requirement 2.4)
      const winW = typeof window !== 'undefined' ? window.innerWidth : 360;
      const leftSnapX = 12;
      const rightSnapX = Math.max(leftSnapX, winW - 68);
      const finalX = pos.x + 28 < winW / 2 ? leftSnapX : rightSnapX;
      setPos((prev) => ({ x: finalX, y: prev.y }));
      setIsSnapping(true);
      setTimeout(() => setIsSnapping(false), 360);
      try {
        sessionStorage.setItem('clip_mobile_pos', JSON.stringify({ x: finalX, y: pos.y }));
      } catch {}
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    isDraggingRef.current = false;
    setIsDragging(false);
    setDangleAngle(0);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
  };

  const isNearTop = pos.y < (typeof window !== 'undefined' ? window.innerHeight / 2 : 300);
  const isNearRight = pos.x > (typeof window !== 'undefined' ? window.innerWidth / 2 : 200);

  return (
    <>
      {/* Floating Dimming Overlay during Clip Drag (Requirement 2.4) */}
      {isDragging && (
        <div
          data-testid="clip-drag-backdrop"
          className="fixed inset-0 bg-black/20 pointer-events-none z-20 backdrop-blur-xs transition-opacity duration-200"
        />
      )}

      <aside
        aria-label="Clip Mascot Assistant"
        style={{
          left: `${pos.x}px`,
          top: `${pos.y}px`,
          transition: isSnapping ? 'all 0.35s cubic-bezier(0.175, 0.885, 0.32, 1.275)' : undefined,
        }}
        className={`fixed z-30 select-none ${className}`}
      >
        {/* Moveable Floating Mascot Button */}
        <div className="relative flex items-center">
          <button
            type="button"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            aria-expanded={cardOpen}
            aria-haspopup="dialog"
            aria-label={`Clip Assistant: ${activeTool} tool. Tap for tips and shortcuts. Drag to reposition.`}
            title="Clip Assistant • Drag to move • Tap for tips"
            className="flex items-center gap-1 p-1.5 bg-paper-100/95 dark:bg-paper-900/95 hover:bg-paper-200 dark:hover:bg-paper-800 border-2 border-paper-900/25 dark:border-paper-600/50 rounded-full shadow-xl backdrop-blur-md active:scale-95 transition-transform focus:outline-none focus:ring-2 focus:ring-accent cursor-grab active:cursor-grabbing group select-none touch-none"
            style={{
              transform: dangleAngle ? `rotate(${dangleAngle}deg)` : undefined,
            }}
          >
            <GripVertical className="w-3 h-3 text-paper-400 group-hover:text-paper-700 dark:group-hover:text-paper-200 shrink-0 pointer-events-none" />
            <Mascot
              size={30}
              state={isDragging ? 'curious' : getToolExpression(activeTool)}
              prop={getToolProp(activeTool)}
              interactive={false}
              showSpeech={false}
            />
          <span className="text-[11px] font-sans font-bold text-paper-900 dark:text-paper-100 pr-1 flex items-center gap-1 pointer-events-none">
            <Sparkles className="w-3 h-3 text-accent" />
            <span className="hidden sm:inline">Clip</span>
          </span>
        </button>

        {/* Transient Contextual Speech Callout on Tool Switch (Viewport-aware placement) */}
        {showBubble && !cardOpen && (
          <div
            role="status"
            className={`absolute ${
              isNearTop ? 'top-full mt-2' : 'bottom-full mb-2'
            } ${
              isNearRight ? 'right-0' : 'left-0'
            } w-48 p-2.5 bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 rounded-xl shadow-2xl border border-paper-700 dark:border-paper-300 text-xs font-sans animate-float-up pointer-events-none`}
          >
            <div className="font-sans font-bold text-[10px] uppercase tracking-wider text-accent mb-0.5">
              Clip's Tip
            </div>
            <p className="line-clamp-2 text-[11px] leading-snug">
              {currentTip}
            </p>
            {/* Pointer arrow */}
            <div
              className={`absolute ${
                isNearTop
                  ? 'bottom-full border-b-4 border-b-paper-900 dark:border-b-paper-100'
                  : 'top-full border-t-4 border-t-paper-900 dark:border-t-paper-100'
              } ${
                isNearRight ? 'right-4' : 'left-4'
              } w-0 h-0 border-x-4 border-x-transparent`}
            />
          </div>
        )}
      </div>

      {/* Expanded Contextual Clip Helper Popover Card */}
      {cardOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Clip Assistant Quick Tips"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-start p-3 sm:p-6"
        >
          {/* Backdrop overlay */}
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setCardOpen(false)}
            aria-hidden="true"
          />

          {/* Card Body */}
          <div className="relative z-10 w-full max-w-xs bg-paper-50 dark:bg-paper-900 border-2 border-paper-900/30 dark:border-paper-700 rounded-2xl p-4 shadow-2xl space-y-3 font-sans animate-float-up pb-[calc(env(safe-area-inset-bottom,16px)+12px)] sm:pb-4">
            {/* Header */}
            <div className="flex items-center justify-between pb-2 border-b border-paper-200 dark:border-paper-800">
              <div className="flex items-center gap-2">
                <Mascot
                  size={28}
                  state={getToolExpression(activeTool)}
                  prop={getToolProp(activeTool)}
                  interactive={false}
                  showSpeech={false}
                />
                <div>
                  <h3 className="font-sans font-bold text-xs uppercase tracking-wider text-paper-900 dark:text-paper-100">
                    Clip's Tool Guide
                  </h3>
                  <div className="text-[10px] font-sans text-accent font-semibold capitalize">
                    {activeTool.replace('-', ' ')} tool active
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCardOpen(false)}
                className="p-1 rounded-lg text-paper-500 hover:text-paper-900 dark:hover:text-paper-100 min-h-[36px] min-w-[36px] flex items-center justify-center"
                aria-label="Close Clip guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tip Description */}
            <div className="p-2.5 rounded-xl bg-paper-100 dark:bg-paper-800/80 border border-paper-200 dark:border-paper-700/80 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-sans font-bold text-accent">
                <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                <span>How to use this tool</span>
              </div>
              <p className="text-xs text-paper-800 dark:text-paper-200 leading-relaxed font-sans">
                {currentTip}
              </p>
            </div>

            {/* Quick Actions List */}
            <div className="space-y-1.5 pt-1 text-xs font-sans">
              <button
                type="button"
                onClick={() => {
                  setCardOpen(false);
                  openQuickActions();
                }}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 flex items-center justify-between font-semibold text-paper-900 dark:text-paper-100 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Search className="w-3.5 h-3.5 text-accent" />
                  <span>Quick Actions (Ctrl+K)</span>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-paper-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setCardOpen(false);
                  setTimeout(() => openClipMenu(), 40);
                }}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 flex items-center justify-between font-semibold text-paper-900 dark:text-paper-100 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-accent" />
                  <span>Full Assistant Menu</span>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-paper-400" />
              </button>

              {onOpenHelp && (
                <button
                  type="button"
                  onClick={() => {
                    setCardOpen(false);
                    onOpenHelp();
                  }}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 flex items-center justify-between font-semibold text-paper-900 dark:text-paper-100 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <HelpCircle className="w-3.5 h-3.5 text-paper-500" />
                    <span>Shortcuts &amp; Help</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-paper-400" />
                </button>
              )}
            </div>

            {/* Footer / Hush toggle */}
            <div className="pt-2 border-t border-paper-200 dark:border-paper-800 flex items-center justify-between text-[11px] font-sans text-paper-500">
              <button
                type="button"
                onClick={() => {
                  setCardOpen(false);
                  toggleHushClip();
                }}
                className="flex items-center gap-1 hover:text-accent transition-colors py-1"
              >
                <VolumeX className="w-3 h-3" />
                <span>Mute Clip</span>
              </button>

              <span className="text-[10px] text-paper-400">100% On-Device</span>
            </div>
          </div>
        </div>
      )}
    </aside>
    </>
  );
};
