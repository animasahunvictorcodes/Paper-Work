import React, { useState, useEffect, useMemo } from 'react';
import { X, Copy, Check, Trash2, FileText } from 'lucide-react';

interface TextToolsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTool?: TextToolId;
}

export type TextToolId =
  | 'line-breaks'
  | 'whitespace'
  | 'formatting'
  | 'word-counter'
  | 'duplicates'
  | 'case'
  | 'number-words'
  | 'notepad'
  | 'lorem';

const NOTEPAD_STORAGE_KEY = 'paperwork_online_notepad_v1';

const ONES = [
  '',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion'];

function convertThreeDigits(n: number): string {
  const parts: string[] = [];
  if (n >= 100) {
    parts.push(`${ONES[Math.floor(n / 100)]} hundred`);
    n %= 100;
  }
  if (n >= 20) {
    const t = TENS[Math.floor(n / 10)];
    const o = ONES[n % 10];
    parts.push(o ? `${t}-${o}` : t);
  } else if (n > 0) {
    parts.push(ONES[n]);
  }
  return parts.join(' ');
}

export function numberToWords(raw: string): string {
  const cleaned = raw.replace(/,/g, '').trim();
  if (!cleaned || isNaN(Number(cleaned))) return 'Enter a valid number.';
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return 'Number is too large.';
  if (num === 0) return 'zero';
  const negative = num < 0;
  const [intPartStr, decPartStr] = Math.abs(num).toString().split('.');
  let intNum = parseInt(intPartStr, 10);
  if (intNum > 999999999999999) return 'Supports up to 999 trillion.';

  const chunks: string[] = [];
  let scaleIdx = 0;
  while (intNum > 0) {
    const chunk = intNum % 1000;
    if (chunk > 0) {
      const words = convertThreeDigits(chunk);
      chunks.unshift(SCALES[scaleIdx] ? `${words} ${SCALES[scaleIdx]}` : words);
    }
    intNum = Math.floor(intNum / 1000);
    scaleIdx++;
  }
  let res = chunks.join(' ') || 'zero';
  if (decPartStr) {
    const decWords = decPartStr
      .split('')
      .map((d) => (d === '0' ? 'zero' : ONES[parseInt(d, 10)]))
      .join(' ');
    res += ` point ${decWords}`;
  }
  return negative ? `minus ${res}` : res;
}

export const TextToolsModal: React.FC<TextToolsModalProps> = ({
  isOpen,
  onClose,
  initialTool = 'line-breaks',
}) => {
  const [activeTool, setActiveTool] = useState<TextToolId>(initialTool);
  const [inputText, setInputText] = useState('');
  const [notepadText, setNotepadText] = useState(() => {
    try {
      return localStorage.getItem(NOTEPAD_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [loremCount, setLoremCount] = useState(3);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) setActiveTool(initialTool);
  }, [isOpen, initialTool]);

  useEffect(() => {
    try {
      localStorage.setItem(NOTEPAD_STORAGE_KEY, notepadText);
    } catch {}
  }, [notepadText]);

  const stats = useMemo(() => {
    const trimmed = inputText.trim();
    const words = trimmed ? trimmed.split(/\s+/) : [];
    const sentences = trimmed ? trimmed.split(/[.!?]+/).filter((s) => s.trim().length > 0).length : 0;
    const freqMap = new Map<string, number>();
    const backToBack: string[] = [];
    let prev = '';
    for (const rawWord of words) {
      const w = rawWord.toLowerCase().replace(/^[^\w]+|[^\w]+$/g, '');
      if (!w) continue;
      freqMap.set(w, (freqMap.get(w) || 0) + 1);
      if (w === prev) backToBack.push(w);
      prev = w;
    }
    const topWords = Array.from(freqMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
    const duplicates = Array.from(freqMap.entries()).filter(([, c]) => c > 1);
    return {
      chars: inputText.length,
      words: words.length,
      sentences,
      topWords,
      duplicates,
      backToBack: Array.from(new Set(backToBack)),
    };
  }, [inputText]);

  if (!isOpen) return null;

  const copyResult = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const applyTransform = (fn: (s: string) => string) => {
    setInputText((prev) => fn(prev));
  };

  const generateLorem = (count: number) => {
    const base =
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.';
    const result = Array.from({ length: Math.max(1, Math.min(20, count)) }, () => base).join('\n\n');
    setInputText(result);
  };

  const tools: { id: TextToolId; label: string }[] = [
    { id: 'line-breaks', label: 'Remove Line Breaks' },
    { id: 'whitespace', label: 'Whitespace' },
    { id: 'formatting', label: 'Plain Text' },
    { id: 'case', label: 'Case Converter' },
    { id: 'word-counter', label: 'Word Counter' },
    { id: 'duplicates', label: 'Duplicates' },
    { id: 'number-words', label: 'Number to Words' },
    { id: 'notepad', label: 'Notepad' },
    { id: 'lorem', label: 'Lorem Ipsum' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Text Utilities"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in select-none"
    >
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full max-w-3xl bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-2xl p-5 sm:p-6 shadow-2xl z-10 space-y-4 max-h-[90dvh] overflow-y-auto font-sans">
        <div className="flex items-center justify-between border-b border-paper-200 dark:border-paper-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-accent/10 text-accent">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-paper-900 dark:text-paper-100">Text Utilities</h2>
              <p className="text-xs text-paper-500">100% local in-browser text tools.</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 hover:bg-paper-200 dark:hover:bg-paper-800"
            aria-label="Close text tools"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tool Selector Pills */}
        <div className="flex flex-wrap gap-1.5">
          {tools.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTool(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                activeTool === t.id
                  ? 'bg-accent text-white shadow-xs'
                  : 'bg-paper-200 dark:bg-paper-800 text-paper-700 dark:text-paper-300 hover:bg-paper-300 dark:hover:bg-paper-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTool === 'notepad' ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-paper-500">
              <span>Autosaves locally in your browser.</span>
              <button
                type="button"
                onClick={() => setNotepadText('')}
                className="inline-flex items-center gap-1 text-red-600 hover:underline font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear note</span>
              </button>
            </div>
            <textarea
              value={notepadText}
              onChange={(e) => setNotepadText(e.target.value)}
              rows={10}
              placeholder="Write or paste notes here..."
              className="w-full p-3 rounded-xl border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 text-sm text-paper-900 dark:text-paper-100 outline-none focus:border-accent"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => copyResult(notepadText)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-accent text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Note'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              rows={7}
              placeholder={
                activeTool === 'number-words'
                  ? 'Enter a number (e.g. 12500.50)...'
                  : 'Paste or type text here...'
              }
              className="w-full p-3 rounded-xl border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 text-sm text-paper-900 dark:text-paper-100 outline-none focus:border-accent"
            />

            {/* Tool-specific controls */}
            {activeTool === 'line-breaks' && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => applyTransform((s) => s.replace(/\r?\n+/g, ' ').replace(/\s{2,}/g, ' ').trim())}
                  className="px-3 py-2 rounded-xl bg-accent text-white text-xs font-bold"
                >
                  Join All Lines
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyTransform((s) => s.replace(/([^\n])\r?\n([^\n])/g, '$1 $2').replace(/[ \t]{2,}/g, ' '))
                  }
                  className="px-3 py-2 rounded-xl bg-paper-200 dark:bg-paper-800 text-xs font-bold"
                >
                  Keep Paragraph Breaks
                </button>
              </div>
            )}

            {activeTool === 'whitespace' && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    applyTransform((s) =>
                      s
                        .replace(/[\u200B-\u200D\uFEFF]/g, '')
                        .replace(/[ \t]+/g, ' ')
                        .replace(/\n{3,}/g, '\n\n')
                        .trim()
                    )
                  }
                  className="px-3 py-2 rounded-xl bg-accent text-white text-xs font-bold"
                >
                  Clean Extra Whitespace
                </button>
              </div>
            )}

            {activeTool === 'formatting' && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    applyTransform((s) =>
                      s
                        .replace(/<[^>]*>/g, '')
                        .replace(/[“”]/g, '"')
                        .replace(/[‘’]/g, "'")
                        .replace(/[—–]/g, '-')
                        .replace(/[*_`~#]/g, '')
                    )
                  }
                  className="px-3 py-2 rounded-xl bg-accent text-white text-xs font-bold"
                >
                  Strip Formatting &amp; Smart Quotes
                </button>
              </div>
            )}

            {activeTool === 'case' && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    applyTransform((s) =>
                      s.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (m) => m.toUpperCase())
                    )
                  }
                  className="px-3 py-2 rounded-xl bg-accent text-white text-xs font-bold"
                >
                  Sentence case
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyTransform((s) => s.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase()))
                  }
                  className="px-3 py-2 rounded-xl bg-paper-200 dark:bg-paper-800 text-xs font-bold"
                >
                  Title Case
                </button>
                <button
                  type="button"
                  onClick={() => applyTransform((s) => s.toUpperCase())}
                  className="px-3 py-2 rounded-xl bg-paper-200 dark:bg-paper-800 text-xs font-bold"
                >
                  UPPERCASE
                </button>
                <button
                  type="button"
                  onClick={() => applyTransform((s) => s.toLowerCase())}
                  className="px-3 py-2 rounded-xl bg-paper-200 dark:bg-paper-800 text-xs font-bold"
                >
                  lowercase
                </button>
              </div>
            )}

            {activeTool === 'word-counter' && (
              <div className="p-3 rounded-xl bg-paper-100 dark:bg-paper-800/70 border border-paper-200 dark:border-paper-700 text-xs space-y-2">
                <div className="flex flex-wrap gap-4 font-bold">
                  <span>Words: {stats.words}</span>
                  <span>Characters: {stats.chars}</span>
                  <span>Sentences: {stats.sentences}</span>
                </div>
                {stats.topWords.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {stats.topWords.map(([w, count]) => (
                      <span
                        key={w}
                        className="px-2 py-0.5 rounded bg-white dark:bg-paper-900 border border-paper-300 dark:border-paper-700"
                      >
                        {w}: {count}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTool === 'duplicates' && (
              <div className="p-3 rounded-xl bg-paper-100 dark:bg-paper-800/70 border border-paper-200 dark:border-paper-700 text-xs space-y-2">
                <div>
                  <strong>Back-to-back typos:</strong>{' '}
                  {stats.backToBack.length > 0 ? stats.backToBack.join(', ') : 'None found'}
                </div>
                <div>
                  <strong>Repeated words:</strong>{' '}
                  {stats.duplicates.length > 0
                    ? stats.duplicates
                        .slice(0, 12)
                        .map(([w, c]) => `${w} (${c})`)
                        .join(', ')
                    : 'None found'}
                </div>
              </div>
            )}

            {activeTool === 'number-words' && (
              <div className="p-3 rounded-xl bg-paper-100 dark:bg-paper-800/70 border border-paper-200 dark:border-paper-700 text-sm font-semibold">
                {numberToWords(inputText)}
              </div>
            )}

            {activeTool === 'lorem' && (
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={loremCount}
                  onChange={(e) => setLoremCount(parseInt(e.target.value, 10) || 1)}
                  className="w-20 px-2.5 py-2 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 text-xs"
                />
                <button
                  type="button"
                  onClick={() => generateLorem(loremCount)}
                  className="px-3 py-2 rounded-xl bg-accent text-white text-xs font-bold"
                >
                  Generate Paragraphs
                </button>
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setInputText('')}
                className="text-xs text-paper-500 hover:text-paper-900 dark:hover:text-paper-100 font-semibold"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() =>
                  copyResult(activeTool === 'number-words' ? numberToWords(inputText) : inputText)
                }
                className="min-h-[40px] px-4 py-2 rounded-xl bg-paper-900 dark:bg-paper-100 text-white dark:text-paper-900 text-xs font-bold inline-flex items-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Output'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
