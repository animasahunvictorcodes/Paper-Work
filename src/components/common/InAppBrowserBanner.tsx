import React, { useEffect, useState } from 'react';
import { ExternalLink, Copy, Check, X } from 'lucide-react';

const IN_APP_REGEX = /FBAV|FBAN|FB_IAB|Instagram|musical_ly|ByteLocale|TikTok|Snapchat|Line\/|MicroMessenger|Twitter|X-IAB/i;

export const InAppBrowserBanner: React.FC = () => {
  const [dismissed, setDismissed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isInApp, setIsInApp] = useState(false);

  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      setIsInApp(IN_APP_REGEX.test(navigator.userAgent || ''));
    }
  }, []);

  if (!isInApp || dismissed) {
    return null;
  }

  const handleCopyLink = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
      } else {
        const input = document.createElement('input');
        input.value = window.location.href;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {}
  };

  return (
    <div
      role="alert"
      className="bg-amber-100 dark:bg-amber-950/90 border-b border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100 px-3 py-2 text-xs font-sans flex items-center justify-between gap-2 z-40 relative select-none animate-float-up"
    >
      <div className="flex items-center gap-2 min-w-0">
        <ExternalLink className="w-4 h-4 text-amber-600 shrink-0" />
        <span className="truncate">
          For the best results, open this page in Chrome or Safari.
        </span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleCopyLink}
          className="min-h-[36px] px-2.5 py-1 rounded bg-amber-200 dark:bg-amber-800 hover:bg-amber-300 dark:hover:bg-amber-700 text-amber-900 dark:text-amber-100 font-bold flex items-center gap-1 transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy link'}</span>
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="min-h-[36px] min-w-[36px] p-1.5 rounded hover:bg-amber-200 dark:hover:bg-amber-800 text-amber-700 dark:text-amber-300 transition-colors flex items-center justify-center"
          aria-label="Dismiss in-app browser notice"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
