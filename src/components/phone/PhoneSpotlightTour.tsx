import React, { useState, useEffect, useCallback } from 'react';
import { Mascot } from '../brand/Mascot';
import { MascotExpression } from '../../context/MascotContext';
import { useModalHistory } from '../../services/modalHistory';
import { ArrowRight, ArrowLeft, Check, X } from 'lucide-react';

export interface MobileTourStep {
  selector: string;
  title: string;
  body: string;
  mascotState: MascotExpression;
}

const PHONE_TOUR_STEPS: MobileTourStep[] = [
  {
    selector: '[data-tour="phone-bottom-nav"]',
    title: 'Tools & Navigation',
    body: 'Switch between Pages, Annotate, Sign, Edit Text, Redact, and 12 more tools in the bottom bar.',
    mascotState: 'happy',
  },
  {
    selector: '[data-tour="phone-context-bar"]',
    title: 'Actions & Options',
    body: 'Quick controls, Undo, Redo, and options for your active tool stay right here above the canvas.',
    mascotState: 'happy',
  },
  {
    selector: '[data-tour="phone-export-changes"]',
    title: 'Changes & Export',
    body: 'Track every edit with live change count, preview size, and export with zero data leaving your device.',
    mascotState: 'delighted',
  },
  {
    selector: '[data-tour="phone-clip-avatar"]',
    title: 'Clip Mascot',
    body: 'Tap me for quick actions! Or press and hold for tips, theme, settings, and shortcuts.',
    mascotState: 'happy',
  },
];

interface PhoneSpotlightTourProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PhoneSpotlightTour: React.FC<PhoneSpotlightTourProps> = ({ isOpen, onClose }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  // Review hook listener (VITE_REVIEW / dev review only)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleSetStep = (e: any) => {
      if (typeof e.detail?.step === 'number') {
        setStepIndex(e.detail.step);
      }
    };
    window.addEventListener('review-tour-step', handleSetStep);
    return () => window.removeEventListener('review-tour-step', handleSetStep);
  }, []);

  const handleDismiss = useCallback(() => {
    try {
      localStorage.setItem('paperwork_phone_tour_completed', 'true');
    } catch {
      // LocalStorage unavailable
    }
    onClose();
  }, [onClose]);

  // Back gesture dismisses (Requirement M3.7)
  useModalHistory(isOpen, handleDismiss, 'phoneSpotlightTour');

  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  // Target element measurement with silent skip for missing targets (Requirement M3.7)
  useEffect(() => {
    if (!isOpen) return;

    let active = true;

    const measureStep = (idx: number) => {
      if (idx >= PHONE_TOUR_STEPS.length) {
        handleDismiss();
        return;
      }

      const step = PHONE_TOUR_STEPS[idx];
      const element = document.querySelector(step.selector);

      if (element) {
        const rect = element.getBoundingClientRect();
        if (active) {
          setTargetRect(rect);
        }
      } else {
        // Skip missing target silently if not in DOM (Requirement M3.7)
        if (idx < PHONE_TOUR_STEPS.length - 1) {
          setStepIndex(idx + 1);
        } else {
          setTargetRect(null);
        }
      }
    };

    measureStep(stepIndex);

    const handleResize = () => {
      measureStep(stepIndex);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      active = false;
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, [isOpen, stepIndex, handleDismiss]);

  if (!isOpen) return null;

  const step = PHONE_TOUR_STEPS[stepIndex] || PHONE_TOUR_STEPS[0];
  const isLastStep = stepIndex >= PHONE_TOUR_STEPS.length - 1;
  const isTargetInBottomHalf = targetRect ? targetRect.top > (window.innerHeight / 2) : false;

  const handleNext = () => {
    if (isLastStep) {
      handleDismiss();
    } else {
      setStepIndex((prev) => Math.min(prev + 1, PHONE_TOUR_STEPS.length - 1));
    }
  };

  const handleBack = () => {
    setStepIndex((prev) => Math.max(0, prev - 1));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mobile Tour"
      data-testid="phone-spotlight-tour"
      className="fixed inset-0 z-[100] select-none flex flex-col pointer-events-auto"
      // Tapping outside does not advance (Requirement M3.7)
      onClick={(e) => e.stopPropagation()}
    >
      {/* 1. Backdrop Scrim (Max 60% opacity) */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity duration-200"
        aria-hidden="true"
      />

      {/* 2. Spotlight Cutout / Ring around active target */}
      {targetRect && (
        <div
          data-testid="tour-target-highlight"
          className="fixed rounded-lg ring-2 ring-accent ring-offset-2 ring-offset-transparent pointer-events-none transition-all duration-300 z-10"
          style={{
            left: Math.max(4, targetRect.left - 4),
            top: Math.max(4, targetRect.top - 4),
            width: targetRect.width + 8,
            height: targetRect.height + 8,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.5)',
          }}
        />
      )}

      {/* 3. Tour Card (Clamped within safe-area insets, max 44px buttons always visible) */}
      <div
        className={`fixed left-3 right-3 z-20 transition-all duration-300 max-w-sm mx-auto ${
          isTargetInBottomHalf
            ? 'top-[calc(env(safe-area-inset-top,12px)+56px)]'
            : 'bottom-[calc(env(safe-area-inset-bottom,12px)+64px)]'
        }`}
        style={{
          maxHeight: 'calc(100dvh - 120px)',
        }}
      >
        <div className="bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-2xl p-4 shadow-2xl space-y-3 font-sans">
          {/* Card Header with Friendly Mascot & Step Indicator */}
          <div className="flex items-center justify-between border-b border-paper-200 dark:border-paper-800 pb-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 shrink-0 flex items-center justify-center">
                <Mascot
                  size={42}
                  state={step.mascotState}
                  interactive={false}
                  showSpeech={false}
                />
              </div>
              <div>
                <span className="text-[10px] font-sans uppercase tracking-wider text-accent font-bold">
                  Step {stepIndex + 1} of {PHONE_TOUR_STEPS.length}
                </span>
                <h3 className="font-sans font-bold text-sm text-paper-900 dark:text-paper-100">
                  {step.title}
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              className="min-h-[44px] min-w-[44px] p-2 text-paper-400 hover:text-paper-800 dark:hover:text-paper-200 flex items-center justify-center rounded-lg transition-colors"
              aria-label="Close tour"
              title="Close tour"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Card Body */}
          <p className="text-xs text-paper-700 dark:text-paper-300 leading-relaxed font-sans">
            {step.body}
          </p>

          {/* Action Buttons (All min 44px touch targets, always visible) */}
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={handleDismiss}
              className="min-h-[44px] min-w-[44px] px-3 py-2 text-xs font-sans font-semibold text-paper-500 hover:text-paper-800 dark:hover:text-paper-200 flex items-center justify-center transition-colors"
            >
              Skip
            </button>

            <div className="flex items-center gap-2">
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-lg border border-paper-300 dark:border-paper-700 bg-paper-100 dark:bg-paper-800 text-paper-800 dark:text-paper-200 font-sans text-xs font-bold flex items-center gap-1 hover:bg-paper-200 dark:hover:bg-paper-700 transition-colors"
                  aria-label="Previous tour step"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleNext}
                className="min-h-[44px] min-w-[44px] px-4 py-2 rounded-lg bg-accent text-white font-sans text-xs font-bold shadow-flat-sm flex items-center gap-1.5 hover:brightness-110 active:scale-95 transition-all"
                aria-label={isLastStep ? 'Finish tour' : 'Next tour step'}
              >
                <span>{isLastStep ? 'Got it' : 'Next'}</span>
                {isLastStep ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <ArrowRight className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
