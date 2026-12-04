import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { StampBadge } from '../components/brand/StampBadge';
import { Mascot } from '../components/brand/Mascot';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { updateClipSituation } from '../clip/situationStore';

export const FaqPage: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [clipState, setClipState] = useState<'thinking' | 'happy'>('thinking');

  const faqs = [
    {
      q: 'Is Paper Work completely free to use?',
      a: 'Yes. Every tool (merging, signing, redacting, compression, OCR, and text overlays) is 100% free with no trial periods or watermarks.',
    },
    {
      q: 'Do my files ever touch your servers?',
      a: 'No. Paper Work operates entirely inside your web browser. There is no backend server receiving or storing your documents.',
    },
    {
      q: 'Can I use Paper Work while offline?',
      a: 'Yes. Paper Work is a PWA that caches all necessary application code locally in your browser. You can turn on Airplane Mode and use every feature.',
    },
    {
      q: 'How do the Document Scanner and OCR work?',
      a: 'The camera scanner uses local HTML5 Canvas edge detection and perspective rectification entirely inside your browser. Optical Character Recognition (OCR) is powered by a self-hosted WebAssembly engine inside a background Web Worker, extracting selectable text without sending a single byte over the internet.',
    },
    {
      q: 'Can I password protect or encrypt my PDF?',
      a: 'Yes. Paper Work applies standard ISO 32000-1 Revision 3 encryption directly in client memory. You can set a document password and enforce granular permissions (disabling printing, text copying, or modifications). Because there is no central server, there is no backdoor, so be sure to remember your password.',
    },
    {
      q: 'How does PWA installation and mobile file sharing work?',
      a: 'Paper Work is an installable Progressive Web App (PWA) requiring HTTPS. On Android Chrome, the installed app supports the Web Share Target API Level 2: tap "Share" on any PDF or images in your files app or mail client to send them directly into Paper Work without downloading first. On iPhone, iOS Safari does not support Web Share Target; simply use the prominent "Open PDF" button to select files from the Files app. Note that on iOS, installed Home Screen web apps maintain separate storage from Safari browser tabs.',
    },
    {
      q: 'Why does Web Share Target require the installed app over HTTPS?',
      a: 'Web Share Target Level 2 is an operating system integration provided by Chromium for installed PWAs running in standalone mode over valid HTTPS. It is not available on non-secure LAN HTTP addresses or uninstalled browser tabs. If you update the application, Android may occasionally require reinstalling the app to refresh OS intent filters.',
    },
    {
      q: 'What languages does Paper Work support?',
      a: 'Paper Work supports 10 languages: English, Spanish, French, German, Portuguese, Italian, Dutch, Japanese, Simplified Chinese, and Arabic (with complete right-to-left RTL layout support). You can switch languages at any time using the language selector in the footer.',
    },
    {
      q: 'What is the maximum PDF file size and page count supported?',
      a: 'Paper Work is battle-tested for very large documents. On desktop computers, documents up to 1,500 pages and 100MB are supported smoothly with virtualized rendering and bounded memory caches. On mobile devices (iOS Safari and Android Chrome), we recommend documents up to 300 pages and 30MB due to device RAM limits. When opening large documents, Paper Work automatically activates Large Document Mode to keep scrolling fast and prevent memory pressure.',
    },
    {
      q: 'What happens in Large Document Mode?',
      a: 'When a document exceeds 300 pages (or 100 pages on mobile), Paper Work switches to a lightweight profile: single-page canvas view, virtualized thumbnail list rendering only visible items, prioritized rendering queue, and strict byte-bounded memory caching with automatic garbage collection.',
    },
    {
      q: 'How does true redaction differ from blacking out text?',
      a: 'Standard tools often just draw a black rectangle on top of selectable text, leaving the underlying words extractable. Paper Work rasterizes redacted pages to flat images so the underlying text is permanently destroyed.',
    },
    {
      q: 'Will my signatures be stored or transmitted?',
      a: 'Signatures exist only in your browser tab’s temporary memory during your active session. They are never transmitted over any network.',
    },
    {
      q: 'Can I edit scanned documents?',
      a: 'You can annotate, redact, and add new text overlays on top of scanned pages. Because scanned PDFs are images, editing original underlying text directly requires our whiteout overlay mode.',
    },
    {
      q: 'What happens if my browser crashes while working?',
      a: 'Paper Work automatically autosaves your current draft to IndexedDB every few seconds. When you reopen the site, you will be prompted to restore your previous session.',
    },
  ];

  const handleToggle = (idx: number) => {
    if (openIndex === idx) {
      setOpenIndex(null);
      setClipState('happy');
      updateClipSituation({ faqItemOpen: false, lastFaqClosedAt: Date.now() });
    } else {
      setOpenIndex(idx);
      setClipState('thinking');
      updateClipSituation({ faqItemOpen: true });
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <StampBadge rotation={-2} variant="accent">
              FAQ
            </StampBadge>
            <span className="text-xs font-sans text-paper-500">Answers</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-paper-900 dark:text-paper-100">
            Frequently Asked Questions.
          </h1>
          <p className="text-base sm:text-lg text-paper-600 dark:text-paper-400 leading-relaxed">
            Clear, dry facts about how Paper Work works, privacy guarantees, and supported capabilities.
          </p>
        </div>
        <div className="shrink-0 flex flex-col items-center">
          <Mascot state={clipState} size={76} />
          <span className="text-[10px] font-sans text-paper-400 mt-1">
            {clipState === 'thinking' ? 'Clip is thinking...' : 'Clip is happy!'}
          </span>
        </div>
      </div>

      <div className="space-y-4">
        {faqs.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div
              key={idx}
              className="border-2 border-paper-300 dark:border-paper-800 rounded-lg overflow-hidden bg-white dark:bg-paper-950 transition-colors"
            >
              <button
                onClick={() => handleToggle(idx)}
                className="w-full p-5 text-left flex items-center justify-between gap-4 font-bold text-base sm:text-lg text-paper-900 dark:text-paper-100 hover:text-accent transition-colors"
                aria-expanded={isOpen}
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`w-5 h-5 text-paper-500 shrink-0 transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-accent' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-5 pb-5 pt-1 text-sm sm:text-base text-paper-600 dark:text-paper-400 leading-relaxed border-t border-paper-200 dark:border-paper-800">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="pt-8 text-center border-t border-paper-200 dark:border-paper-800">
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
