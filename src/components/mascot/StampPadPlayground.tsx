import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Stamp, Trash2, ArrowRight, Sparkles } from 'lucide-react';
import { sounds } from '../../services/soundEffects';
import { useMascot, MascotExpression } from '../../context/MascotContext';

export type StampType = 'DONE' | 'APPROVED' | 'DRAFT' | 'NOPE';

interface PlacedStamp {
  id: string;
  type: StampType;
  x: number;
  y: number;
  rotation: number;
}

const STAMP_CONFIGS: Record<
  StampType,
  { label: string; borderClass: string; textClass: string; bgClass: string; exp: MascotExpression; speech: string }
> = {
  DONE: {
    label: 'DONE',
    borderClass: 'border-emerald-600 dark:border-emerald-400',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    bgClass: 'bg-emerald-50/90 dark:bg-emerald-950/80',
    exp: 'delighted',
    speech: 'Stamped and done!',
  },
  APPROVED: {
    label: 'APPROVED',
    borderClass: 'border-accent',
    textClass: 'text-accent',
    bgClass: 'bg-accent/10 dark:bg-accent/20',
    exp: 'proud',
    speech: 'Certified authentic.',
  },
  DRAFT: {
    label: 'DRAFT',
    borderClass: 'border-sky-600 dark:border-sky-400',
    textClass: 'text-sky-700 dark:text-sky-300',
    bgClass: 'bg-sky-50/90 dark:bg-sky-950/80',
    exp: 'curious',
    speech: 'Still in progress?',
  },
  NOPE: {
    label: 'NOPE',
    borderClass: 'border-red-600 dark:border-red-400',
    textClass: 'text-red-700 dark:text-red-300',
    bgClass: 'bg-red-50/90 dark:bg-red-950/80',
    exp: 'surprised',
    speech: 'Categorically rejected.',
  },
};

export const StampPadPlayground: React.FC = () => {
  const { emit } = useMascot();
  const [selectedStamp, setSelectedStamp] = useState<StampType>('APPROVED');
  const [placedStamps, setPlacedStamps] = useState<PlacedStamp[]>([]);
  const sheetRef = useRef<HTMLDivElement>(null);

  const handleSheetClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (placedStamps.length >= 20) {
      sounds.playPop();
      emit('stamp_limit', {
        expression: 'confused',
        speech: 'Max 20 stamps! Hit Clear to reset.',
        priority: 'hint',
        duration: 2500,
      });
      return;
    }

    if (!sheetRef.current) return;
    const rect = sheetRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Slight random rotation between -3 and +3 degrees
    const rotation = (Math.random() * 6 - 3);

    const newStamp: PlacedStamp = {
      id: `${Date.now()}-${Math.random()}`,
      type: selectedStamp,
      x,
      y,
      rotation,
    };

    setPlacedStamps((prev) => [...prev, newStamp]);
    sounds.playStamp();

    const config = STAMP_CONFIGS[selectedStamp];
    emit('stamp_placed', {
      expression: config.exp,
      speech: config.speech,
      priority: 'hint',
      duration: 2500,
    });
  };

  const handleClear = () => {
    setPlacedStamps([]);
    sounds.playPop();
    emit('stamp_clear', {
      expression: 'happy',
      speech: 'Fresh blank sheet ready.',
      priority: 'ambient',
      duration: 2000,
    });
  };

  return (
    <div className="w-full flex flex-col items-center gap-6 select-none">
      {/* Stamp Pad Control Selector */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {(Object.keys(STAMP_CONFIGS) as StampType[]).map((type) => {
          const cfg = STAMP_CONFIGS[type];
          const isSelected = selectedStamp === type;

          return (
            <button
              key={type}
              onClick={() => {
                setSelectedStamp(type);
                sounds.playPop();
              }}
              className={`min-h-[44px] px-4 py-2 inline-flex items-center justify-center rounded-lg font-sans font-black text-xs uppercase tracking-wider border-2 transition-all cursor-pointer ${
                cfg.borderClass
              } ${cfg.textClass} ${cfg.bgClass} ${
                isSelected
                  ? 'ring-2 ring-accent scale-105 shadow-flat-sm'
                  : 'opacity-70 hover:opacity-100 hover:scale-102'
              }`}
            >
              {type}
            </button>
          );
        })}

        <button
          onClick={handleClear}
          disabled={placedStamps.length === 0}
          className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-sans font-bold border-2 border-paper-300 dark:border-paper-700 bg-paper-100 dark:bg-paper-800 text-paper-700 dark:text-paper-300 hover:bg-paper-200 dark:hover:bg-paper-700 disabled:opacity-40 transition-colors"
          title="Clear all stamps"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear ({placedStamps.length}/20)</span>
        </button>

        <Link
          to="/watermark-pdf"
          className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-sans font-bold bg-accent text-white hover:bg-accent-hover transition-colors shadow-xs"
        >
          <span>Try it for real</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Interactive Sheet of Paper */}
      <div
        ref={sheetRef}
        onClick={handleSheetClick}
        className="relative w-full max-w-lg h-72 bg-white dark:bg-paper-900 border-2 border-paper-300 dark:border-paper-700 rounded-xl shadow-flat-sm overflow-hidden cursor-crosshair p-6 transition-colors"
        title="Click anywhere to thump a stamp"
      >
        {/* Subtle lined paper styling */}
        <div className="absolute inset-0 pointer-events-none opacity-5 bg-[repeating-linear-gradient(0deg,transparent,transparent_23px,#000_24px)] dark:bg-[repeating-linear-gradient(0deg,transparent,transparent_23px,#fff_24px)]" />

        {/* Mock Document Header */}
        <div className="space-y-3 pointer-events-none opacity-40">
          <div className="flex items-center justify-between border-b border-paper-300 dark:border-paper-700 pb-2">
            <span className="text-[10px] font-heading font-bold uppercase tracking-wider text-paper-800 dark:text-paper-200">
              SAMPLE MEMO &bull; CONFIDENTIAL
            </span>
            <span className="text-[9px] font-sans text-paper-500">PAGE 1 OF 1</span>
          </div>
          <div className="space-y-2 pt-2">
            <div className="w-3/4 h-2 bg-paper-300 dark:bg-paper-700 rounded" />
            <div className="w-full h-2 bg-paper-200 dark:bg-paper-800 rounded" />
            <div className="w-5/6 h-2 bg-paper-200 dark:bg-paper-800 rounded" />
            <div className="w-2/3 h-2 bg-paper-200 dark:bg-paper-800 rounded" />
          </div>
        </div>

        {/* Prompt hint */}
        {placedStamps.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="px-4 py-2 rounded-lg bg-paper-100/90 dark:bg-paper-800/90 border border-paper-300 dark:border-paper-700 text-xs font-sans text-paper-600 dark:text-paper-400 text-center">
              Click anywhere on this sheet to thump a stamp!
            </div>
          </div>
        )}

        {/* Placed Stamps */}
        {placedStamps.map((stamp) => {
          const cfg = STAMP_CONFIGS[stamp.type];

          return (
            <div
              key={stamp.id}
              className={`absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none px-3.5 py-1.5 rounded-md border-2 font-sans font-black text-xs tracking-wider shadow-sm stamp-thump-animation ${cfg.borderClass} ${cfg.textClass} ${cfg.bgClass}`}
              style={{
                left: `${stamp.x}px`,
                top: `${stamp.y}px`,
                transform: `translate(-50%, -50%) rotate(${stamp.rotation}deg)`,
              }}
            >
              {stamp.type}
            </div>
          );
        })}
      </div>
    </div>
  );
};
