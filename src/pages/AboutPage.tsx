import React from 'react';
import { Link } from 'react-router-dom';
import { Mascot } from '../components/brand/Mascot';
import { StampBadge } from '../components/brand/StampBadge';
import { ArrowRight } from 'lucide-react';

export const AboutPage: React.FC = () => {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <StampBadge rotation={-2} variant="accent">
            Story
          </StampBadge>
          <span className="text-xs font-mono text-paper-500">About Paper Work</span>
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-paper-900 dark:text-paper-100">
          We built this because PDFs are annoying enough already.
        </h1>
      </div>

      <div className="prose dark:prose-invert text-paper-700 dark:text-paper-300 space-y-5 text-sm sm:text-base leading-relaxed">
        <p>
          It should not take three separate subscriptions, a 200MB desktop installer, and six email confirmations just to delete page 4 of a scanned lease and sign your name on page 7.
        </p>

        <p>
          Even worse, almost every modern "free" PDF website wants you to upload confidential tax records, bank statements, and medical forms to their servers. Then they hit you with a paywall right before the download button, or stamp a massive watermark across your contract.
        </p>

        <p>
          Paper Work was created as the exact opposite of that nonsense:
        </p>

        <ul className="space-y-2 list-disc list-inside font-medium text-paper-900 dark:text-paper-100">
          <li>Everything runs in your browser using modern WebAssembly and JavaScript.</li>
          <li>Files never leave your machine. There is no cloud backend to breach or subpoena.</li>
          <li>One unified studio: organize, sign, redact, and export without bouncing between tabs.</li>
          <li>No accounts, no watermarks, no daily limits, no trackers.</li>
        </ul>

        <div className="p-6 rounded-lg border-2 border-paper-300 dark:border-paper-800 bg-paper-100 dark:bg-paper-900 flex items-center gap-6 my-8">
          <Mascot state="wave" size={68} />
          <div>
            <h3 className="font-bold text-base text-paper-900 dark:text-paper-100">Meet Clip</h3>
            <p className="text-xs text-paper-600 dark:text-paper-400 mt-1">
              Our quiet mascot. A flat sheet of paper with a folded corner who just wants your paperwork organized and off your desk.
            </p>
          </div>
        </div>

        <p>
          We do not claim to be a "disruptive AI-powered productivity paradigm." We just make solid document tools that work cleanly and mind their own business.
        </p>
      </div>

      <div className="pt-6">
        <Link
          to="/editor"
          className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-white bg-accent hover:bg-accent-hover rounded shadow-flat-sm"
        >
          <span>Open the editor</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
};
