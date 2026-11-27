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
          DEFAULT: '#c53a27', // Rich stamp terracotta/red
          hover: '#ab2f1e',
          light: '#fdf2f0',
          dark: '#e0533f',
        },
        paper: {
          50: '#faf9f6',
          100: '#f5f3ef',
          200: '#ece7df',
          300: '#ded7cb',
          400: '#a39785', // WCAG AA high-contrast secondary on dark
          500: '#5c5448', // WCAG AA high-contrast secondary on light (6.8:1)
          600: '#453f36',
          700: '#332e27',
          800: '#22201d',
          900: '#171614',
          950: '#0e0d0c',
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
