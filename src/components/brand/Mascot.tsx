import React, { useRef, useState, useEffect } from 'react';
import { useMascot, MascotExpression, MascotProp, MascotEffect } from '../../context/MascotContext';
import { ClipFoldNote } from '../mascot/ClipFoldNote';
import { verifiedPdfFacts, clipToolTips } from '../../copy';

export interface MascotProps {
  state?: MascotExpression;
  prop?: MascotProp;
  effect?: MascotEffect;
  pointDirection?: 'left' | 'right' | 'down' | null;
  className?: string;
  size?: number;
  interactive?: boolean;
  customSpeech?: string | null;
  showSpeech?: boolean;
  onClick?: () => void;
  toolTipKey?: string;
}

export const Mascot: React.FC<MascotProps> = ({
  state: propState,
  prop: propProp,
  effect: propEffect,
  pointDirection = null,
  className = '',
  size = 80,
  interactive = true,
  customSpeech,
  showSpeech = true,
  onClick,
  toolTipKey,
}) => {
  const mascotCtx = useMascot();
  const containerRef = useRef<HTMLButtonElement>(null);
  const touchTimerRef = useRef<number | null>(null);

  // Use props if explicitly passed, otherwise fall back to context state
  const currentExpression: MascotExpression = propState || mascotCtx.expression;
  const currentProp: MascotProp = propProp !== undefined ? propProp : mascotCtx.prop;
  const currentEffect: MascotEffect = propEffect !== undefined ? propEffect : mascotCtx.effect;
  const speechText = customSpeech !== undefined ? customSpeech : mascotCtx.speech;
  const pupilOffset = mascotCtx.hushClip ? { x: 0, y: 0 } : mascotCtx.pupilOffset;

  const [speechPlacement, setSpeechPlacement] = useState<'center' | 'left' | 'right'>('center');
  const [speechVertical, setSpeechVertical] = useState<'top' | 'bottom'>('top');
  const [blink, setBlink] = useState(false);
  const [isFoldOpen, setIsFoldOpen] = useState(false);
  const [currentFact, setCurrentFact] = useState('');

  // Random natural blink every 2 to 6 seconds (paused when tab hidden or hushClip active - P4.4)
  useEffect(() => {
    if (mascotCtx.hushClip || typeof window === 'undefined') return;
    let timer: number;
    let active = true;

    const scheduleBlink = () => {
      if (!active || document.hidden || mascotCtx.hushClip) return;
      const delay = 2000 + Math.random() * 4000;
      timer = window.setTimeout(() => {
        if (active && !document.hidden && !mascotCtx.hushClip) {
          setBlink(true);
          setTimeout(() => {
            if (active) setBlink(false);
          }, 140);
        }
        scheduleBlink();
      }, delay);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        clearTimeout(timer);
        setBlink(false);
      } else {
        scheduleBlink();
      }
    };

    scheduleBlink();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [mascotCtx.hushClip]);

  // Viewport-aware speech bubble positioning (responsive horizontal & vertical clamping)
  useEffect(() => {
    if (!speechText || !containerRef.current || typeof window === 'undefined') return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.left < 140) {
      setSpeechPlacement('left');
    } else if (window.innerWidth - rect.right < 140) {
      setSpeechPlacement('right');
    } else {
      setSpeechPlacement('center');
    }

    if (rect.top < 70) {
      setSpeechVertical('bottom');
    } else {
      setSpeechVertical('top');
    }
  }, [speechText]);

  // Handle Fold toggle (picks a verified fact or active tool tip)
  const handleFoldToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isFoldOpen) {
      const randomFact = verifiedPdfFacts[Math.floor(Math.random() * verifiedPdfFacts.length)];
      setCurrentFact(randomFact);
      setIsFoldOpen(true);
    } else {
      setIsFoldOpen(false);
    }
  };

  const longPressFiredRef = useRef(false);

  const handleClick = (e: React.MouseEvent) => {
    if (!interactive) return;
    e.stopPropagation();
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    mascotCtx.triggerPoke();
    if (onClick) {
      onClick();
    } else {
      mascotCtx.openContextBubble(containerRef.current);
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    if (!interactive) return;
    e.preventDefault();
    e.stopPropagation();
    mascotCtx.openClipMenu(containerRef.current);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!interactive) return;
    if (e.key === 'Enter' && e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      mascotCtx.openClipMenu(containerRef.current);
    }
  };

  const handleTouchStart = () => {
    if (!interactive) return;
    longPressFiredRef.current = false;
    touchTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      mascotCtx.openClipMenu(containerRef.current, { fromLongPress: true });
    }, 450);
  };

  const handleTouchEnd = () => {
    if (touchTimerRef.current) {
      clearTimeout(touchTimerRef.current);
      touchTimerRef.current = null;
    }
  };

  // Dimensions
  const w = size;
  const h = Math.round(size * 1.18);

  const activeTip = toolTipKey && clipToolTips[toolTipKey] ? clipToolTips[toolTipKey].tip : undefined;

  const sharedClassName = `relative inline-flex items-center justify-center select-none bg-transparent border-0 p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-xl text-left touch-manipulation ${
    interactive ? 'cursor-pointer group active:scale-95 transition-transform' : 'cursor-default pointer-events-none'
  } ${className}`;

  const body = (
    <>
      {/* Visual SVG character or Paper Plane */}
      {mascotCtx.isPaperPlaneFlying ? (
        /* Paper Plane Flight Easter Egg */
        <svg
          width={w}
          height={h}
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="w-full h-full clip-paper-plane-fly"
        >
          {/* Paper Plane Delta Wings */}
          <polygon
            points="10,50 90,20 60,85 45,55"
            className="fill-paper-100 dark:fill-paper-800 stroke-paper-900 dark:stroke-paper-100"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <polygon
            points="45,55 90,20 52,50"
            className="fill-accent stroke-paper-900 dark:stroke-paper-100"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <line
            x1="90"
            y1="20"
            x2="45"
            y2="55"
            className="stroke-paper-900 dark:stroke-paper-100"
            strokeWidth="2.5"
          />
        </svg>
      ) : (
        <svg
          width={w}
          height={h}
          viewBox="0 0 100 118"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className={`w-full h-full transition-transform duration-200 ${
            mascotCtx.isPoked ? 'mascot-poke' : interactive ? 'group-hover:scale-105' : ''
          }`}
        >
          {/* 1. Flat Offset Shadow */}
          <ellipse cx="50" cy="112" rx="36" ry="4" className="fill-paper-900/10 dark:fill-black/30" />

          {/* 2. Paper Body (Sheet with folded or unfolded top-right corner) */}
          {isFoldOpen ? (
            /* Unfolded corner state */
            <>
              <path
                d="M15 10 H85 V108 H15 Z"
                className="fill-paper-100 dark:fill-paper-800 stroke-paper-900 dark:stroke-paper-100"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              <line
                x1="65"
                y1="10"
                x2="85"
                y2="30"
                className="stroke-accent"
                strokeWidth="2"
                strokeDasharray="3 3"
              />
            </>
          ) : (
            /* Normal folded corner sheet */
            <>
              <path
                d="M15 10 H65 L85 30 V108 H15 Z"
                className="fill-paper-100 dark:fill-paper-800 stroke-paper-900 dark:stroke-paper-100"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              {/* Folded Corner Flap */}
              <path
                d="M65 10 V30 H85 L65 10 Z"
                className="fill-accent stroke-paper-900 dark:stroke-paper-100"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
            </>
          )}

          {/* 3. Arms (Stick arms with rounded ends) */}
          {currentExpression === 'wave' ? (
            <>
              <path
                d="M15 62 Q5 45 4 35"
                className="stroke-paper-900 dark:stroke-paper-100"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M85 64 Q94 72 90 82"
                className="stroke-paper-900 dark:stroke-paper-100"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </>
          ) : pointDirection === 'left' ? (
            <>
              <path
                d="M15 62 L2 58"
                className="stroke-paper-900 dark:stroke-paper-100"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M6 54 L2 58 L6 62"
                className="stroke-paper-900 dark:stroke-paper-100"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M85 64 Q94 72 90 82"
                className="stroke-paper-900 dark:stroke-paper-100"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </>
          ) : pointDirection === 'right' ? (
            <>
              <path
                d="M15 64 Q6 72 10 82"
                className="stroke-paper-900 dark:stroke-paper-100"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M85 62 L98 58"
                className="stroke-paper-900 dark:stroke-paper-100"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M94 54 L98 58 L94 62"
                className="stroke-paper-900 dark:stroke-paper-100"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          ) : pointDirection === 'down' ? (
            <>
              <path
                d="M15 64 Q6 72 10 82"
                className="stroke-paper-900 dark:stroke-paper-100"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M85 64 Q93 74 91 89"
                className="stroke-paper-900 dark:stroke-paper-100"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </>
          ) : currentProp !== 'none' ? (
            <>
              <path
                d="M15 64 Q6 72 12 80"
                className="stroke-paper-900 dark:stroke-paper-100"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M85 64 Q94 72 82 78"
                className="stroke-paper-900 dark:stroke-paper-100"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </>
          ) : (
            <>
              <path
                d="M15 64 Q6 72 10 82"
                className="stroke-paper-900 dark:stroke-paper-100"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M85 64 Q94 72 90 82"
                className="stroke-paper-900 dark:stroke-paper-100"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </>
          )}

          {/* 4. Eyebrows (No slanted stern brows on friendly/neutral faces) */}
          {currentExpression === 'confused' ? (
            <>
              <path d="M33 42 L45 46" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M55 46 L67 42" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="2.5" strokeLinecap="round" />
            </>
          ) : currentExpression === 'serious' ? (
            <>
              <line x1="34" y1="44" x2="44" y2="44" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="2.5" strokeLinecap="round" />
              <line x1="56" y1="44" x2="66" y2="44" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="2.5" strokeLinecap="round" />
            </>
          ) : currentExpression === 'surprised' || currentExpression === 'startled' ? (
            <>
              <path d="M34 40 Q39 35 44 40" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="2.5" strokeLinecap="round" fill="none" />
              <path d="M56 40 Q61 35 66 40" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            </>
          ) : currentExpression === 'wince' ? (
            <>
              <path d="M33 46 L45 43" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M55 43 L67 46" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="2.5" strokeLinecap="round" />
            </>
          ) : currentExpression === 'thinking' ? (
            <>
              <path d="M34 43 L44 41" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M56 42 Q61 38 66 42" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            </>
          ) : null}

          {/* 5. Eyes & Moving Pupils (Requirement A1: eyes >= 7px at 52px, r=7 in viewBox => 7.28px) */}
          {blink || currentExpression === 'blink' || currentExpression === 'sleepy' || currentExpression === 'asleep' ? (
            <>
              <path d="M33 53 Q39 58 45 53" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="3.2" strokeLinecap="round" fill="none" />
              <path d="M55 53 Q61 58 67 53" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="3.2" strokeLinecap="round" fill="none" />
            </>
          ) : currentExpression === 'wince' ? (
            <>
              <path d="M33 49 L45 55 M33 55 L45 49" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="2.8" strokeLinecap="round" />
              <path d="M55 49 L67 55 M55 55 L67 49" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="2.8" strokeLinecap="round" />
            </>
          ) : currentExpression === 'happy' || currentExpression === 'delighted' || currentExpression === 'proud' ? (
            <>
              <path d="M33 54 Q39 46 45 54" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="3.2" strokeLinecap="round" fill="none" />
              <path d="M55 54 Q61 46 67 54" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="3.2" strokeLinecap="round" fill="none" />
            </>
          ) : currentExpression === 'startled' ? (
            <>
              <circle cx="39" cy="52" r="8" className="fill-white dark:fill-paper-900 stroke-paper-900 dark:stroke-paper-100" strokeWidth="2.4" />
              <circle cx="61" cy="52" r="8" className="fill-white dark:fill-paper-900 stroke-paper-900 dark:stroke-paper-100" strokeWidth="2.4" />
              <circle cx="39" cy="52" r="4" className="fill-paper-900 dark:fill-paper-100" />
              <circle cx="61" cy="52" r="4" className="fill-paper-900 dark:fill-paper-100" />
            </>
          ) : (
            <>
              {/* Outer white eyeball (r=7 => dia 14 => 7.28px at 52px scale) */}
              <circle cx="39" cy="52" r="7" className="fill-white dark:fill-paper-900 stroke-paper-900 dark:stroke-paper-100" strokeWidth="2.4" />
              <circle cx="61" cy="52" r="7" className="fill-white dark:fill-paper-900 stroke-paper-900 dark:stroke-paper-100" strokeWidth="2.4" />

              {/* Pupils with CSS Custom Property translation */}
              <circle
                cx={39}
                cy={52}
                r="3.5"
                style={{
                  transform:
                    currentExpression === 'glance'
                      ? 'translate(3px, 0px)'
                      : 'translate(var(--clip-pupil-x, 0px), var(--clip-pupil-y, 0px))',
                }}
                className="fill-paper-900 dark:fill-paper-100"
              />
              <circle
                cx={61}
                cy={52}
                r="3.5"
                style={{
                  transform:
                    currentExpression === 'glance'
                      ? 'translate(3px, 0px)'
                      : 'translate(var(--clip-pupil-x, 0px), var(--clip-pupil-y, 0px))',
                }}
                className="fill-paper-900 dark:fill-paper-100"
              />
            </>
          )}

          {/* 6. Mouth (Requirement A1: stroke >= 2px at 52px, strokeWidth=3.8 in viewBox => 1.98~2px) */}
          {currentExpression === 'delighted' || currentExpression === 'happy' || currentExpression === 'wave' ? (
            <path
              d="M41 65 Q50 77 59 65"
              className="stroke-paper-900 dark:stroke-paper-100 fill-accent"
              strokeWidth="3.8"
              strokeLinecap="round"
            />
          ) : currentExpression === 'proud' ? (
            <path
              d="M40 68 Q50 76 60 68"
              className="stroke-paper-900 dark:stroke-paper-100"
              strokeWidth="3.8"
              strokeLinecap="round"
              fill="none"
            />
          ) : currentExpression === 'surprised' || currentExpression === 'startled' ? (
            <ellipse
              cx="50"
              cy="70"
              rx="4.5"
              ry="6.5"
              className="fill-paper-900 dark:fill-paper-100"
            />
          ) : currentExpression === 'wince' ? (
            <path
              d="M42 71 Q46 68 50 71 T58 70"
              className="stroke-paper-900 dark:stroke-paper-100"
              strokeWidth="3.8"
              strokeLinecap="round"
              fill="none"
            />
          ) : currentExpression === 'confused' ? (
            <path
              d="M41 71 Q45 67 50 71 T59 69"
              className="stroke-paper-900 dark:stroke-paper-100"
              strokeWidth="3.8"
              strokeLinecap="round"
              fill="none"
            />
          ) : currentExpression === 'serious' ? (
            <line
              x1="41"
              y1="70"
              x2="59"
              y2="70"
              className="stroke-paper-900 dark:stroke-paper-100"
              strokeWidth="3.8"
              strokeLinecap="round"
            />
          ) : currentExpression === 'curious' || currentExpression === 'thinking' ? (
            <path
              d="M43 68 Q52 73 57 66"
              className="stroke-paper-900 dark:stroke-paper-100"
              strokeWidth="3.8"
              strokeLinecap="round"
              fill="none"
            />
          ) : (
            <path
              d="M42 69 Q50 74 58 69"
              className="stroke-paper-900 dark:stroke-paper-100"
              strokeWidth="3.8"
              strokeLinecap="round"
              fill="none"
            />
          )}

          {/* 7. Props per tool */}
          {currentProp === 'sign' && (
            <g transform="translate(74, 58) rotate(35)">
              <rect x="0" y="0" width="5" height="24" rx="2" className="fill-accent stroke-paper-900 dark:stroke-paper-100" strokeWidth="1.5" />
              <polygon points="0,24 5,24 2.5,29" className="fill-paper-900 dark:fill-paper-100" />
            </g>
          )}

          {currentProp === 'edit-text' && (
            <g transform="translate(75, 58) rotate(35)">
              <rect x="0" y="0" width="5" height="22" rx="1" className="fill-amber-400 stroke-paper-900 dark:stroke-paper-100" strokeWidth="1.5" />
              <polygon points="0,22 5,22 2.5,27" className="fill-paper-900 dark:fill-paper-100" />
            </g>
          )}

          {currentProp === 'split' && (
            <g transform="translate(72, 62)">
              <circle cx="4" cy="4" r="3.5" className="fill-none stroke-accent" strokeWidth="1.8" />
              <circle cx="4" cy="14" r="3.5" className="fill-none stroke-accent" strokeWidth="1.8" />
              <line x1="7" y1="6" x2="16" y2="12" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="2" />
              <line x1="7" y1="12" x2="16" y2="6" className="stroke-paper-900 dark:stroke-paper-100" strokeWidth="2" />
            </g>
          )}

          {currentProp === 'redact' && (
            <g transform="translate(74, 60) rotate(25)">
              <rect x="0" y="0" width="7" height="20" rx="1" className="fill-paper-900 stroke-paper-900 dark:stroke-paper-100" strokeWidth="1.5" />
              <rect x="1" y="20" width="5" height="5" className="fill-paper-900" />
            </g>
          )}

          {currentProp === 'merge' && (
            <g transform="translate(70, 68)">
              <rect x="0" y="0" width="10" height="13" className="fill-paper-200 stroke-paper-900 dark:stroke-paper-100" strokeWidth="1.2" />
              <rect x="4" y="3" width="10" height="13" className="fill-white stroke-accent" strokeWidth="1.2" />
            </g>
          )}

          {currentProp === 'compress' && (
            <g transform="translate(72, 66)">
              <path d="M0 2 Q5 0 10 2 L9 14 Q5 12 0 14 Z" className="fill-accent stroke-paper-900 dark:stroke-paper-100" strokeWidth="1.4" />
            </g>
          )}

          {currentProp === 'crop' && (
            <g transform="translate(70, 64)">
              <path d="M0 6 H14 V20" className="fill-none stroke-accent" strokeWidth="2" strokeLinecap="round" />
              <path d="M4 0 V14 H18" className="fill-none stroke-paper-900 dark:stroke-paper-100" strokeWidth="2" strokeLinecap="round" />
            </g>
          )}

          {currentProp === 'unlock' && (
            <g transform="translate(72, 66)">
              <circle cx="4" cy="4" r="3.5" className="fill-none stroke-amber-500" strokeWidth="1.8" />
              <line x1="7.5" y1="4" x2="16" y2="4" className="stroke-amber-500" strokeWidth="1.8" />
              <line x1="12" y1="4" x2="12" y2="7" className="stroke-amber-500" strokeWidth="1.5" />
              <line x1="15" y1="4" x2="15" y2="7" className="stroke-amber-500" strokeWidth="1.5" />
            </g>
          )}

          {currentProp === 'watermark' && (
            <g transform="translate(72, 65)">
              <rect x="2" y="0" width="8" height="6" rx="1" className="fill-accent" />
              <rect x="0" y="6" width="12" height="4" className="fill-paper-900 dark:fill-paper-100" />
            </g>
          )}

          {currentProp === 'image-to-pdf' && (
            <g transform="translate(70, 66)">
              <rect x="0" y="0" width="14" height="11" rx="1" className="fill-sky-100 stroke-paper-900 dark:stroke-paper-100" strokeWidth="1.2" />
              <circle cx="4" cy="4" r="1.5" className="fill-amber-400" />
              <polygon points="1,10 6,6 9,8 13,4 13,10" className="fill-emerald-500" />
            </g>
          )}

          {currentProp === 'page-numbers' && (
            <g transform="translate(72, 66)">
              <circle cx="6" cy="6" r="6" className="fill-accent" />
              <text x="4" y="9" fontSize="8" fontWeight="bold" fill="white" fontFamily="monospace">1</text>
            </g>
          )}

          {currentProp === 'offline' && (
            <g transform="translate(68, 64)">
              <path d="M0 6 H10 M10 4 V8 M14 3 V5 M14 7 V9" className="stroke-accent" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          )}

          {/* 8. Effects Slot */}
          {currentEffect === 'zzz' && (
            <g className="text-paper-400 font-sans font-bold select-none">
              <text x="74" y="22" fontSize="11" fill="currentColor">z</text>
              <text x="82" y="14" fontSize="13" fill="currentColor">z</text>
              <text x="90" y="6" fontSize="15" fill="currentColor">Z</text>
            </g>
          )}

          {currentEffect === 'sparkle' && (
            <g className="stroke-accent" strokeWidth="1.8" strokeLinecap="round">
              <line x1="82" y1="18" x2="82" y2="24" />
              <line x1="79" y1="21" x2="85" y2="21" />
              <line x1="16" y1="28" x2="16" y2="34" />
              <line x1="13" y1="31" x2="19" y2="31" />
            </g>
          )}

          {currentEffect === 'sweat' && (
            <path
              d="M74 36 Q78 42 74 46 Q70 42 74 36 Z"
              className="fill-sky-400"
            />
          )}

          {currentEffect === 'motion' && (
            <g className="stroke-paper-400" strokeWidth="1.8" strokeLinecap="round">
              <line x1="8" y1="70" x2="2" y2="70" />
              <line x1="10" y1="78" x2="4" y2="78" />
            </g>
          )}
        </svg>
      )}

      {/* Accessible Screen Reader Status Announcer */}
      <div role="status" aria-live="polite" className="sr-only">
        {speechText || `Mascot Clip is ${currentExpression}`}
      </div>

      {/* Speech Bubble (Viewport-anchored, max 12 words) */}
      {showSpeech && speechText && !mascotCtx.hushClip && (
        <div
          className={`absolute ${
            speechVertical === 'bottom' ? 'top-full mt-3' : 'bottom-full mb-3'
          } z-50 pointer-events-none speech-bubble-anim ${
            speechPlacement === 'left'
              ? 'left-0'
              : speechPlacement === 'right'
              ? 'right-0'
              : 'left-1/2 -translate-x-1/2'
          }`}
          style={{ maxWidth: 'min(240px, calc(100dvw - 32px))' }}
        >
          <div className="bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 text-xs font-sans font-medium py-2 px-3 rounded-lg shadow-xl border border-paper-700 text-center leading-snug">
            {speechText}
            {/* Bubble arrow pointer */}
            <div
              className={`absolute ${
                speechVertical === 'bottom'
                  ? 'bottom-full w-0 h-0 border-x-4 border-x-transparent border-b-4 border-b-paper-900 dark:border-b-paper-100'
                  : 'top-full w-0 h-0 border-x-4 border-x-transparent border-t-4 border-t-paper-900 dark:border-t-paper-100'
              } ${
                speechPlacement === 'left'
                  ? 'left-4'
                  : speechPlacement === 'right'
                  ? 'right-4'
                  : 'left-1/2 -translate-x-1/2'
              }`}
            />
          </div>
        </div>
      )}
    </>
  );

  if (!interactive) {
    return (
      <div
        ref={containerRef as unknown as React.RefObject<HTMLDivElement>}
        className={sharedClassName}
        style={{ width: `${w}px`, height: `${h}px` }}
      >
        {body}
      </div>
    );
  }

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: `${w}px`, height: `${h}px` }}>
      <button
        ref={containerRef}
        type="button"
        data-clip-interactive="true"
        onClick={handleClick}
        onContextMenu={handleContextMenu}
        onKeyDown={handleKeyDown}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        aria-label="Clip companion: tap for actions, hold or right-click for menu"
        aria-haspopup="dialog"
        className={sharedClassName}
        style={{ width: `${w}px`, height: `${h}px` }}
      >
        {body}
      </button>

      {/* Sibling Accessible Fold Flap Control above Top-Right Corner (zero nested button overlap) */}
      {size >= 72 && (
        <button
          type="button"
          data-fold-btn="true"
          onClick={handleFoldToggle}
          aria-label={isFoldOpen ? "Refold Clip's corner" : "Unfold Clip's corner"}
          style={{ position: 'absolute', bottom: '100%', right: '0px', marginBottom: '2px' }}
          className="min-w-[44px] min-h-[44px] rounded-full hover:bg-accent/20 focus:outline-none focus:ring-2 focus:ring-accent z-20 cursor-pointer flex items-center justify-center transition-colors select-none"
          title={isFoldOpen ? "Refold corner (Esc)" : "Unfold corner for a tip or fact"}
        >
          <span className="sr-only">Unfold Clip&apos;s corner</span>
        </button>
      )}

      {/* Folded Note Card Popover */}
      {isFoldOpen && (
        <ClipFoldNote
          factText={currentFact}
          tipText={activeTip}
          onClose={() => setIsFoldOpen(false)}
        />
      )}
    </div>
  );
};
