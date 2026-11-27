import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import {
  useMascot,
  ClipAnchorRect,
  clearClipMenuSuppressClick,
  getClipMenuSuppressClickUntil,
} from '../../context/MascotContext';
import { Mascot } from '../brand/Mascot';
import { useModalHistory } from '../../services/modalHistory';
import { evaluateClipSituation } from '../../clip/rules';
import {
  setClipProactivityPreference,
  useClipSituation,
} from '../../clip/situationStore';
import { useClipCommandRunner } from '../../clip/commandRunner';
import { ProactivityLevel } from '../../clip/types';
import { ClipIcon } from './ClipIcon';
import { clipCopy } from '../../copy';

function resolveMenuAnchor(anchor: ClipAnchorRect | null): ClipAnchorRect {
  if (anchor) return anchor;
  if (typeof window === 'undefined') {
    return { left: 20, top: 20, width: 64, height: 64 };
  }
  return {
    left: Math.max(16, window.innerWidth - 90),
    top: Math.max(16, window.innerHeight - 108),
    width: 64,
    height: 64,
  };
}

export const ClipMenu: React.FC = () => {
  const {
    isClipMenuOpen,
    closeClipMenu,
    clipMenuAnchorRect,
    hushClip,
    moveClipDirection,
  } = useMascot();
  const situation = useClipSituation();
  const runCommand = useClipCommandRunner();

  const [focusedIndex, setFocusedIndex] = useState(0);
  const [memoryResetNotice, setMemoryResetNotice] = useState(false);
  const [measuredMenuHeight, setMeasuredMenuHeight] = useState(460);
  const menuRef = useRef<HTMLDivElement>(null);
  const backdropPointerStartedRef = useRef<boolean>(false);

  if (isClipMenuOpen) {
    // backdropPointerStartedRef resets whenever closed below
  }

  useModalHistory(isClipMenuOpen, closeClipMenu, 'clipMenu');

  const decision = useMemo(() => evaluateClipSituation(situation), [situation]);

  const rightHereItems = useMemo(
    () => decision.menuItems.filter((i) => i.section === 'right-here'),
    [decision.menuItems]
  );
  const helpItems = useMemo(
    () => decision.menuItems.filter((i) => i.section === 'help'),
    [decision.menuItems]
  );
  const appItems = useMemo(
    () => decision.menuItems.filter((i) => i.section === 'app'),
    [decision.menuItems]
  );

  // Measure actual height cleanly before paint for viewport-safe positioning
  useLayoutEffect(() => {
    if (!isClipMenuOpen || !menuRef.current) return;
    const h = Math.ceil(menuRef.current.getBoundingClientRect().height);
    if (h > 80 && Math.abs(h - measuredMenuHeight) > 2) {
      setMeasuredMenuHeight(h);
    }
  }, [isClipMenuOpen, rightHereItems.length, helpItems.length, appItems.length, memoryResetNotice, measuredMenuHeight]);

  useEffect(() => {
    if (isClipMenuOpen) {
      backdropPointerStartedRef.current = false;
      setFocusedIndex(0);
      setMemoryResetNotice(false);
    }
  }, [isClipMenuOpen]);

  useEffect(() => {
    if (!isClipMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const items = menuRef.current?.querySelectorAll('button[data-clip-menu-focus="true"]');
      if (!items || items.length === 0) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusedIndex((prev) => (prev + 1) % items.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedIndex((prev) => (prev - 1 + items.length) % items.length);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeClipMenu();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isClipMenuOpen, closeClipMenu]);

  useEffect(() => {
    if (isClipMenuOpen && focusedIndex > 0 && menuRef.current) {
      const items = menuRef.current.querySelectorAll('button[data-clip-menu-focus="true"]');
      const target = items[focusedIndex] as HTMLButtonElement | undefined;
      if (target) target.focus();
    }
  }, [focusedIndex, isClipMenuOpen]);

  if (!isClipMenuOpen) return null;

  const isPhone = situation.formFactor === 'phone';
  const showDesktopKeyHints = situation.hardwareKeyboardLikely && !isPhone;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
  const popoverWidth = Math.min(340, vw - 24);
  const popoverMaxHeight = vh - 24;
  const effectiveHeight = Math.min(measuredMenuHeight, popoverMaxHeight);
  const anchor = resolveMenuAnchor(clipMenuAnchorRect);

  let popoverLeft = anchor.left + anchor.width - popoverWidth;
  if (popoverLeft < 12) popoverLeft = anchor.left;
  popoverLeft = Math.max(12, Math.min(vw - popoverWidth - 12, popoverLeft));

  let popoverTop = anchor.top - effectiveHeight - 8;
  if (popoverTop < 12) {
    popoverTop = anchor.top + anchor.height + 8;
  }
  popoverTop = Math.max(12, Math.min(vh - effectiveHeight - 12, popoverTop));

  const proactivityLevels: { id: ProactivityLevel; label: string }[] = [
    { id: 'quiet', label: clipCopy.labels.proactivityQuiet },
    { id: 'balanced', label: clipCopy.labels.proactivityBalanced },
    { id: 'lively', label: clipCopy.labels.proactivityLively },
  ];

  const handleResetMemory = () => {
    runCommand('reset-memory');
    setMemoryResetNotice(true);
  };

  return (
    <div
      role="dialog"
      aria-modal={isPhone}
      aria-label={clipCopy.labels.menuTitle}
      style={{ zIndex: 75 }}
      className="fixed inset-0"
      onPointerDownCapture={() => {
        clearClipMenuSuppressClick();
      }}
      onClickCapture={(e) => {
        if (Date.now() < getClipMenuSuppressClickUntil()) {
          clearClipMenuSuppressClick();
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {/* Click-away backdrop (guards against long-press touchEnd closing menu right as it opens) */}
      <div
        className={`fixed inset-0 transition-opacity ${
          isPhone ? 'bg-black/40 backdrop-blur-xs' : 'bg-transparent'
        }`}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) {
            backdropPointerStartedRef.current = true;
          }
        }}
        onClick={() => {
          if (backdropPointerStartedRef.current || Date.now() >= getClipMenuSuppressClickUntil()) {
            backdropPointerStartedRef.current = false;
            closeClipMenu();
          }
        }}
        aria-hidden="true"
      />

      {/* Phone Bottom Sheet OR Desktop Anchored Popover (compact, zero overflow at desktop 800px & phone 844px) */}
      <div
        ref={menuRef}
        data-testid="clip-menu"
        onClick={(e) => e.stopPropagation()}
        style={
          isPhone
            ? { maxHeight: `${vh - 24}px`, paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }
            : {
                position: 'fixed',
                left: `${Math.round(popoverLeft)}px`,
                top: `${Math.round(popoverTop)}px`,
                width: `${Math.round(popoverWidth)}px`,
                maxHeight: `${Math.round(popoverMaxHeight)}px`,
              }
        }
        className={
          isPhone
            ? 'fixed inset-x-0 bottom-0 w-full bg-paper-50 dark:bg-paper-900 border-t-2 border-paper-900 dark:border-paper-700 rounded-t-2xl shadow-2xl overflow-y-auto font-sans'
            : 'bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-2xl shadow-2xl overflow-y-auto font-sans'
        }
      >
        {/* Mobile Drag Handle */}
        {isPhone && (
          <div className="pt-2 pb-1 flex justify-center">
            <div className="w-10 h-1 rounded-full bg-paper-300 dark:bg-paper-700" />
          </div>
        )}

        {/* Header */}
        <div className="flex items-center justify-between px-3.5 py-2 border-b border-paper-200 dark:border-paper-800">
          <div className="flex items-center gap-2 min-w-0">
            <Mascot size={28} state={decision.ambientPose} prop={decision.prop} interactive={false} showSpeech={false} />
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-bold text-paper-900 dark:text-paper-100 leading-tight">
                {clipCopy.labels.menuTitle}
              </span>
              <span className="text-[11px] text-paper-500 dark:text-paper-400 truncate">
                {decision.contextLabel}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={closeClipMenu}
            aria-label="Close Clip menu"
            className="min-w-[44px] min-h-[44px] rounded-lg flex items-center justify-center text-paper-500 hover:text-paper-900 dark:hover:text-paper-100 hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-2.5 space-y-2 text-sm">
          {/* 1. Right Here */}
          {rightHereItems.length > 0 && (
            <section aria-label={clipCopy.labels.sectionRightHere} className="space-y-1">
              <div className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-paper-500 dark:text-paper-400">
                {clipCopy.labels.sectionRightHere}
              </div>
              <div className={rightHereItems.length >= 2 ? 'grid grid-cols-2 gap-1.5' : 'space-y-1'}>
                {rightHereItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-clip-menu-focus="true"
                    onClick={() => runCommand(item.command, item.id)}
                    className="w-full min-h-[44px] flex items-center gap-2 px-2 py-1.5 rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 text-left text-paper-900 dark:text-paper-100 border border-paper-300 dark:border-paper-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <ClipIcon name={item.icon} className="w-4 h-4 text-paper-600 dark:text-paper-400 shrink-0" />
                    <span className="text-xs font-semibold truncate">{item.label}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* 2. Help */}
          {helpItems.length > 0 && (
            <section aria-label={clipCopy.labels.sectionHelp} className="space-y-1 pt-1.5 border-t border-paper-200 dark:border-paper-800">
              <div className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-paper-500 dark:text-paper-400">
                {clipCopy.labels.sectionHelp}
              </div>
              <div className={helpItems.length >= 2 ? 'grid grid-cols-2 gap-1.5' : 'space-y-1'}>
                {helpItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-clip-menu-focus="true"
                    onClick={() => runCommand(item.command, item.id)}
                    className="w-full min-h-[44px] flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 text-left text-paper-900 dark:text-paper-100 border border-paper-300 dark:border-paper-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ClipIcon name={item.icon} className="w-4 h-4 text-paper-600 dark:text-paper-400 shrink-0" />
                      <span className="text-xs font-semibold truncate">{item.label}</span>
                    </div>
                    {showDesktopKeyHints && item.shortcut && (
                      <kbd className="px-1 py-0.5 text-[10px] font-mono bg-paper-200 dark:bg-paper-700 text-paper-600 dark:text-paper-300 rounded shrink-0">
                        {item.shortcut}
                      </kbd>
                    )}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* 3. Clip Controls */}
          <section aria-label={clipCopy.labels.sectionClip} className="space-y-1.5 pt-1.5 border-t border-paper-200 dark:border-paper-800">
            <div className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-paper-500 dark:text-paper-400">
              {clipCopy.labels.sectionClip}
            </div>

            {/* Proactivity Selector */}
            <div
              role="radiogroup"
              aria-label={clipCopy.labels.proactivityLabel}
              className="grid grid-cols-3 gap-1.5"
            >
              {proactivityLevels.map((lvl) => {
                const selected = situation.proactivity === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-clip-menu-focus="true"
                    onClick={() => setClipProactivityPreference(lvl.id)}
                    className={`min-h-[44px] px-2 py-1 rounded-xl text-xs font-semibold border transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                      selected
                        ? 'bg-accent text-white border-accent'
                        : 'bg-paper-100 dark:bg-paper-800 text-paper-800 dark:text-paper-200 border-paper-300 dark:border-paper-700 hover:bg-paper-200 dark:hover:bg-paper-700'
                    }`}
                  >
                    {lvl.label}
                  </button>
                );
              })}
            </div>

            {/* Hush & Reset Memory side by side */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                role="switch"
                aria-checked={hushClip}
                data-clip-menu-focus="true"
                onClick={() => runCommand('toggle-hush', 'clip-hush')}
                className="w-full min-h-[44px] flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 text-left text-paper-900 dark:text-paper-100 border border-paper-300 dark:border-paper-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <ClipIcon name="eye" className="w-4 h-4 text-paper-600 dark:text-paper-400 shrink-0" />
                  <span className="text-xs font-semibold truncate">{clipCopy.labels.hushClip}</span>
                </div>
                <span className="text-[11px] font-bold text-paper-600 dark:text-paper-300">
                  {hushClip ? 'On' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                data-clip-menu-focus="true"
                onClick={handleResetMemory}
                className="w-full min-h-[44px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 text-left text-paper-900 dark:text-paper-100 border border-paper-300 dark:border-paper-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <ClipIcon name="trash" className="w-4 h-4 text-paper-600 dark:text-paper-400 shrink-0" />
                <span className="text-xs font-semibold truncate">
                  {memoryResetNotice ? 'Memory cleared' : clipCopy.labels.resetMemory}
                </span>
              </button>
            </div>

            {/* Move Clip (Up / Down / Left / Right / Reset) */}
            <div className="flex items-center gap-1" role="group" aria-label={clipCopy.labels.moveClip}>
              <button
                type="button"
                data-clip-menu-focus="true"
                onClick={() => moveClipDirection('up')}
                aria-label="Move Clip up"
                title={clipCopy.labels.moveUp}
                className="flex-1 min-h-[44px] rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 border border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300 flex items-center justify-center transition-colors focus-visible:ring-2 focus-visible:ring-accent"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-clip-menu-focus="true"
                onClick={() => moveClipDirection('down')}
                aria-label="Move Clip down"
                title={clipCopy.labels.moveDown}
                className="flex-1 min-h-[44px] rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 border border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300 flex items-center justify-center transition-colors focus-visible:ring-2 focus-visible:ring-accent"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-clip-menu-focus="true"
                onClick={() => moveClipDirection('left')}
                aria-label="Move Clip left"
                title={clipCopy.labels.moveLeft}
                className="flex-1 min-h-[44px] rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 border border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300 flex items-center justify-center transition-colors focus-visible:ring-2 focus-visible:ring-accent"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-clip-menu-focus="true"
                onClick={() => moveClipDirection('right')}
                aria-label="Move Clip right"
                title={clipCopy.labels.moveRight}
                className="flex-1 min-h-[44px] rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 border border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300 flex items-center justify-center transition-colors focus-visible:ring-2 focus-visible:ring-accent"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-clip-menu-focus="true"
                onClick={() => moveClipDirection('reset')}
                aria-label="Reset Clip position"
                title={clipCopy.labels.moveReset}
                className="flex-1 min-h-[44px] rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 border border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300 flex items-center justify-center transition-colors focus-visible:ring-2 focus-visible:ring-accent"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </section>

          {/* 4. App Section */}
          {appItems.length > 0 && (
            <section aria-label={clipCopy.labels.sectionApp} className="space-y-1 pt-1.5 border-t border-paper-200 dark:border-paper-800">
              <div className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-paper-500 dark:text-paper-400">
                {clipCopy.labels.sectionApp}
              </div>
              <div className={appItems.length >= 2 ? 'grid grid-cols-2 gap-1.5' : 'space-y-1'}>
                {appItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-clip-menu-focus="true"
                    onClick={() => runCommand(item.command, item.id)}
                    className="w-full min-h-[44px] flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-paper-100 dark:bg-paper-800 hover:bg-paper-200 dark:hover:bg-paper-700 text-left text-paper-900 dark:text-paper-100 border border-paper-300 dark:border-paper-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <ClipIcon name={item.icon} className="w-4 h-4 text-paper-600 dark:text-paper-400 shrink-0" />
                    <span className="text-xs font-semibold truncate">{item.label}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Short literal footer + Desktop hardware-keyboard key hints only */}
        <div className="px-3.5 py-2 bg-paper-100 dark:bg-paper-950 border-t border-paper-200 dark:border-paper-800 flex items-center justify-between text-[11px] text-paper-500 dark:text-paper-400">
          <span>{clipCopy.labels.menuFooter}</span>
          {showDesktopKeyHints && (
            <span className="flex items-center gap-1">
              <kbd className="px-1 py-0.5 font-mono bg-paper-200 dark:bg-paper-800 rounded text-[10px]">
                ↑↓
              </kbd>
              <kbd className="px-1 py-0.5 font-mono bg-paper-200 dark:bg-paper-800 rounded text-[10px]">
                Esc
              </kbd>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
