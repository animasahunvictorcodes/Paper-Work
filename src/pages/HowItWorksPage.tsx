import React from 'react';
import { Link } from 'react-router-dom';
import { StampBadge } from '../components/brand/StampBadge';
import { Mascot } from '../components/brand/Mascot';
import { ShieldCheck, Cpu, HardDrive, WifiOff, ArrowRight, ArrowRightCircle } from 'lucide-react';

export const HowItWorksPage: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-14">
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <StampBadge rotation={-2} variant="accent">
            Architecture
          </StampBadge>
          <span className="text-xs font-sans text-paper-500">How It Works</span>
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-paper-900 dark:text-paper-100">
          How in-browser PDF processing works.
        </h1>
        <p className="text-base sm:text-lg text-paper-600 dark:text-paper-400 leading-relaxed">
          Most online PDF converters take your file, upload it to an undisclosed cloud server, process it there, and make you download the result. Paper Work is completely different.
        </p>
      </div>

      {/* 3 Steps Guided by Clip with Arrows */}
      <div className="p-6 sm:p-8 rounded-xl border-2 border-paper-300 dark:border-paper-800 bg-paper-100 dark:bg-paper-900/60 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-paper-300 dark:border-paper-800 pb-4">
          <div className="flex items-center gap-3">
            <Mascot state="working" size={60} interactive={false} />
            <div>
              <span className="text-xs font-heading font-bold uppercase tracking-wider text-accent">
                Clip's 3-Step Flow
              </span>
              <h2 className="text-lg font-black text-paper-900 dark:text-paper-100">
                From your desktop to exported PDF with zero server hops
              </h2>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
          {/* Step 1 */}
          <div className="p-5 rounded-lg bg-white dark:bg-paper-950 border border-paper-300 dark:border-paper-800 space-y-2 relative">
            <div className="flex items-center justify-between">
              <span className="font-sans text-xl font-black text-accent">01</span>
              <span className="text-[10px] font-sans text-paper-400 uppercase">Input</span>
            </div>
            <h3 className="font-bold text-sm text-paper-900 dark:text-paper-100">
              Read locally into memory
            </h3>
            <p className="text-xs text-paper-600 dark:text-paper-400 leading-relaxed">
              When you drop a file, your browser loads the binary bytes into local RAM. No packet ever leaves your network interface.
            </p>
          </div>

          {/* Step 2 */}
          <div className="p-5 rounded-lg bg-white dark:bg-paper-950 border border-paper-300 dark:border-paper-800 space-y-2 relative">
            <div className="flex items-center justify-between">
              <span className="font-sans text-xl font-black text-accent">02</span>
              <span className="text-[10px] font-sans text-paper-400 uppercase">Processing</span>
            </div>
            <h3 className="font-bold text-sm text-paper-900 dark:text-paper-100">
              Browser CPU &amp; WebAssembly
            </h3>
            <p className="text-xs text-paper-600 dark:text-paper-400 leading-relaxed">
              PDF parsing, visual rendering, rasterization, and compression run purely via client-side code on your device.
            </p>
          </div>

          {/* Step 3 */}
          <div className="p-5 rounded-lg bg-white dark:bg-paper-950 border border-paper-300 dark:border-paper-800 space-y-2 relative">
            <div className="flex items-center justify-between">
              <span className="font-sans text-xl font-black text-accent">03</span>
              <span className="text-[10px] font-sans text-paper-400 uppercase">Output</span>
            </div>
            <h3 className="font-bold text-sm text-paper-900 dark:text-paper-100">
              Instant Save &amp; Download
            </h3>
            <p className="text-xs text-paper-600 dark:text-paper-400 leading-relaxed">
              Export builds a clean PDF blob in memory and saves it directly to your downloads folder. Done in milliseconds.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
        <div className="p-6 rounded-lg border-2 border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-950 space-y-3">
          <div className="w-10 h-10 rounded bg-paper-100 dark:bg-paper-800 flex items-center justify-center">
            <Cpu className="w-5 h-5 text-accent" />
          </div>
          <h2 className="font-bold text-lg text-paper-900 dark:text-paper-100">
            Local CPU & WebAssembly
          </h2>
          <p className="text-xs sm:text-sm text-paper-600 dark:text-paper-400 leading-relaxed">
            When you open a PDF, your browser's JavaScript and WebAssembly runtime reads the file into memory. Page parsing, rendering, text overlay, and compression calculations execute directly on your computer's CPU.
          </p>
        </div>

        <div className="p-6 rounded-lg border-2 border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-950 space-y-3">
          <div className="w-10 h-10 rounded bg-paper-100 dark:bg-paper-800 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-accent" />
          </div>
          <h2 className="font-bold text-lg text-paper-900 dark:text-paper-100">
            Zero Network Transfer
          </h2>
          <p className="text-xs sm:text-sm text-paper-600 dark:text-paper-400 leading-relaxed">
            Because our static web assets (HTML, CSS, JS) are loaded once and cached by your browser, no subsequent requests transmit document content. Open your browser Developer Tools Network tab to inspect all requests for yourself.
          </p>
        </div>

        <div className="p-6 rounded-lg border-2 border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-950 space-y-3">
          <div className="w-10 h-10 rounded bg-paper-100 dark:bg-paper-800 flex items-center justify-center">
            <HardDrive className="w-5 h-5 text-accent" />
          </div>
          <h2 className="font-bold text-lg text-paper-900 dark:text-paper-100">
            Local Storage & Autosave
          </h2>
          <p className="text-xs sm:text-sm text-paper-600 dark:text-paper-400 leading-relaxed">
            If you close your browser or navigate away, your working drafts are saved to your local browser database (IndexedDB). They are never synced to any remote server or third-party cloud.
          </p>
        </div>

        <div className="p-6 rounded-lg border-2 border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-950 space-y-3">
          <div className="w-10 h-10 rounded bg-paper-100 dark:bg-paper-800 flex items-center justify-center">
            <WifiOff className="w-5 h-5 text-accent" />
          </div>
          <h2 className="font-bold text-lg text-paper-900 dark:text-paper-100">
            Offline PWA Support
          </h2>
          <p className="text-xs sm:text-sm text-paper-600 dark:text-paper-400 leading-relaxed">
            With our Progressive Web App (PWA) service worker, Paper Work works even when you are disconnected from the internet. You can bookmark it and edit sensitive documents on an airplane.
          </p>
        </div>
      </div>

      <div className="p-6 rounded-lg bg-paper-100 dark:bg-paper-900 border border-paper-300 dark:border-paper-800 space-y-3">
        <h3 className="font-bold text-base text-paper-900 dark:text-paper-100">
          Why this matters for sensitive paperwork:
        </h3>
        <p className="text-xs sm:text-sm text-paper-700 dark:text-paper-300 leading-relaxed">
          Most organizations forbid employees from uploading tax returns, patient health records, legal contracts, or trade secrets to random online conversion sites. With Paper Work, compliance is guaranteed by physical architecture: there is simply no server to receive or leak the data.
        </p>
      </div>

      <div className="pt-4 text-center">
        <Link
          to="/editor"
          className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-white bg-accent hover:bg-accent-hover rounded shadow-flat-sm"
        >
          <span>Try the editor in your browser</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
};
