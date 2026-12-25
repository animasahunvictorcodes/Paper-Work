import React, { createContext, useContext, useEffect, useState } from 'react';
import { applyPaperToneToDocument, getPaperTone } from '../services/personalization';

type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'light',
  toggleTheme: () => {},
  setTheme: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Always start with deterministic 'light' for SSR hydration parity; sync client preference after mount
  const [theme, setThemeState] = useState<Theme>('light');
  const [hasHydratedTheme, setHasHydratedTheme] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('pw_theme') as Theme | null;
        if (saved === 'light' || saved === 'dark') {
          setThemeState(saved);
        } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
          setThemeState('dark');
        }
      } catch {
        // Ignore storage errors in restricted iframes
      }
      setHasHydratedTheme(true);
    }
  }, []);

  useEffect(() => {
    if (!hasHydratedTheme) return;
    const root = document.documentElement;
    const bg = theme === 'dark' ? '#0d1117' : '#f7f8fa';
    if (theme === 'dark') {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
    root.style.backgroundColor = bg;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', bg);
    applyPaperToneToDocument(getPaperTone());
    try {
      localStorage.setItem('pw_theme', theme);
    } catch {
      // Ignore storage errors in restricted iframes
    }
  }, [theme, hasHydratedTheme]);

  const toggleTheme = () => {
    setThemeState(prev => (prev === 'light' ? 'dark' : 'light'));
  };

  const setTheme = (t: Theme) => {
    setThemeState(t);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
