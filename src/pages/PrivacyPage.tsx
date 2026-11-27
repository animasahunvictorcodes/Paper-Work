import React from 'react';
import { StampBadge } from '../components/brand/StampBadge';
import { Mascot } from '../components/brand/Mascot';

export const PrivacyPage: React.FC = () => {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <StampBadge rotation={0} variant="neutral">
              Legal & Privacy
            </StampBadge>
            <span className="text-xs font-sans text-paper-500">Effective Date: November 2026</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-paper-900 dark:text-paper-100">
            Privacy Policy
          </h1>
          <p className="text-sm text-paper-600 dark:text-paper-400">
            This document outlines how Paper Work processes documents, protects privacy, and manages local browser storage.
          </p>
        </div>
        <div className="shrink-0">
          <Mascot state="serious" size={72} interactive={false} showSpeech={false} />
        </div>
      </div>

      <div className="prose dark:prose-invert text-paper-800 dark:text-paper-200 text-sm leading-relaxed space-y-6">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-sans">
            1. 100% Client-Side Processing Architecture
          </h2>
          <p>
            Paper Work does not upload, transmit, or store your documents, images, scans, or text on any remote server. All document parsing, rendering, text editing, drawing, AcroForm generation, Bates stamping, compression, and visual redaction execute strictly on your device inside your web browser using WebAssembly, Web Workers, and local JavaScript. No document content, file names, or rendered pixels are ever sent over the network.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-sans">
            2. Camera Scanner & Optical Character Recognition (OCR)
          </h2>
          <p>
            When utilizing the Document Scanner or OCR features:
          </p>
          <ul className="list-disc list-inside space-y-1 pl-2">
            <li><strong>Camera Stream:</strong> The video feed is used solely within a local HTML5 Canvas element to perform perspective edge detection and capture. The camera stream is never recorded, transmitted, or accessible to external servers.</li>
            <li><strong>OCR Engine:</strong> Optical text recognition executes 100% on-device using a local Web Worker and WebAssembly core. OCR language training models are cached locally in your browser and run fully offline.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-sans">
            3. User Accounts & Registration
          </h2>
          <p>
            Paper Work operates without user accounts, sign-ins, or registration. We collect zero names, email addresses, phone numbers, payment details, or credentials.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-sans">
            4. Local Browser Storage & 7-Day Auto-Purge
          </h2>
          <p>
            To support offline operation, autosave protection, and optional recent history, Paper Work uses local client-side storage mechanisms:
          </p>
          <ul className="list-disc list-inside space-y-1 pl-2">
            <li><strong>Recent Files & Version History:</strong> Disabled by default. If enabled by user preference, metadata is stored locally in IndexedDB with an automatic 7-day auto-purge policy. A one-click purge button is available to wipe all records instantly.</li>
            <li><strong>LocalStorage:</strong> Stores user interface preferences (theme, language selection, OCR preferences).</li>
            <li><strong>Clip Companion Local Memory:</strong> Stores Clip's proactivity setting (<code className="font-sans font-semibold">Quiet</code>, <code className="font-sans font-semibold">Balanced</code>, or <code className="font-sans font-semibold">Lively</code>), Hush state, edge placement, and local counters of which tips or remarks were already shown on this device so Clip avoids repeating itself. Zero Clip interactions are ever logged to analytics or sent over the network, and you can erase everything anytime using <code className="font-sans font-semibold">Reset Clip&apos;s memory</code> in the Clip menu or Settings.</li>
            <li><strong>Web Share Target:</strong> Files received via mobile share sheets are cached in the browser's local CacheStorage and deleted immediately once loaded into the editor.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-sans">
            5. PDF Encryption & Password Security
          </h2>
          <p>
            Document encryption adheres to standard ISO 32000-1 specifications. Encryption and decryption occur entirely within client memory. Because Paper Work has no backend servers or database, there is no master key, recovery backdoor, or bypass mechanism if a user forgets their password.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-sans">
            6. Analytics & External Network Requests
          </h2>
          <p>
            Paper Work does not include third-party advertising trackers, social widgets, or cross-site tracking cookies. The application is secured by a strict Content Security Policy (CSP) that blocks unauthorized external network egress.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-sans">
            7. Contact & Source Code Audit
          </h2>
          <p>
            For privacy inquiries or technical verification, review our open-source codebase or contact privacy@paperwork.app.
          </p>
        </section>
      </div>
    </div>
  );
};
