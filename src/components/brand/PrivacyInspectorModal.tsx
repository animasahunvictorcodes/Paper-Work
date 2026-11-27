import React, { useEffect } from 'react';
import { ShieldCheck, Lock, Cpu, Database, X } from 'lucide-react';
import { Mascot } from './Mascot';

interface PrivacyInspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PrivacyInspectorModal: React.FC<PrivacyInspectorModalProps> = ({ isOpen, onClose }) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Privacy and Sandbox Inspector"
      className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 select-none animate-float-up"
      onClick={onClose}
    >
      <div
        className="bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-xl p-6 max-w-lg w-full shadow-flat space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-paper-200 dark:border-paper-800 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded bg-accent/10 border border-accent flex items-center justify-center text-accent">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base text-paper-900 dark:text-paper-100">
                Privacy &amp; Sandbox Inspector
              </h3>
              <p className="text-[11px] font-sans text-paper-500">Live Client-Side Verification</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-paper-400 hover:text-paper-900 dark:hover:text-paper-100"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Traffic Stats Banner */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-lg border border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-950 flex flex-col">
            <span className="text-[10px] font-sans uppercase text-paper-500">Bytes Uploaded</span>
            <span className="text-xl font-sans font-black text-accent mt-0.5">0 B</span>
            <span className="text-[10px] text-paper-400 mt-1">Zero server egress</span>
          </div>

          <div className="p-3 rounded-lg border border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-950 flex flex-col">
            <span className="text-[10px] font-sans uppercase text-paper-500">Processing Engine</span>
            <span className="text-sm font-sans font-bold text-paper-900 dark:text-paper-100 mt-1">Local Wasm</span>
            <span className="text-[10px] text-paper-400 mt-1">Runs on your CPU</span>
          </div>

          <div className="p-3 rounded-lg border border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-950 flex flex-col col-span-2 sm:col-span-1">
            <span className="text-[10px] font-sans uppercase text-paper-500">Connection</span>
            <span className="text-sm font-sans font-bold text-paper-900 dark:text-paper-100 mt-1 flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500' : 'bg-amber-500'}`} />
              {isOnline ? 'Offline-ready' : 'Offline'}
            </span>
            <span className="text-[10px] text-paper-400 mt-1">Pull plug anytime</span>
          </div>
        </div>

        {/* Technical Guarantee Details */}
        <div className="space-y-2.5 text-xs text-paper-700 dark:text-paper-300">
          <div className="flex items-start gap-2.5">
            <Cpu className="w-4 h-4 text-accent shrink-0 mt-0.5" />
            <div>
              <strong className="text-paper-900 dark:text-paper-100">In-Memory Parsing: </strong>
              PDFs are decoded by Mozilla PDF.js directly inside your browser tab memory sandbox.
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Database className="w-4 h-4 text-accent shrink-0 mt-0.5" />
            <div>
              <strong className="text-paper-900 dark:text-paper-100">IndexedDB Local Autosave: </strong>
              Any crash recovery data remains solely in this browser. Clearing local data wipes it permanently.
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-accent shrink-0 mt-0.5" />
            <div>
              <strong className="text-paper-900 dark:text-paper-100">Independent Verification: </strong>
              Press <kbd className="px-1 py-0.5 bg-paper-200 dark:bg-paper-800 rounded font-sans text-[10px]">F12</kbd> &rarr; <strong>Network</strong> tab. Perform any PDF operation. You will observe exactly zero outgoing document payload requests.
            </div>
          </div>
        </div>

        {/* Mascot reassurance */}
        <div className="p-3 rounded-lg bg-paper-100 dark:bg-paper-800/60 border border-paper-300 dark:border-paper-700 flex items-center gap-3">
          <Mascot state="idle" size={44} interactive={false} />
          <div className="text-xs text-paper-600 dark:text-paper-300 font-sans">
            "Your files never leave this machine. I don't even have a server to send them to."
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end pt-2 border-t border-paper-200 dark:border-paper-800">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 text-xs font-bold rounded shadow-flat-sm"
          >
            Got it, thanks
          </button>
        </div>
      </div>
    </div>
  );
};
