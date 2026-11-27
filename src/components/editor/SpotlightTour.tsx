import React, { useState, useEffect, useRef } from 'react';
import { Mascot } from '../brand/Mascot';
import { useMascot, MascotExpression } from '../../context/MascotContext';
import { ArrowRight, ArrowLeft, X, Sparkles, Check } from 'lucide-react';

export interface TourStep {
  selector: string;
  title: string;
  body: string;
  mascotState: MascotExpression;
  fallbackPosition: 'top' | 'bottom' | 'left' | 'right' | 'center';
}

const SPOTLIGHT_STEPS: TourStep[] = [
  {
    selector: '[data-tour="open-drop"]',
    title: 'Open & Manage Files',
    body: 'Open any PDF or drop images directly into Paper Work. Every byte stays inside your browser’s local memory.',
    mascotState: 'idle',
    fallbackPosition: 'bottom',
  },
  {
    selector: '[data-tour="thumbnails"]',
    title: 'Page Thumbnails & Batch Actions',
    body: 'Reorder pages by dragging. Select multiple checkboxes to batch rotate, clone, or extract pages in one click.',
    mascotState: 'working',
    fallbackPosition: 'right',
  },
  {
    selector: '[data-tour="tool-tabs"]',
    title: 'All-In-One Unified Tools',
    body: 'Organize, annotate, sign, edit text, redact, and compress without re-uploading between tasks. Everything stays in this studio.',
    mascotState: 'working',
    fallbackPosition: 'bottom',
  },
  {
    selector: '[data-tour="properties-panel"]',
    title: 'Contextual Tool Properties',
    body: 'Fine-tune your tools here. Clip stays in the panel header with contextual advice for each tool.',
    mascotState: 'happy',
    fallbackPosition: 'left',
  },
  {
    selector: '[data-tour="export-pdf"]',
    title: 'Instant Done Stamp & Export',
    body: 'When your document is finalized, hit Export PDF. I’ll thump a DONE stamp on it and save your file locally.',
    mascotState: 'delighted',
    fallbackPosition: 'bottom',
  },
];

