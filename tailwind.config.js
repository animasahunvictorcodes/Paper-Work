/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: 'rgb(var(--a)/<alpha-value>)',
          hover: 'var(--ah)',
          light: 'var(--al)',
          dark: '#e05343',
        },
        paper: {
          50: '#f7f8fa',
          100: '#eef0f4',
          200: '#dce1e8',
          300: '#c5cdd8',
          400: '#94a3b8', // WCAG AA secondary on dark slate
          500: '#475569', // WCAG AA secondary on light slate
          600: '#334155',
          700: '#293245',
          800: '#1c2331',
          900: '#141923',
          950: '#0d1117',
        }
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', '"Inter Variable Fallback"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        heading: ['"Bricolage Grotesque Variable"', '"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
        stamp: ['"Bricolage Grotesque Variable"', '"Bricolage Grotesque"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
        cursive: ['"Caveat"', '"Dancing Script"', 'cursive'],
      },
      boxShadow: {
        'flat': '2px 2px 0px 0px rgba(0, 0, 0, 0.9)',
        'flat-sm': '1px 1px 0px 0px rgba(0, 0, 0, 0.9)',
        'stamp': '0 0 0 2px currentColor',
      }
    },
  },
  plugins: [],
}
