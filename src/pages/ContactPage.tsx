import React from 'react';
import { StampBadge } from '../components/brand/StampBadge';
import { Mascot } from '../components/brand/Mascot';
import { Mail, MessageSquare } from 'lucide-react';

export const ContactPage: React.FC = () => {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <StampBadge rotation={-2} variant="accent">
              Get in touch
            </StampBadge>
            <span className="text-xs font-sans text-paper-500">Contact</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-paper-900 dark:text-paper-100">
            Got feedback or found a bug?
          </h1>
          <p className="text-base sm:text-lg text-paper-600 dark:text-paper-400 leading-relaxed">
            We read every message. No automated phone menus or bot trees.
          </p>
        </div>
        <div className="shrink-0">
          <Mascot state="wave" size={80} />
        </div>
      </div>

      <div className="p-8 rounded-lg border-2 border-paper-300 dark:border-paper-800 bg-paper-100 dark:bg-paper-900 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded bg-white dark:bg-paper-800 flex items-center justify-center border border-paper-300 dark:border-paper-700">
            <Mail className="w-5 h-5 text-accent" />
          </div>
          <div>
            <h2 className="font-bold text-base text-paper-900 dark:text-paper-100">Direct Email</h2>
            <p className="text-xs text-paper-500">Send questions, feature requests, or bug reports.</p>
          </div>
        </div>

        <div className="pt-2">
          <a
            href="mailto:support@paperwork.internal"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 font-sans text-sm font-bold rounded shadow-flat-sm hover:opacity-90 transition-opacity"
          >
            <span>support@paperwork.internal</span>
          </a>
        </div>

        <p className="text-xs text-paper-500 pt-2 leading-relaxed">
          Please note: because we do not have a server or access to your documents, we cannot see, recover, or debug specific files unless you choose to send an anonymized sample.
        </p>
      </div>
    </div>
  );
};
