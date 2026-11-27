import React, { useState, useEffect } from 'react';
import { Mascot } from './Mascot';
import { MascotProp } from '../../context/MascotContext';
import { useClipSituation } from '../../clip/situationStore';
import {
  Check,
  Scissors,
  PenTool,
  Edit3,
  RotateCw,
  Crop,
  Unlock,
  Lock,
  Stamp,
  ListOrdered,
  Image,
  FileText,
  Layers,
} from 'lucide-react';

interface ToolMiniDemoProps {
  slug: string;
  toolName: string;
  compact?: boolean;
}

export const ToolMiniDemo: React.FC<ToolMiniDemoProps> = ({ slug, toolName, compact = false }) => {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [isPaused, setIsPaused] = useState(false);
  const situation = useClipSituation();

  // Map tool slug to mascot prop
  const getProp = (): MascotProp => {
    if (slug.includes('merge')) return 'merge';
    if (slug.includes('split') || slug.includes('extract') || slug.includes('delete')) return 'split';
    if (slug.includes('sign')) return 'sign';
    if (slug.includes('edit')) return 'edit-text';
    if (slug.includes('redact') || slug.includes('flatten')) return 'redact';
    if (slug.includes('compress')) return 'compress';
    if (slug.includes('crop') || slug.includes('rotate')) return 'crop';
    if (slug.includes('unlock') || slug.includes('protect')) return 'unlock';
    if (slug.includes('watermark')) return 'watermark';
    if (slug.includes('page-number')) return 'page-numbers';
    if (slug.includes('image') || slug.includes('text') || slug.includes('txt') || slug.includes('convert')) {
      return 'image-to-pdf';
    }
    return 'none';
  };

  // 3-second loop (1s per step), pauses when hovered, reduced-motion, Lite mode, or tab hidden (P4.4)
  useEffect(() => {
    if (isPaused || situation.tier === 'lite' || typeof window === 'undefined') {
      if (situation.tier === 'lite') setStep(1);
      return;
    }

    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStep(1);
      return;
    }

    let timer: number;
    let active = true;

    const nextStep = () => {
      if (!active || document.hidden || isPaused) return;
      timer = window.setTimeout(() => {
        if (active && !document.hidden && !isPaused) {
          setStep((prev) => ((prev + 1) % 3) as 0 | 1 | 2);
        }
        nextStep();
      }, 1000);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        clearTimeout(timer);
      } else {
        nextStep();
      }
    };

    nextStep();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isPaused, situation.tier]);

  const mascotProp = getProp();
  const mascotExpression = step === 0 ? 'curious' : step === 1 ? 'working' : 'happy';

  const isEditSlug = slug === 'edit-pdf' || slug === 'edit-text';
  const isRotateSlug = slug === 'rotate-pdf';
  const isCropSlug = slug === 'crop-pdf';
  const isUnlockSlug = slug === 'unlock-pdf' || slug === 'protect-pdf';
  const isWatermarkSlug = slug === 'watermark-pdf';
  const isPageNumberSlug = slug === 'add-page-numbers' || slug === 'page-numbers';
  const isImageSlug = slug === 'image-to-pdf' || slug === 'pdf-to-image';
  const isOrganizeSlug =
    slug === 'organize-pdf' || slug === 'delete-pdf-pages' || slug === 'extract-pdf-pages' || slug === 'flatten-pdf';
  const isTextSlug = slug === 'pdf-to-text' || slug === 'txt-to-pdf';

  const handledCustom =
    slug === 'merge-pdf' ||
    slug === 'split-pdf' ||
    slug === 'sign-pdf' ||
    isEditSlug ||
    slug === 'redact-pdf' ||
    slug === 'compress-pdf' ||
    isRotateSlug ||
    isCropSlug ||
    isUnlockSlug ||
    isWatermarkSlug ||
    isPageNumberSlug ||
    isImageSlug ||
    isOrganizeSlug ||
    isTextSlug;

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className={`${compact ? 'p-3 gap-3' : 'p-4 sm:p-5 gap-6'} rounded-xl border-2 border-paper-300 dark:border-paper-800 bg-paper-50 dark:bg-paper-950 flex flex-col sm:flex-row items-center justify-between shadow-flat-sm select-none`}
      title="3-second workflow demo. Hover to pause."
      aria-label={`${toolName} 3-second visual preview`}
    >
      {/* Clip Mascot with active tool prop */}
      {!compact && (
        <div className="flex items-center gap-3 shrink-0">
          <Mascot
            state={mascotExpression}
            prop={mascotProp}
            size={76}
            interactive={true}
            showSpeech={false}
            toolTipKey={mascotProp !== 'none' ? mascotProp : undefined}
          />
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
              <span className="text-[11px] font-heading font-bold uppercase tracking-wider text-accent">
                Clip's Mini-Demo
              </span>
            </div>
            <p className="text-xs font-sans font-semibold text-paper-800 dark:text-paper-200">
              {step === 0 && 'Step 1: File ready'}
              {step === 1 && `Step 2: ${toolName}`}
              {step === 2 && 'Step 3: Export complete'}
            </p>
            <span className="text-[10px] font-sans text-paper-400 block">
              {isPaused ? 'Paused on hover' : 'Looping 3s demo'}
            </span>
          </div>
        </div>
      )}

      {/* 3-Second Looping Canvas Preview */}
      <div className="relative w-full sm:w-64 h-28 bg-white dark:bg-paper-900 rounded-lg border border-paper-300 dark:border-paper-800 flex items-center justify-center overflow-hidden p-3 shadow-inner">
        {/* Subtle grid pattern background */}
        <div className="absolute inset-0 opacity-[0.04] bg-[radial-gradient(#000_1px,transparent_1px)] dark:bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:12px_12px] pointer-events-none" />

        {/* --- Specific Tool Visuals --- */}
        {slug === 'merge-pdf' && (
          <div className="relative flex items-center justify-center w-full h-full">
            <div
              className={`w-14 h-20 bg-paper-100 dark:bg-paper-800 border border-paper-400 dark:border-paper-700 rounded shadow-xs transition-all duration-500 absolute ${
                step === 0 ? '-translate-x-8 rotate-[-6deg]' : 'translate-x-0 rotate-0'
              }`}
            >
              <div className="w-8 h-1 bg-paper-300 dark:bg-paper-700 m-2 rounded" />
              <div className="w-10 h-1 bg-paper-300 dark:bg-paper-700 mx-2 mb-1 rounded" />
            </div>
            <div
              className={`w-14 h-20 bg-white dark:bg-paper-800 border border-paper-400 dark:border-paper-700 rounded shadow-xs transition-all duration-500 absolute ${
                step === 0 ? 'translate-x-8 rotate-[6deg]' : 'translate-x-2 rotate-1'
              }`}
            >
              <div className="w-8 h-1 bg-paper-300 dark:bg-paper-700 m-2 rounded" />
              <div className="w-10 h-1 bg-paper-300 dark:bg-paper-700 mx-2 mb-1 rounded" />
            </div>
            {step === 2 && (
              <span className="absolute top-1 right-1 text-[10px] font-sans font-bold bg-accent text-white px-1.5 py-0.5 rounded shadow">
                Unified
              </span>
            )}
          </div>
        )}

        {slug === 'split-pdf' && (
          <div className="relative flex items-center justify-center w-full h-full">
            <div
              className={`w-14 h-20 bg-white dark:bg-paper-800 border border-paper-400 dark:border-paper-700 rounded shadow-xs transition-all duration-500 ${
                step === 0 ? 'translate-x-0' : '-translate-x-5'
              }`}
            >
              <div className="w-8 h-1 bg-paper-300 dark:bg-paper-700 m-2 rounded" />
            </div>
            {step === 1 && (
              <Scissors className="w-5 h-5 text-accent absolute animate-bounce" />
            )}
            <div
              className={`w-14 h-20 bg-white dark:bg-paper-800 border border-paper-400 dark:border-paper-700 rounded shadow-xs transition-all duration-500 ${
                step === 0 ? 'hidden' : 'translate-x-5'
              }`}
            >
              <div className="w-8 h-1 bg-paper-300 dark:bg-paper-700 m-2 rounded" />
            </div>
          </div>
        )}

        {slug === 'sign-pdf' && (
          <div className="relative w-40 h-20 bg-white dark:bg-paper-800 border border-paper-400 dark:border-paper-700 rounded p-2 flex flex-col justify-between shadow-xs">
            <div className="space-y-1">
              <div className="w-20 h-1.5 bg-paper-300 dark:bg-paper-700 rounded" />
              <div className="w-28 h-1 bg-paper-200 dark:bg-paper-800 rounded" />
            </div>
            <div className="border-b border-paper-300 dark:border-paper-700 pb-1 flex items-end justify-between">
              <span className="text-[9px] font-sans text-paper-400">Sign here:</span>
              <div className="relative h-6 flex items-center">
                {step >= 1 && (
                  <span className="font-serif italic font-bold text-accent text-sm tracking-wide animate-float-up">
                    Alex Rivers
                  </span>
                )}
                {step === 1 && (
                  <PenTool className="w-3.5 h-3.5 text-accent -ml-1 -mt-3 animate-pulse" />
                )}
              </div>
            </div>
            {step === 2 && (
              <div className="absolute top-1.5 right-1.5 text-[9px] font-sans font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950 px-1 py-0.5 rounded border border-emerald-300 dark:border-emerald-800 flex items-center gap-0.5">
                <Check className="w-2.5 h-2.5" />
                <span>Signed</span>
              </div>
            )}
          </div>
        )}

        {isEditSlug && (
          <div className="relative w-44 h-20 bg-white dark:bg-paper-800 border border-paper-400 dark:border-paper-700 rounded p-2.5 flex flex-col justify-between shadow-xs">
            <div className="text-[10px] font-sans text-paper-400 uppercase">Document Line</div>
            <div className="relative p-1 rounded border border-dashed border-accent/40 bg-paper-100/60 dark:bg-paper-900/60 flex items-center gap-1">
              <span className="font-sans text-xs text-paper-900 dark:text-paper-100 font-bold">
                {step === 0 ? 'Department A' : step === 1 ? 'Academic Dep|' : 'Academic Dept.'}
              </span>
              <Edit3 className="w-3 h-3 text-accent ml-auto shrink-0" />
            </div>
            <span className="text-[9px] font-sans text-paper-500">
              {step === 2 ? 'Whiteout mask placed cleanly' : 'In-place text overlay'}
            </span>
          </div>
        )}

        {slug === 'redact-pdf' && (
          <div className="relative w-44 h-20 bg-white dark:bg-paper-800 border border-paper-400 dark:border-paper-700 rounded p-2.5 flex flex-col justify-around shadow-xs">
            <div className="w-32 h-1.5 bg-paper-300 dark:bg-paper-700 rounded" />
            <div className="relative flex items-center">
              <span className="text-[11px] font-sans text-paper-800 dark:text-paper-200">
                SSN: 842-01-9941
              </span>
              {step >= 1 && (
                <div
                  className={`absolute inset-0 bg-black rounded-xs transition-all duration-300 flex items-center justify-center ${
                    step === 2 ? 'opacity-100' : 'opacity-85'
                  }`}
                >
                  <span className="text-[8px] font-sans text-white/80 font-bold tracking-widest uppercase">
                    Redacted
                  </span>
                </div>
              )}
            </div>
            <div className="w-24 h-1 bg-paper-200 dark:bg-paper-800 rounded" />
          </div>
        )}

        {slug === 'compress-pdf' && (
          <div className="flex flex-col items-center justify-center w-full space-y-1.5">
            <div className="flex items-center justify-between w-36 text-xs font-sans">
              <span className="text-paper-500">Size:</span>
              <span className="font-bold text-paper-900 dark:text-paper-100">
                {step === 0 ? '12.4 MB' : step === 1 ? '4.8 MB...' : '2.1 MB (-83%)'}
              </span>
            </div>
            <div className="w-36 h-3 bg-paper-200 dark:bg-paper-800 rounded-full overflow-hidden border border-paper-300 dark:border-paper-700 p-0.5">
              <div
                className="h-full bg-accent rounded-full transition-all duration-500"
                style={{ width: step === 0 ? '100%' : step === 1 ? '40%' : '17%' }}
              />
            </div>
            <span className="text-[10px] font-sans text-paper-400">
              {step === 2 ? 'High quality, minimal bytes' : 'Compressing streams'}
            </span>
          </div>
        )}

        {isRotateSlug && (
          <div className="flex items-center justify-center gap-3 w-full">
            <div
              className="w-12 h-16 bg-paper-100 dark:bg-paper-800 border border-paper-400 dark:border-paper-700 rounded flex items-center justify-center transition-all duration-500"
              style={{ transform: step === 0 ? 'rotate(0deg)' : step === 1 ? 'rotate(90deg)' : 'rotate(180deg)' }}
            >
              <RotateCw className="w-4 h-4 text-accent" />
            </div>
            <span className="text-xs font-sans font-bold text-paper-900 dark:text-paper-100">
              {step === 0 ? '0 deg' : step === 1 ? '90 deg' : '180 deg'}
            </span>
          </div>
        )}

        {isCropSlug && (
          <div className="relative w-32 h-20 bg-paper-100 dark:bg-paper-800 border border-paper-400 dark:border-paper-700 rounded flex items-center justify-center">
            <div
              className="border-2 border-dashed border-accent rounded transition-all duration-500 flex items-center justify-center"
              style={{
                width: step === 0 ? '90%' : step === 1 ? '68%' : '72%',
                height: step === 0 ? '85%' : '62%',
              }}
            >
              <Crop className="w-4 h-4 text-accent" />
            </div>
          </div>
        )}

        {isUnlockSlug && (
          <div className="flex items-center justify-center gap-2.5 w-full">
            <div className="w-10 h-10 rounded-lg bg-paper-100 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 flex items-center justify-center text-accent">
              {slug === 'protect-pdf' ? (
                step === 2 ? <Lock className="w-5 h-5" /> : <Unlock className="w-5 h-5" />
              ) : (
                step === 0 ? <Lock className="w-5 h-5" /> : <Unlock className="w-5 h-5" />
              )}
            </div>
            <span className="text-xs font-sans font-semibold text-paper-800 dark:text-paper-200">
              {slug === 'protect-pdf'
                ? step === 2
                  ? 'Encrypted locally'
                  : 'Setting password...'
                : step === 2
                ? 'Unlocked locally'
                : 'Decrypting with key...'}
            </span>
          </div>
        )}

        {isWatermarkSlug && (
          <div className="relative w-40 h-20 bg-white dark:bg-paper-800 border border-paper-400 dark:border-paper-700 rounded flex items-center justify-center">
            <span
              className="text-xs font-heading font-bold uppercase tracking-wider text-accent border border-accent px-2 py-0.5 rounded transition-all duration-300"
              style={{
                transform: 'rotate(-12deg)',
                opacity: step === 0 ? 0.35 : 0.9,
              }}
            >
              CONFIDENTIAL
            </span>
          </div>
        )}

        {isPageNumberSlug && (
          <div className="relative w-36 h-20 bg-white dark:bg-paper-800 border border-paper-400 dark:border-paper-700 rounded p-2 flex flex-col justify-between">
            <div className="w-24 h-1.5 bg-paper-300 dark:bg-paper-700 rounded" />
            <div className="w-20 h-1 bg-paper-200 dark:bg-paper-700 rounded" />
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-sans text-paper-500">Footer badge</span>
              <span className="text-[10px] font-sans font-bold text-white bg-accent px-1.5 py-0.5 rounded">
                {step === 0 ? 'Page 1' : step === 1 ? 'Page 2' : 'Page 3'}
              </span>
            </div>
          </div>
        )}

        {isImageSlug && (
          <div className="flex items-center justify-center gap-2 w-full">
            <Image className="w-5 h-5 text-accent" />
            <span className="text-xs font-sans font-bold text-paper-900 dark:text-paper-100">
              {slug === 'image-to-pdf'
                ? step === 0
                  ? 'PNG / JPG'
                  : step === 1
                  ? 'Packing pages...'
                  : '1 PDF ready'
                : step === 0
                ? 'PDF page'
                : step === 1
                ? 'Rendering...'
                : 'PNG exported'}
            </span>
          </div>
        )}

        {(isOrganizeSlug || isTextSlug) && (
          <div className="flex items-center justify-center gap-2 w-full">
            {isTextSlug ? <FileText className="w-5 h-5 text-accent" /> : <Layers className="w-5 h-5 text-accent" />}
            <span className="text-xs font-sans font-bold text-paper-900 dark:text-paper-100">
              {step === 0 ? 'Input ready' : step === 1 ? `${toolName}...` : 'Complete locally'}
            </span>
          </div>
        )}

        {/* Fallback for any other future tool */}
        {!handledCustom && (
          <div className="relative flex flex-col items-center justify-center text-center space-y-1.5">
            <div className="w-10 h-10 rounded-lg bg-paper-100 dark:bg-paper-800 border border-paper-300 dark:border-paper-700 flex items-center justify-center text-accent">
              <Stamp className="w-5 h-5" />
            </div>
            <div className="text-xs font-sans font-bold text-paper-900 dark:text-paper-100">
              {toolName}
            </div>
            <div className="flex items-center gap-1">
              {[0, 1, 2].map((s) => (
                <span
                  key={s}
                  className={`w-2 h-2 rounded-full transition-all ${
                    step === s ? 'bg-accent scale-125' : 'bg-paper-300 dark:bg-paper-700'
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        {/* Step dots */}
        <div className="absolute bottom-1 right-2 flex items-center gap-1">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`w-1.5 h-1.5 rounded-full transition-all ${
                step === i ? 'bg-accent w-3' : 'bg-paper-300 dark:bg-paper-700'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
