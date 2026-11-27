import React from 'react';
import { StampBadge } from '../components/brand/StampBadge';
import { Mascot } from '../components/brand/Mascot';

export const TermsPage: React.FC = () => {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <StampBadge rotation={0} variant="neutral">
              Legal Terms
            </StampBadge>
            <span className="text-xs font-sans text-paper-500">Effective Date: November 2026</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-paper-900 dark:text-paper-100">
            Terms of Use
          </h1>
          <p className="text-sm text-paper-600 dark:text-paper-400">
            Please review these terms before using the Paper Work browser application.
          </p>
        </div>
        <div className="shrink-0">
          <Mascot state="serious" size={72} interactive={false} showSpeech={false} />
        </div>
      </div>

      <div className="prose dark:prose-invert text-paper-800 dark:text-paper-200 text-sm leading-relaxed space-y-6">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-sans">
            1. Provision of Service
          </h2>
          <p>
            Paper Work provides client-side document processing utilities delivered via static web technology. The software is provided "as is" and "as available", without warranty of any kind, express or implied.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-sans">
            2. User Responsibility & Compliance
          </h2>
          <p>
            You are solely responsible for ensuring you have all legal rights, licenses, and authorizations to view, modify, sign, redact, or reproduce any document processed through Paper Work. You agree not to use the application to violate intellectual property rights, security protections, or applicable laws.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-sans">
            3. Limitation of Liability
          </h2>
          <p>
            Because all file manipulation occurs solely on your client device under your direct control, Paper Work, its creators, and contributors shall not be liable for any direct, indirect, incidental, special, consequential, or exemplary damages, including but not limited to loss of data, document corruption, or business interruption.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-sans">
            4. Modifications
          </h2>
          <p>
            We may update these terms periodically. Continued use of the website following any changes constitutes acceptance of the modified terms.
          </p>
        </section>
      </div>
    </div>
  );
};
