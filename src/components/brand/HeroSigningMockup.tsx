import React, { useState, useEffect, useRef } from 'react';
import { Download, PenTool, Check, Upload, FileText, ArrowRight } from 'lucide-react';

export const HeroSigningMockup: React.FC = () => {
  const [step, setStep] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const timerRef = useRef<number | null>(null);

  // Check prefers-reduced-motion
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
  }, []);

  // Autoplay loop every 2.4s if not paused and not reduced motion
  useEffect(() => {
    if (reducedMotion || isPaused) return;

    timerRef.current = window.setTimeout(() => {
      setStep((prev) => (prev + 1) % 4);
    }, 2400);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [step, isPaused, reducedMotion]);

  const stepsInfo = [
    { label: '1. Drop document', tool: 'organize' },
    { label: '2. Select Sign & Fill', tool: 'sign' },
    { label: '3. Place signature', tool: 'sign' },
    { label: '4. Export PDF', tool: 'export' },
  ];

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative w-full max-w-lg bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-600 rounded-2xl shadow-flat overflow-hidden select-none transition-all"
    >
      {/* Mock Window Top Bar (48px high contrast) */}
      <div className="h-10 px-3.5 bg-paper-100 dark:bg-paper-800 border-b-2 border-paper-900 dark:border-paper-700 flex items-center justify-between">
        {/* Window dots */}
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-paper-400 dark:bg-paper-600" />
          <div className="w-2.5 h-2.5 rounded-full bg-paper-400 dark:bg-paper-600" />
          <div className="w-2.5 h-2.5 rounded-full bg-paper-400 dark:bg-paper-600" />
        </div>

        {/* File chip */}
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-white dark:bg-paper-950 border border-paper-300 dark:border-paper-700 text-[11px] font-sans font-semibold text-paper-900 dark:text-paper-100">
          <FileText className="w-3 h-3 text-accent" />
          <span>consulting_agreement.pdf</span>
        </div>

        {/* Compact Export pill */}
        <div
          className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold text-white transition-all ${
            step === 3 ? 'bg-accent scale-105 shadow-sm' : 'bg-accent/80'
          }`}
        >
          <Download className="w-3 h-3" />
          <span>Export</span>
        </div>
      </div>

      {/* Mock Toolbar Segmented Tabs */}
      <div className="px-3 py-1.5 bg-paper-200/50 dark:bg-paper-950/80 border-b border-paper-300 dark:border-paper-800 flex items-center gap-1 text-[11px] font-sans">
        <span
          className={`px-2 py-0.5 rounded transition-colors ${
            step === 0
              ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 font-bold'
              : 'text-paper-600 dark:text-paper-400'
          }`}
        >
          Organize
        </span>
        <span
          className={`px-2 py-0.5 rounded flex items-center gap-1 transition-colors ${
            step >= 1 && step <= 2
              ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 font-bold ring-1 ring-accent'
              : 'text-paper-600 dark:text-paper-400'
          }`}
        >
          <PenTool className="w-3 h-3 text-accent" />
          <span>Sign &amp; Fill</span>
        </span>
        <span className="px-2 py-0.5 rounded text-paper-600 dark:text-paper-400">
          Redact
        </span>
        <span className="px-2 py-0.5 rounded text-paper-600 dark:text-paper-400 hidden sm:inline">
          Compress
        </span>

        {/* Pause indicator */}
        <span className="ml-auto text-[10px] text-paper-400 font-sans">
          {isPaused ? 'Paused' : 'Hover to pause'}
        </span>
      </div>

      {/* Canvas Area showing the 4 steps */}
      <div className="relative p-6 sm:p-8 bg-paper-100/40 dark:bg-paper-950/60 min-h-[220px] flex items-center justify-center">
        {/* Step 0: Drop file */}
        {step === 0 && (
          <div className="w-full max-w-xs p-6 rounded-xl border-2 border-dashed border-accent bg-accent/5 dark:bg-accent/10 flex flex-col items-center justify-center text-center space-y-2 animate-float-up">
            <Upload className="w-6 h-6 text-accent animate-bounce" />
            <div className="text-xs font-black text-paper-900 dark:text-paper-100">
              Drop consulting_agreement.pdf
            </div>
            <div className="text-[11px] font-sans text-paper-500">
              Loaded directly into browser memory
            </div>
          </div>
        )}

        {/* Step 1: Document View with Signature Palette open */}
        {step === 1 && (
          <div className="w-full max-w-sm bg-white dark:bg-paper-900 border-2 border-paper-400 dark:border-paper-700 rounded-lg p-5 shadow-sm space-y-3 animate-float-up">
            <div className="h-3 w-1/3 bg-paper-800 dark:bg-paper-200 rounded" />
            <div className="space-y-1">
              <div className="h-1.5 w-full bg-paper-200 dark:bg-paper-800 rounded" />
              <div className="h-1.5 w-5/6 bg-paper-200 dark:bg-paper-800 rounded" />
              <div className="h-1.5 w-4/5 bg-paper-200 dark:bg-paper-800 rounded" />
            </div>

            {/* Signature selector preview */}
            <div className="p-2.5 rounded border border-accent/40 bg-accent/5 flex items-center justify-between text-xs">
              <span className="font-sans text-paper-700 dark:text-paper-300">Choose saved signature:</span>
              <span className="font-serif italic font-bold text-accent text-sm">Jane Doe</span>
            </div>
          </div>
        )}

        {/* Step 2: Signature Placed on Document */}
        {step === 2 && (
          <div className="w-full max-w-sm bg-white dark:bg-paper-900 border-2 border-paper-400 dark:border-paper-700 rounded-lg p-5 shadow-sm space-y-4 animate-float-up relative">
            <div className="h-3 w-1/3 bg-paper-800 dark:bg-paper-200 rounded" />
            <div className="space-y-1">
              <div className="h-1.5 w-full bg-paper-200 dark:bg-paper-800 rounded" />
              <div className="h-1.5 w-5/6 bg-paper-200 dark:bg-paper-800 rounded" />
            </div>

            {/* Placed signature box with selection ring */}
            <div className="pt-2 flex items-end justify-between border-t border-paper-300 dark:border-paper-700">
              <div className="text-[10px] font-sans text-paper-400">Signature:</div>
              <div className="px-3 py-1 border-2 border-accent text-accent font-serif italic text-base rounded rotate-[-2deg] bg-white dark:bg-paper-900 shadow-sm animate-stamp-thump">
                Jane Doe
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Export Done with Rubber Stamp */}
        {step === 3 && (
          <div className="w-full max-w-sm bg-white dark:bg-paper-900 border-2 border-paper-400 dark:border-paper-700 rounded-lg p-5 shadow-sm space-y-4 relative overflow-hidden">
            <div className="h-3 w-1/3 bg-paper-800 dark:bg-paper-200 rounded" />
            <div className="space-y-1">
              <div className="h-1.5 w-full bg-paper-200 dark:bg-paper-800 rounded" />
              <div className="h-1.5 w-5/6 bg-paper-200 dark:bg-paper-800 rounded" />
            </div>

            <div className="pt-2 flex items-end justify-between border-t border-paper-300 dark:border-paper-700">
              <div className="text-[10px] font-sans text-paper-400">Signature:</div>
              <div className="font-serif italic text-base text-paper-900 dark:text-paper-100">
                Jane Doe
              </div>
            </div>

            {/* DONE Rubber Stamp Overlay */}
            <div className="absolute inset-0 flex items-center justify-center bg-black/5 dark:bg-black/20">
              <div className="px-5 py-2 border-4 border-accent text-accent font-black text-2xl font-sans tracking-widest rounded-lg uppercase rotate-[-8deg] shadow-lg stamp-thump-animation">
                DONE
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Progress timeline dots at bottom */}
      <div className="px-4 py-2.5 bg-paper-100 dark:bg-paper-800/80 border-t border-paper-300 dark:border-paper-700 flex items-center justify-between text-xs font-sans">
        <div className="flex items-center gap-1">
          {stepsInfo.map((s, idx) => (
            <button
              key={idx}
              onClick={() => setStep(idx)}
              className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] flex items-center justify-center p-1 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              title={s.label}
              aria-label={s.label}
            >
              <span
                className={`h-2 rounded-full transition-all block ${
                  idx === step
                    ? 'w-6 bg-accent'
                    : 'w-2 bg-paper-300 dark:bg-paper-700 hover:bg-paper-400'
                }`}
              />
            </button>
          ))}
        </div>
        <span className="font-bold text-paper-800 dark:text-paper-200">
          {stepsInfo[step].label}
        </span>
      </div>
    </div>
  );
};
