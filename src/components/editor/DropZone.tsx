import React, { useState, useRef, useEffect } from 'react';
import { Mascot } from '../brand/Mascot';
import { StampBadge } from '../brand/StampBadge';
import { ShieldCheck, Upload, Trash2, RotateCcw, Sparkles, Image as ImageIcon, AlertCircle, Camera } from 'lucide-react';
import { SavedSession } from '../../services/autosave';

interface DropZoneProps {
  onFilesSelected: (files: FileList) => void;
  savedSession: SavedSession | null;
  onRestoreSession: () => void;
  onClearSession: () => void;
  onClearAllData: () => void;
  onOpenSample?: () => void;
  onStartFromImages?: () => void;
}

export const DropZone: React.FC<DropZoneProps> = ({
  onFilesSelected,
  savedSession,
  onRestoreSession,
  onClearSession,
  onClearAllData,
  onOpenSample,
  onStartFromImages,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const mq = window.matchMedia('(pointer: coarse)');
      setIsTouchDevice(mq.matches);
      const handler = (e: MediaQueryListEvent) => setIsTouchDevice(e.matches);
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
  }, []);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  const hasRestorable = Boolean(savedSession);

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-10 max-w-4xl mx-auto w-full select-none">
      {/* Hidden file inputs */}
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onFilesSelected(e.target.files);
          }
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif,image/bmp"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onFilesSelected(e.target.files);
          }
        }}
      />

      {/* Restore session banner: Exactly ONE primary button */}
      {savedSession && (
        <div className="w-full min-w-0 mb-6 p-4 rounded-xl bg-paper-100 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 shadow-flat-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 animate-float-up overflow-hidden">
          <div className="flex items-start sm:items-center gap-2.5 text-sm text-paper-900 dark:text-paper-100 min-w-0 flex-1">
            <RotateCcw className="w-4 h-4 text-accent shrink-0 mt-0.5 sm:mt-0" />
            <span className="min-w-0 break-words">
              Restore unsaved session:{' '}
              <strong className="font-sans break-all">{savedSession.fileName}</strong>{' '}
              <span className="whitespace-nowrap">({savedSession.pages.length} pages)</span>
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            {confirmDiscard ? (
              <div className="flex items-center gap-1.5 bg-red-50 dark:bg-red-950/60 p-1.5 rounded-lg border border-red-300 dark:border-red-800 text-xs font-sans">
                <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                <span className="text-red-700 dark:text-red-300 font-medium">Delete the saved session? This can't be undone.</span>
                <button
                  onClick={() => {
                    setConfirmDiscard(false);
                    onClearSession();
                  }}
                  className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white font-bold rounded text-[11px]"
                >
                  Yes, delete
                </button>
                <button
                  onClick={() => setConfirmDiscard(false)}
                  className="px-2 py-1 text-paper-600 hover:text-paper-900 dark:text-paper-300 text-[11px]"
                >
                  Keep
                </button>
              </div>
            ) : (
              <>
                {/* Primary Button: Restore Session */}
                <button
                  onClick={onRestoreSession}
                  className="px-4 py-2 bg-accent hover:bg-accent-hover text-white text-xs font-bold rounded-lg shadow-flat-sm active:translate-x-0.5 active:translate-y-0.5 transition-all focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Restore session
                </button>
                {/* Discard with confirmation */}
                <button
                  onClick={() => setConfirmDiscard(true)}
                  className="px-3 py-1.5 text-xs font-sans text-paper-600 hover:text-red-600 dark:text-paper-400 dark:hover:text-red-400 transition-colors"
                >
                  Discard
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Main Drag-Drop Box */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`w-full max-w-2xl p-8 sm:p-14 rounded-2xl border-[3px] border-dashed transition-all flex flex-col items-center text-center ${
          isDragOver
            ? 'border-accent bg-accent/5 dark:bg-accent/10 scale-[1.01] shadow-flat'
            : 'border-paper-400 dark:border-paper-700 hover:border-paper-900 dark:hover:border-paper-400 bg-paper-100/60 dark:bg-paper-900/60'
        }`}
      >
        {/* Mascot Clip (idle state) */}
        <div className="mb-4">
          <Mascot state={isDragOver ? 'surprised' : 'idle'} size={88} />
        </div>

        {/* Heading: "Open a PDF." on touch devices, "Drop a PDF here." on desktop */}
        <h2 className="text-2xl sm:text-3xl font-black text-paper-900 dark:text-paper-100 tracking-tight mb-6">
          {isTouchDevice ? 'Open a PDF.' : 'Drop a PDF here.'}
        </h2>

        {/* Action Buttons: Exactly ONE primary button */}
        <div className="flex flex-wrap items-center justify-center gap-3 mb-4">
          <button
            type="button"
            onClick={() => pdfInputRef.current?.click()}
            className={
              hasRestorable
                ? 'inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 text-paper-900 dark:text-paper-100 font-semibold text-sm border border-paper-400 dark:border-paper-700 transition-colors focus-visible:ring-2 focus-visible:ring-accent'
                : 'inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-accent hover:bg-accent-hover text-white font-bold text-sm shadow-flat active:translate-x-0.5 active:translate-y-0.5 transition-all focus-visible:ring-2 focus-visible:ring-accent'
            }
          >
            <Upload className="w-4 h-4" />
            <span>Choose PDF</span>
          </button>

          {onOpenSample && (
            <button
              type="button"
              onClick={onOpenSample}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 text-paper-900 dark:text-paper-100 font-semibold text-sm border border-paper-400 dark:border-paper-700 transition-colors focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Sparkles className="w-4 h-4 text-paper-500" />
              <span>Try a sample</span>
            </button>
          )}
        </div>

        {/* Camera Scan & Images Links */}
        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 mb-8">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('open-document-scanner'))}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-2 text-xs font-sans font-bold text-accent hover:underline decoration-dotted transition-colors"
          >
            <Camera className="w-3.5 h-3.5 text-accent" />
            <span>Scan with camera</span>
          </button>
          <span className="text-paper-400 dark:text-paper-600 font-sans text-xs hidden sm:inline">•</span>
          <button
            type="button"
            onClick={() => {
              if (onStartFromImages) {
                onStartFromImages();
              } else {
                imageInputRef.current?.click();
              }
            }}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-2 text-xs font-sans font-bold text-paper-700 dark:text-paper-300 hover:text-accent hover:underline decoration-dotted transition-colors"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Start from images (PNG, JPG, WebP)</span>
          </button>
        </div>

        {/* The 3 Signature Badges */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <StampBadge rotation={-2} variant="accent">
            Stays on your device
          </StampBadge>
          <StampBadge rotation={1} variant="neutral">
            No account
          </StampBadge>
          <StampBadge rotation={-1} variant="accent">
            Works offline
          </StampBadge>
        </div>
      </div>

      {/* Single Footer Line */}
      <div className="mt-8 flex flex-col sm:flex-row items-center justify-between w-full max-w-2xl text-xs font-sans text-paper-600 dark:text-paper-400 gap-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>Your files stay in your browser. We never see them.</span>
        </div>

        <button
          onClick={onClearAllData}
          className="min-h-[44px] sm:min-h-[32px] flex items-center gap-1.5 px-2 text-paper-500 hover:text-red-600 transition-colors"
          title="Clear all saved documents and local data"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear local data</span>
        </button>
      </div>
    </div>
  );
};
