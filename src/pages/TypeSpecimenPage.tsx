import React, { useState } from 'react';
import { Type, Check, Sun, Moon } from 'lucide-react';

export const TypeSpecimenPage: React.FC = () => {
  const [scale, setScale] = useState<number>(100);
  const [isDark, setIsDark] = useState<boolean>(false);
  const [pseudo, setPseudo] = useState<boolean>(false);

  const formatText = (text: string) => {
    if (!pseudo) return text;
    return `[!!! ${text.replace(/[aeiou]/gi, (c) => c + c)} !!!]`;
  };

  return (
    <div
      className={`min-h-screen p-6 sm:p-12 transition-colors ${
        isDark ? 'bg-paper-950 text-paper-100 dark' : 'bg-paper-50 text-paper-900'
      }`}
      style={{ fontSize: `${scale}%` }}
    >
      <div className="max-w-4xl mx-auto space-y-10">
        {/* Header Controls */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-paper-200 dark:border-paper-800 pb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center text-accent">
              <Type className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-heading font-black tracking-tight">Typography Specimen</h1>
              <p className="text-xs font-sans text-paper-500 dark:text-paper-400">
                Inter Variable (UI Sans) & Bricolage Grotesque (Heading & Stamp)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsDark(!isDark)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-paper-300 dark:border-paper-700 text-xs font-sans font-medium hover:bg-paper-100 dark:hover:bg-paper-800"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-paper-600" />}
              {isDark ? 'Light' : 'Dark'}
            </button>

            <button
              onClick={() => setPseudo(!pseudo)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-sans font-medium ${
                pseudo
                  ? 'bg-accent text-white border-accent'
                  : 'border-paper-300 dark:border-paper-700 hover:bg-paper-100 dark:hover:bg-paper-800'
              }`}
            >
              Pseudo-Loc (+40%)
            </button>

            <div className="flex items-center gap-1.5 bg-paper-100 dark:bg-paper-800 px-3 py-1.5 rounded-lg text-xs font-sans">
              <span className="text-paper-500">Scale:</span>
              {[100, 130, 200].map((s) => (
                <button
                  key={s}
                  onClick={() => setScale(s)}
                  className={`px-1.5 py-0.5 rounded ${
                    scale === s ? 'bg-accent text-white font-bold' : 'text-paper-600 dark:text-paper-300'
                  }`}
                >
                  {s}%
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* Section 1: Type Scale Tokens */}
        <section className="space-y-6">
          <h2 className="text-xs font-sans font-bold uppercase tracking-wider text-accent border-b border-paper-200 dark:border-paper-800 pb-2">
            1. Proportional Type Scale Tokens (clamp & rem)
          </h2>

          <div className="space-y-6">
            <div>
              <div className="text-xs font-sans text-paper-400 uppercase tracking-wider mb-1">
                Display Token (Bricolage Grotesque, 800)
              </div>
              <div className="text-4xl sm:text-5xl lg:text-6xl font-heading font-black leading-[1.08] tracking-tight text-paper-900 dark:text-paper-100">
                {formatText('Paper Work Private Editor')}
              </div>
            </div>

            <div>
              <div className="text-xs font-sans text-paper-400 uppercase tracking-wider mb-1">
                H1 Token (Bricolage Grotesque, 700)
              </div>
              <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-paper-900 dark:text-paper-100">
                {formatText('Zero server uploads. 100% in your browser.')}
              </h1>
            </div>

            <div>
              <div className="text-xs font-sans text-paper-400 uppercase tracking-wider mb-1">
                H2 Token (Bricolage Grotesque, 700)
              </div>
              <h2 className="text-xl sm:text-2xl font-heading font-bold text-paper-900 dark:text-paper-100">
                {formatText('Organize, sign, and redact documents on-device.')}
              </h2>
            </div>

            <div>
              <div className="text-xs font-sans text-paper-400 uppercase tracking-wider mb-1">
                H3 Token (Inter, 600)
              </div>
              <h3 className="text-lg font-sans font-semibold text-paper-900 dark:text-paper-100">
                {formatText('High-fidelity PDF rasterization and coordinate transform')}
              </h3>
            </div>

            <div>
              <div className="text-xs font-sans text-paper-400 uppercase tracking-wider mb-1">
                Body Large (Inter, 400/500, 18px)
              </div>
              <p className="text-lg font-sans text-paper-700 dark:text-paper-300 leading-relaxed max-w-2xl">
                {formatText(
                  'Every adjustment shows a live preview. Direct manipulation with drag and pinch, instant feedback within 100ms, and optimistic state with Undo.'
                )}
              </p>
            </div>

            <div>
              <div className="text-xs font-sans text-paper-400 uppercase tracking-wider mb-1">
                Body (Inter, 400, 16px minimum)
              </div>
              <p className="text-base font-sans text-paper-800 dark:text-paper-200 leading-normal max-w-2xl">
                {formatText(
                  'Files stay strictly on your device. We use standard WebAssembly, Canvas, and Service Workers to process PDF streams locally.'
                )}
              </p>
            </div>

            <div>
              <div className="text-xs font-sans text-paper-400 uppercase tracking-wider mb-1">
                Secondary (Inter, 400, 14px minimum)
              </div>
              <p className="text-sm font-sans text-paper-600 dark:text-paper-400 leading-normal max-w-2xl">
                {formatText('Exported document size: 2.4 MB (reduced by 38%). Verified valid with PDF.js engine.')}
              </p>
            </div>

            <div>
              <div className="text-xs font-sans text-paper-400 uppercase tracking-wider mb-1">
                Caption & Label (Inter, 500, 12px minimum)
              </div>
              <div className="text-xs font-sans font-medium text-paper-500 dark:text-paper-400">
                {formatText('PAGE 1 OF 48 • MODIFIED 2 MINUTES AGO')}
              </div>
            </div>

            <div>
              <div className="text-xs font-sans text-paper-400 uppercase tracking-wider mb-1">
                Stamp Token (Bricolage Grotesque Condensed, 800)
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-accent/10 border-2 border-accent text-accent font-heading font-black text-sm tracking-wider uppercase rounded-md shadow-flat-sm -rotate-2">
                <Check className="w-4 h-4" />
                {formatText('VERIFIED & STAMPED')}
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Tabular Numbers */}
        <section className="space-y-4">
          <h2 className="text-xs font-sans font-bold uppercase tracking-wider text-accent border-b border-paper-200 dark:border-paper-800 pb-2">
            2. Tabular Numerals (Counters, Page Numbers, Sizes)
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Page Count', value: '1,332 of 1,332' },
              { label: 'Byte Size', value: '14,892,104 B' },
              { label: 'Compression', value: '-64.8%' },
              { label: 'Frame Rate', value: '59.94 FPS' },
            ].map((item, idx) => (
              <div key={idx} className="p-3 bg-paper-100 dark:bg-paper-900 rounded-xl border border-paper-200 dark:border-paper-800">
                <div className="text-[11px] font-sans text-paper-500 mb-1">{item.label}</div>
                <div className="text-base font-sans font-semibold text-paper-900 dark:text-paper-100 tabular-nums">
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: Latin Extended & African Languages Dotted Vowels */}
        <section className="space-y-4">
          <h2 className="text-xs font-sans font-bold uppercase tracking-wider text-accent border-b border-paper-200 dark:border-paper-800 pb-2">
            3. Latin Extended & African Glyph Coverage Verification (T2)
          </h2>
          <div className="space-y-3 p-4 bg-paper-100 dark:bg-paper-900 rounded-xl border border-paper-200 dark:border-paper-800 text-sm font-sans space-y-2">
            <div>
              <span className="font-semibold text-paper-900 dark:text-paper-100">Yorùbá (Dotted vowels & tone marks): </span>
              <span className="text-paper-700 dark:text-paper-300">
                Ọlọ́run títóbi, àwọn ọmọdé ń kọrin ní ilé-ìwé. Ẹ kú àbọ̀ sí Paper Work.
              </span>
            </div>
            <div>
              <span className="font-semibold text-paper-900 dark:text-paper-100">Igbo (Sub-dotted vowels ị, ọ, ụ): </span>
              <span className="text-paper-700 dark:text-paper-300">
                Ịhụnanya na udo dị mkpa. Anyị na-akwado akwụkwọ PDF niile n'enweghị nsogbu.
              </span>
            </div>
            <div>
              <span className="font-semibold text-paper-900 dark:text-paper-100">Hausa & Fula (Hooked consonants ɓ, ɗ, ƙ, ƴ): </span>
              <span className="text-paper-700 dark:text-paper-300">
                Ƙwarewa da amana. Ɗalibai da ma’aikata suna amfani da Paper Work.
              </span>
            </div>
            <div>
              <span className="font-semibold text-paper-900 dark:text-paper-100">European Accents (À, é, î, õ, ü, ç, ñ, æ, ø, å, ß): </span>
              <span className="text-paper-700 dark:text-paper-300">
                Déchiffrer des documents protégés, großartige Schriftarten, København, español y français.
              </span>
            </div>
          </div>
        </section>

        {/* Section 4: Authorized Monospace Cases */}
        <section className="space-y-4">
          <h2 className="text-xs font-sans font-bold uppercase tracking-wider text-accent border-b border-paper-200 dark:border-paper-800 pb-2">
            4. Authorized Monospace Exceptions (Allowlist Only)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-3 bg-paper-100 dark:bg-paper-900 rounded-xl border border-paper-200 dark:border-paper-800 space-y-2">
              <div className="text-xs font-sans font-semibold text-paper-800 dark:text-paper-200">1. Keycaps (&lt;kbd&gt;)</div>
              <div className="flex items-center gap-1.5">
                <kbd className="px-2 py-1 bg-paper-200 dark:bg-paper-800 border border-paper-400 dark:border-paper-600 rounded text-xs font-mono font-bold shadow-flat-sm">
                  Ctrl
                </kbd>
                <span className="text-xs font-sans">+</span>
                <kbd className="px-2 py-1 bg-paper-200 dark:bg-paper-800 border border-paper-400 dark:border-paper-600 rounded text-xs font-mono font-bold shadow-flat-sm">
                  Shift
                </kbd>
                <span className="text-xs font-sans">+</span>
                <kbd className="px-2 py-1 bg-paper-200 dark:bg-paper-800 border border-paper-400 dark:border-paper-600 rounded text-xs font-mono font-bold shadow-flat-sm">
                  P
                </kbd>
              </div>
            </div>

            <div className="p-3 bg-paper-100 dark:bg-paper-900 rounded-xl border border-paper-200 dark:border-paper-800 space-y-2">
              <div className="text-xs font-sans font-semibold text-paper-800 dark:text-paper-200">2. Regex Pattern Input</div>
              <div className="p-2 bg-paper-50 dark:bg-paper-950 border border-paper-300 dark:border-paper-700 rounded-lg text-xs font-mono text-accent">
                {`\\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}\\b`}
              </div>
            </div>

            <div className="p-3 bg-paper-100 dark:bg-paper-900 rounded-xl border border-paper-200 dark:border-paper-800 space-y-2">
              <div className="text-xs font-sans font-semibold text-paper-800 dark:text-paper-200">3. Diagnostics Hash</div>
              <div className="p-2 bg-paper-50 dark:bg-paper-950 border border-paper-300 dark:border-paper-700 rounded-lg text-xs font-mono text-paper-600 dark:text-paper-400 truncate">
                sha256-492491ad87e1cc5095deeed3727ec8c0...
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
