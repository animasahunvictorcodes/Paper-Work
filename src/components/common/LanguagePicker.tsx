import React, { useState, useRef, useEffect } from 'react';
import { useI18n, SUPPORTED_LANGUAGES } from '../../services/i18n';
import { Globe, Check } from 'lucide-react';

interface LanguagePickerProps {
  className?: string;
  variant?: 'compact' | 'full';
  dropDirection?: 'up' | 'down';
}

export const LanguagePicker: React.FC<LanguagePickerProps> = ({
  className = '',
  variant = 'compact',
  dropDirection = 'up',
}) => {
  const { lang, setLanguage } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const currentLangDef = SUPPORTED_LANGUAGES.find((l) => l.code === lang) || SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label={`Select Language, currently ${currentLangDef.name}`}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-paper-200 dark:border-paper-700 bg-white dark:bg-paper-800 text-xs font-medium text-paper-700 dark:text-paper-300 hover:bg-paper-100 dark:hover:bg-paper-700 transition-colors min-h-[44px]"
      >
        <Globe className="w-3.5 h-3.5 text-paper-500" />
        <span>{variant === 'full' ? currentLangDef.nativeName : currentLangDef.code.toUpperCase()}</span>
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label="Languages"
          className={`absolute ${
            dropDirection === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          } right-0 w-48 max-h-72 overflow-y-auto bg-white dark:bg-paper-800 rounded-xl border border-paper-200 dark:border-paper-700 shadow-xl py-1 z-50 transition-all duration-150`}
        >
          {SUPPORTED_LANGUAGES.map((item) => {
            const isSelected = item.code === lang;
            return (
              <button
                key={item.code}
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  setLanguage(item.code);
                  setIsOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 text-xs text-left transition-colors min-h-[44px] ${
                  isSelected
                    ? 'bg-paper-100 dark:bg-paper-700 text-paper-900 dark:text-paper-100 font-semibold'
                    : 'text-paper-700 dark:text-paper-300 hover:bg-paper-50 dark:hover:bg-paper-750'
                }`}
              >
                <div className="flex flex-col">
                  <span>{item.nativeName}</span>
                  <span className="text-[10px] text-paper-400 font-normal">{item.name}</span>
                </div>
                {isSelected && <Check className="w-3.5 h-3.5 text-accent flex-shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
