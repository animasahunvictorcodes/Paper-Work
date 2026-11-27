import React from 'react';
import { StampBadge } from '../components/brand/StampBadge';
import { Mascot } from '../components/brand/Mascot';
import { ShieldCheck, Lock, HardDrive, WifiOff, FileCheck } from 'lucide-react';

export const SecurityModelPage: React.FC = () => {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <StampBadge rotation={0} variant="neutral">
              Architecture &amp; Trust
            </StampBadge>
            <span className="text-xs font-mono text-paper-500">Documented: November 2026</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-paper-900 dark:text-paper-100">
            Security Model
          </h1>
          <p className="text-sm text-paper-600 dark:text-paper-400">
            A comprehensive, verifiable overview of Paper Work's client-side security architecture.
          </p>
        </div>
        <div className="shrink-0">
          <Mascot state="serious" size={72} interactive={false} showSpeech={false} />
        </div>
      </div>

      <div className="prose dark:prose-invert text-paper-800 dark:text-paper-200 text-sm leading-relaxed space-y-8">
        {/* Core Pillars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 not-prose">
          <div className="p-4 rounded-lg border border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-900/60 space-y-2">
            <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase text-accent">
              <ShieldCheck className="w-4 h-4" />
              <span>0 B Remote Egress</span>
            </div>
            <p className="text-xs text-paper-600 dark:text-paper-400">
              Your files, rendered images, extracted text, and signatures never travel across the internet.
            </p>
          </div>

          <div className="p-4 rounded-lg border border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-900/60 space-y-2">
            <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase text-accent">
              <Lock className="w-4 h-4" />
              <span>Browser Sandbox</span>
            </div>
            <p className="text-xs text-paper-600 dark:text-paper-400">
              WebAssembly and Web Workers isolate parsing memory within standard browser process boundaries.
            </p>
          </div>

          <div className="p-4 rounded-lg border border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-900/60 space-y-2">
            <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase text-accent">
              <WifiOff className="w-4 h-4" />
              <span>Air-Gapped Operation</span>
            </div>
            <p className="text-xs text-paper-600 dark:text-paper-400">
              Fully functional with Wi-Fi severed or airplane mode active thanks to versioned Service Workers.
            </p>
          </div>

          <div className="p-4 rounded-lg border border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-900/60 space-y-2">
            <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase text-accent">
              <HardDrive className="w-4 h-4" />
              <span>Isolated Local Cache</span>
            </div>
            <p className="text-xs text-paper-600 dark:text-paper-400">
              Autosaves reside exclusively in browser-isolated IndexedDB on disk, purgeable in 1 click.
            </p>
          </div>
        </div>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-mono">
            1. In-Browser WebAssembly Execution
          </h2>
          <p>
            Unlike traditional cloud PDF editors that upload sensitive files to remote servers, Paper Work executes 100% of PDF processing within your browser's local JavaScript and WebAssembly runtime. PDF parsing and vector generation run via <code className="text-xs font-mono bg-paper-200 dark:bg-paper-800 px-1 py-0.5 rounded">pdfjs-dist</code> and <code className="text-xs font-mono bg-paper-200 dark:bg-paper-800 px-1 py-0.5 rounded">pdf-lib</code>. Memory is isolated by the browser's origin sandbox and freed when the tab or document closes.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-mono">
            2. Hardware-Verifiable Zero Egress
          </h2>
          <p>
            We enforce a strict zero-egress policy verified in two complementary ways:
          </p>
          <ul className="list-disc list-inside space-y-1.5 pl-2 text-xs sm:text-sm">
            <li>
              <strong>Active Network Interceptor:</strong> The application wraps <code className="font-mono">window.fetch</code>, <code className="font-mono">XMLHttpRequest</code>, and <code className="font-mono">navigator.sendBeacon</code>. Every outgoing transmission is metered and displayed live in the editor status bar.
            </li>
            <li>
              <strong>Strict Content-Security-Policy (CSP):</strong> HTTP response headers and document meta tags enforce <code className="font-mono text-xs bg-paper-200 dark:bg-paper-800 px-1 py-0.5 rounded">connect-src 'self' blob:; object-src 'none'</code>, prohibiting any unauthorized outbound network connections at the browser engine level.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-mono">
            3. Local Storage &amp; Cryptographic Privacy
          </h2>
          <p>
            Autosaved drafts and annotations are persisted solely inside origin-restricted IndexedDB (<code className="font-mono text-xs bg-paper-200 dark:bg-paper-800 px-1 py-0.5 rounded">paperwork_editor_db</code>) on your local drive. No document binaries or signatures are written to unencrypted <code className="font-mono">localStorage</code>. When you click <strong>Clear local data</strong> in the editor, all IndexedDB stores and cached session states are wiped immediately.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-mono">
            4. Irreversible Redaction Architecture
          </h2>
          <p>
            Many digital tools merely overlay a black box over text, leaving underlying vector fonts searchable and extractable. Paper Work uses <strong>True Pixel Rasterization</strong> for redactions: pages containing redactions are rendered into an offscreen bitmap canvas, pixel coordinates are permanently overwritten with opaque black pixels, and the result is re-encoded as a flat raster image. The underlying characters and text streams no longer exist anywhere in the resulting file.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-mono">
            5. Camera Scanner &amp; Offline OCR Isolation
          </h2>
          <p>
            The Document Scanner captures frames strictly onto a hardware-accelerated local Canvas element for quadrilateral perspective correction and adaptive thresholding. No video frames or photo buffers are transmitted off-device. Similarly, Optical Character Recognition (OCR) executes entirely in a sandboxed Web Worker running WebAssembly compiled Tesseract code. OCR language models are cached directly in your browser's CacheStorage.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-mono">
            6. Client-Side ISO 32000-1 Encryption
          </h2>
          <p>
            When encrypting or password-protecting a document, Paper Work generates a standard ISO 32000-1 Revision 3 <code className="font-mono text-xs bg-paper-200 dark:bg-paper-800 px-1 py-0.5 rounded">/Encrypt</code> trailer dictionary using a client-side MD5 key schedule. The user password and granular permissions integer (<code className="font-mono text-xs bg-paper-200 dark:bg-paper-800 px-1 py-0.5 rounded">/P</code>) are computed directly in browser memory. Because no remote key escrow exists, lost passwords cannot be retrieved.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-paper-900 dark:text-paper-100 uppercase tracking-wider font-mono">
            7. Independent Verification Steps
          </h2>
          <p>
            You do not need to trust our claims; you can verify them with standard developer tooling:
          </p>
          <ol className="list-decimal list-inside space-y-1.5 pl-2 text-xs sm:text-sm">
            <li>Open Chrome DevTools or Firefox Web Developer Tools (<kbd className="font-mono text-xs bg-paper-200 dark:bg-paper-800 px-1 rounded">F12</kbd>).</li>
            <li>Switch to the <strong>Network</strong> tab.</li>
            <li>Drop any confidential PDF into the editor, annotate, sign, redact, and export.</li>
            <li>Observe that <strong>zero outbound requests</strong> carry document payloads or binary chunks.</li>
          </ol>
        </section>
      </div>
    </div>
  );
};