interface SpotlightTourProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SpotlightTour: React.FC<SpotlightTourProps> = ({ isOpen, onClose }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const { emit } = useMascot();

  useEffect(() => {
    if (isOpen) {
      setCurrentStep(0);
    }
  }, [isOpen]);

  // Measure target DOM element whenever step changes or window resizes
  useEffect(() => {
    if (!isOpen) return;

    const measureTarget = () => {
      const step = SPOTLIGHT_STEPS[currentStep];
      if (!step) return;

      const element = document.querySelector(step.selector);
      if (element) {
        const rect = element.getBoundingClientRect();
        setTargetRect(rect);
        // Scroll element into view if not visible
        element.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      } else {
        setTargetRect(null);
      }
    };

    measureTarget();
    window.addEventListener('resize', measureTarget);
    return () => window.removeEventListener('resize', measureTarget);
  }, [isOpen, currentStep]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleDismiss();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        if (currentStep < SPOTLIGHT_STEPS.length - 1) {
          setCurrentStep((prev) => prev + 1);
        } else {
          handleDismiss();
        }
      } else if (e.key === 'ArrowLeft') {
        if (currentStep > 0) {
          setCurrentStep((prev) => prev - 1);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, currentStep]);

  if (!isOpen) return null;

  const step = SPOTLIGHT_STEPS[currentStep];
  const isFirst = currentStep === 0;
  const isLast = currentStep === SPOTLIGHT_STEPS.length - 1;

  const handleDismiss = () => {
    try {
      localStorage.setItem('paperwork_tour_dismissed', 'true');
    } catch {
      // storage unavailable
    }
    onClose();
  };

  const handleNext = () => {
    if (isLast) {
      handleDismiss();
    } else {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (!isFirst) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  // Determine card placement relative to targetRect
  let cardStyle: React.CSSProperties = {};
  if (targetRect && typeof window !== 'undefined') {
    const spaceBelow = window.innerHeight - targetRect.bottom;
    const spaceRight = window.innerWidth - targetRect.right;
    const spaceLeft = targetRect.left;

    if (spaceBelow > 260) {
      // Place below target
      cardStyle = {
        top: `${Math.min(window.innerHeight - 280, targetRect.bottom + 12)}px`,
        left: `${Math.max(16, Math.min(window.innerWidth - 380, targetRect.left))}px`,
      };
    } else if (spaceLeft > 380) {
      // Place to left of target
      cardStyle = {
        top: `${Math.max(16, Math.min(window.innerHeight - 260, targetRect.top))}px`,
        right: `${window.innerWidth - targetRect.left + 12}px`,
      };
    } else {
      // Center placement
      cardStyle = {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      };
    }
  } else {
    cardStyle = {
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
    };
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Spotlight tour"
      className="fixed inset-0 z-50 animate-fade-in select-none pointer-events-auto"
    >
      {/* 1. Dark Backdrop Overlay */}
      <div className="absolute inset-0 bg-black/65 backdrop-blur-[2px]" onClick={handleDismiss} />

      {/* 2. Spotlight Cutout / Ring around the real UI element */}
      {targetRect && (
        <div
          className="absolute pointer-events-none transition-all duration-300 rounded-lg ring-4 ring-accent ring-offset-4 ring-offset-paper-950 shadow-2xl z-40"
          style={{
            top: `${Math.max(0, targetRect.top - 4)}px`,
            left: `${Math.max(0, targetRect.left - 4)}px`,
            width: `${targetRect.width + 8}px`,
            height: `${targetRect.height + 8}px`,
          }}
        />
      )}

      {/* 3. Anchored Tour Card */}
      <div
        className="fixed w-[90vw] max-w-sm sm:max-w-md bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-600 rounded-2xl p-5 sm:p-6 shadow-2xl z-50 space-y-4 animate-float-up"
        style={cardStyle}
      >
        {/* Header with Clip */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <Mascot state={step.mascotState} size={44} interactive={false} />
            <div>
              <div className="flex items-center gap-1.5 text-xs font-sans font-bold text-accent">
                <Sparkles className="w-3.5 h-3.5" />
                <span>STEP {currentStep + 1} OF {SPOTLIGHT_STEPS.length}</span>
              </div>
              <h3 className="text-base sm:text-lg font-black text-paper-900 dark:text-paper-100 tracking-tight">
                {step.title}
              </h3>
            </div>
          </div>

          <button
            onClick={handleDismiss}
            className="p-1 rounded text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 transition-colors"
            title="Skip tour (Esc)"
            aria-label="Skip tour"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Description */}
        <p className="text-xs sm:text-sm text-paper-700 dark:text-paper-300 leading-relaxed min-h-[44px]">
          {step.body}
        </p>

        {/* Footer Navigation */}
        <div className="pt-3 border-t border-paper-200 dark:border-paper-800 flex items-center justify-between">
          {/* Step dots */}
          <div className="flex items-center gap-1">
            {SPOTLIGHT_STEPS.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentStep(idx)}
                className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] flex items-center justify-center p-1 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                title={`Go to step ${idx + 1}`}
                aria-label={`Step ${idx + 1}`}
              >
                <span
                  className={`h-2 rounded-full transition-all block ${
                    idx === currentStep
                      ? 'w-6 bg-accent'
                      : 'w-2 bg-paper-300 dark:bg-paper-700 hover:bg-paper-400'
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                onClick={handlePrev}
                className="px-2.5 py-1.5 text-xs font-sans font-bold rounded text-paper-600 dark:text-paper-300 hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors flex items-center gap-1"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Back</span>
              </button>
            )}

            <button
              onClick={handleNext}
              className="px-3.5 py-1.5 text-xs font-bold rounded bg-accent hover:bg-accent-hover text-white shadow-flat-sm flex items-center gap-1.5 active:translate-x-0.5 active:translate-y-0.5 transition-all"
            >
              {isLast ? (
                <>
                  <span>Start Editing</span>
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </>
              ) : (
                <>
                  <span>Next</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
