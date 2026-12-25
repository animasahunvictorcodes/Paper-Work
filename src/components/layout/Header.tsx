import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  Moon,
  Sun,
  Menu,
  X,
  FileText,
  ShieldCheck,
  FileSpreadsheet,
  Scissors,
  Minimize2,
  Edit3,
  PenTool,
  RotateCw,
  Crop,
  ShieldAlert,
  Stamp,
  ListOrdered,
  Unlock,
  Image,
  FileImage,
  LayoutGrid,
  ArrowRight,
  Sparkles,
  Layers,
  Trash2,
  Lock,
  Search,
  Download,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useMascot } from '../../context/MascotContext';
import { toolsData } from '../../data/tools';
import { Logo } from '../brand/Logo';
import { useI18n } from '../../services/i18n';

export const Header: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { openQuickActions, openClipMenu } = useMascot();
  const { t } = useI18n();
  const [toolsOpen, setToolsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  // Close menus on route change
  useEffect(() => {
    setToolsOpen(false);
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Click outside listener for tools dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setToolsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isEditor = location.pathname.startsWith('/editor');

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-paper-50/95 dark:bg-paper-950/95 backdrop-blur-sm border-b border-paper-200 dark:border-paper-800 transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between min-w-0">
          {/* Logo */}
          <Link
            to="/"
            className="focus:outline-none focus:ring-2 focus:ring-accent rounded-sm"
            aria-label="Paper Work - Home"
          >
            <Logo size="md" />
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium" aria-label="Main navigation">
            {/* Tools Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setToolsOpen(!toolsOpen)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setToolsOpen(false);
                }}
                aria-expanded={toolsOpen}
                aria-haspopup="true"
                className="flex items-center gap-1.5 text-paper-700 dark:text-paper-300 hover:text-paper-950 dark:hover:text-paper-50 py-2 transition-colors focus:outline-none"
              >
                <span>{t('nav.tools')}</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${toolsOpen ? 'rotate-180' : ''}`} />
              </button>

              {toolsOpen && (
                <div
                  className="absolute top-full md:-left-8 lg:-left-36 mt-2 w-[min(760px,calc(100vw-2rem))] max-h-[80dvh] overflow-y-auto bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-2xl shadow-2xl p-5 z-50 animate-float-up space-y-4"
                  role="menu"
                  aria-label="PDF Tools Suite"
                >
                  <div className="grid grid-cols-3 gap-5">
                    {/* Column 1: Organize & Optimize */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-heading font-bold uppercase tracking-wider text-accent border-b border-paper-200 dark:border-paper-800 pb-1">
                        {t('header.colOrganize')}
                      </div>
                      <div className="space-y-1">
                        {[
                          { slug: 'merge-pdf', name: 'Merge PDF', desc: 'Combine multiple files', icon: <FileSpreadsheet className="w-4 h-4 text-accent" /> },
                          { slug: 'split-pdf', name: 'Split PDF', desc: 'Separate or burst pages', icon: <Scissors className="w-4 h-4 text-accent" /> },
                          { slug: 'delete-pdf-pages', name: 'Delete Pages', desc: 'Remove unwanted pages', icon: <Trash2 className="w-4 h-4 text-accent" /> },
                          { slug: 'extract-pdf-pages', name: 'Extract Pages', desc: 'Pull out specific pages', icon: <Scissors className="w-4 h-4 text-accent" /> },
                          { slug: 'compress-pdf', name: 'Compress PDF', desc: 'Reduce file size', icon: <Minimize2 className="w-4 h-4 text-accent" /> },
                          { slug: 'rotate-pdf', name: 'Rotate PDF', desc: 'Turn 90°, 180°, 270°', icon: <RotateCw className="w-4 h-4 text-accent" /> },
                          { slug: 'crop-pdf', name: 'Crop Pages', desc: 'Trim margins and frame', icon: <Crop className="w-4 h-4 text-accent" /> },
                          { slug: 'organize-pdf', name: 'Organize PDF', desc: 'Reorder, duplicate, sort', icon: <LayoutGrid className="w-4 h-4 text-accent" /> },
                        ].map((t) => (
                          <Link
                            key={t.slug}
                            to={`/${t.slug}`}
                            className="flex items-start gap-2.5 p-1.5 rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 group transition-colors"
                          >
                            <div className="p-1 rounded bg-paper-200/60 dark:bg-paper-800/80 group-hover:bg-accent/15 transition-colors shrink-0 mt-0.5">
                              {t.icon}
                            </div>
                            <div>
                              <div className="text-xs font-bold text-paper-900 dark:text-paper-100 group-hover:text-accent transition-colors">
                                {t.name}
                              </div>
                              <div className="text-[11px] text-paper-500 leading-tight">
                                {t.desc}
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>

                    {/* Column 2: Sign & Security */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-heading font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 border-b border-paper-200 dark:border-paper-800 pb-1">
                        Sign &amp; Security
                      </div>
                      <div className="space-y-1">
                        {[
                          { slug: 'sign-pdf', name: 'Sign & Fill', desc: 'Draw, type, scan ink', icon: <PenTool className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> },
                          { slug: 'redact-pdf', name: 'Redact PDF', desc: 'Permanent black box raster', icon: <ShieldAlert className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> },
                          { slug: 'protect-pdf', name: 'Protect PDF', desc: 'Confidential security stamps', icon: <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> },
                          { slug: 'flatten-pdf', name: 'Flatten PDF', desc: 'Bake layers into static pixels', icon: <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> },
                          { slug: 'unlock-pdf', name: 'Unlock PDF', desc: 'Remove password lock', icon: <Unlock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> },
                          { slug: 'watermark-pdf', name: 'Watermark', desc: 'Stamp CONFIDENTIAL', icon: <Stamp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> },
                          { slug: 'add-page-numbers', name: 'Page Numbers', desc: 'Custom numbering', icon: <ListOrdered className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> },
                        ].map((t) => (
                          <Link
                            key={t.slug}
                            to={`/${t.slug}`}
                            className="flex items-start gap-2.5 p-1.5 rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 group transition-colors"
                          >
                            <div className="p-1 rounded bg-paper-200/60 dark:bg-paper-800/80 group-hover:bg-emerald-500/15 transition-colors shrink-0 mt-0.5">
                              {t.icon}
                            </div>
                            <div>
                              <div className="text-xs font-bold text-paper-900 dark:text-paper-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                {t.name}
                              </div>
                              <div className="text-[11px] text-paper-500 leading-tight">
                                {t.desc}
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>

                    {/* Column 3: Convert & Workspace Studio */}
                    <div className="space-y-2 flex flex-col justify-between">
                      <div>
                        <div className="text-[11px] font-heading font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 border-b border-paper-200 dark:border-paper-800 pb-1 mb-2">
                          Convert Formats
                        </div>
                        <div className="space-y-1">
                          {[
                            { slug: 'edit-pdf', name: 'Edit PDF Text', desc: 'In-place text edits', icon: <Edit3 className="w-4 h-4 text-blue-600 dark:text-blue-400" /> },
                            { slug: 'image-to-pdf', name: 'Image to PDF', desc: 'JPG, PNG, WebP to PDF', icon: <FileImage className="w-4 h-4 text-blue-600 dark:text-blue-400" /> },
                            { slug: 'pdf-to-image', name: 'PDF to Image', desc: 'Export high-res pages', icon: <Image className="w-4 h-4 text-blue-600 dark:text-blue-400" /> },
                            { slug: 'pdf-to-text', name: 'PDF to Text', desc: 'Extract clean .txt text', icon: <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" /> },
                            { slug: 'txt-to-pdf', name: 'TXT to PDF', desc: 'Plain text files to PDF', icon: <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" /> },
                          ].map((t) => (
                            <Link
                              key={t.slug}
                              to={`/${t.slug}`}
                              className="flex items-start gap-2.5 p-1.5 rounded-lg hover:bg-paper-200 dark:hover:bg-paper-800 group transition-colors"
                            >
                              <div className="p-1 rounded bg-paper-200/60 dark:bg-paper-800/80 group-hover:bg-blue-500/15 transition-colors shrink-0 mt-0.5">
                                {t.icon}
                              </div>
                              <div>
                                <div className="text-xs font-bold text-paper-900 dark:text-paper-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                                  {t.name}
                                </div>
                                <div className="text-[11px] text-paper-500 leading-tight">
                                  {t.desc}
                                </div>
                              </div>
                            </Link>
                          ))}
                        </div>
                      </div>

                      {/* All-in-one studio callout */}
                      <Link
                        to="/editor"
                        className="p-3 rounded-xl border border-accent/30 bg-accent/5 dark:bg-accent/10 hover:bg-accent/10 transition-colors block text-left group mt-2"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-sans font-bold text-accent mb-1">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>ALL-IN-ONE STUDIO</span>
                        </div>
                        <p className="text-[11px] text-paper-600 dark:text-paper-400 leading-snug">
                          No downloading and re-uploading between tools.
                        </p>
                        <div className="flex items-center gap-1 text-xs font-bold text-accent mt-2 group-hover:translate-x-1 transition-transform">
                          <span>Open Workspace</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </div>
                      </Link>
                    </div>
                  </div>

                  {/* Mega-Menu Footer */}
                  <div className="pt-3 border-t border-paper-200 dark:border-paper-800 flex items-center justify-between text-xs font-sans text-paper-500">
                    <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-bold">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>100% Client-Side. 0 B Transmitted.</span>
                    </span>
                    <span>No subscriptions or daily limits</span>
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/how-it-works"
              className="text-paper-700 dark:text-paper-300 hover:text-paper-950 dark:hover:text-paper-50 transition-colors"
            >
              {t('nav.howItWorks')}
            </Link>

            <Link
              to="/faq"
              className="text-paper-700 dark:text-paper-300 hover:text-paper-950 dark:hover:text-paper-50 transition-colors"
            >
              {t('nav.faq')}
            </Link>

            <Link
              to="/about"
              className="text-paper-700 dark:text-paper-300 hover:text-paper-950 dark:hover:text-paper-50 transition-colors"
            >
              {t('nav.about')}
            </Link>

            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('open-pwa-install'))}
              className="text-paper-700 dark:text-paper-300 hover:text-accent font-medium text-xs font-sans inline-flex items-center gap-1.5 py-1.5 px-2.5 min-h-[36px] rounded-lg transition-colors cursor-pointer"
              title="Install Paper Work as a fast offline app"
            >
              <Download className="w-3.5 h-3.5 text-accent" />
              <span>{t('btn.install')}</span>
            </button>
          </nav>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Quick Actions Search Trigger Button (Desktop) */}
            <button
              onClick={openQuickActions}
              data-clip-target="quick-actions-btn"
              data-clip-explain="Search tools, commands, or jump to any page (Ctrl+K or '/')"
              className="hidden lg:inline-flex items-center gap-2 px-3 py-1.5 text-xs font-sans font-medium text-paper-700 dark:text-paper-300 border border-paper-300 dark:border-paper-700 rounded-lg hover:border-accent hover:text-accent transition-colors cursor-pointer"
              title="Quick actions (Ctrl+K or '/')"
            >
              <Search className="w-3.5 h-3.5 text-accent" />
              <span>{t('nav.quickActions')}</span>
              <kbd className="px-1.5 py-0.5 text-[10px] bg-paper-200 dark:bg-paper-800 rounded font-bold border border-paper-300 dark:border-paper-700 text-paper-600 dark:text-paper-400">
                Ctrl+K
              </kbd>
            </button>

            {/* Theme Toggle (also a drop target for Clip) */}
            <button
              onClick={toggleTheme}
              data-clip-drop-target="theme"
              data-clip-target="theme-toggle"
              data-clip-explain="Toggle between high-contrast dark and light themes."
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center p-2 text-paper-600 dark:text-paper-300 hover:text-paper-950 dark:hover:text-paper-50 rounded-xl border border-paper-300 dark:border-paper-700 hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Editor CTA button (also a drop target for Clip) */}
            {!isEditor ? (
              <Link
                to="/editor"
                data-clip-drop-target="cta"
                data-clip-target="open-editor-btn"
                data-clip-explain="Launch the full studio editor to organize, edit, annotate, and export."
                className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-bold text-white bg-accent hover:bg-accent-hover dark:bg-accent dark:hover:bg-accent-hover rounded shadow-flat-sm active:translate-x-0.5 active:translate-y-0.5 transition-all"
              >
                {t('btn.openEditor')}
              </Link>
            ) : (
              <Link
                to="/"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-sans text-paper-600 dark:text-paper-400 hover:text-paper-900 dark:hover:text-paper-200 border border-paper-300 dark:border-paper-700 rounded transition-colors"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Exit to site</span>
              </Link>
            )}

            {/* Mobile menu toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center p-2 text-paper-700 dark:text-paper-300 rounded-xl border border-paper-300 dark:border-paper-700"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-paper-50 dark:bg-paper-950 border-b-2 border-paper-900 dark:border-paper-700 px-4 pt-3 pb-6 space-y-4">
            <div className="grid grid-cols-2 gap-2 pb-3 border-b border-paper-200 dark:border-paper-800">
              <Link
                to="/how-it-works"
                className="px-3 py-2 rounded text-sm font-medium text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-900"
              >
                How it works
              </Link>
              <Link
                to="/faq"
                className="px-3 py-2 rounded text-sm font-medium text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-900"
              >
                FAQ
              </Link>
              <Link
                to="/about"
                className="px-3 py-2 rounded text-sm font-medium text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-900"
              >
                About
              </Link>
              <Link
                to="/contact"
                className="px-3 py-2 rounded text-sm font-medium text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-900"
              >
                Contact
              </Link>
            </div>

            <div>
              <div className="text-xs font-sans font-bold text-paper-400 uppercase tracking-wider mb-2">
                PDF Tools Suite
              </div>
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                <div>
                  <div className="text-[10px] font-sans font-bold text-accent uppercase tracking-wider mb-1">
                    Organize &amp; Optimize
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {['merge-pdf', 'split-pdf', 'compress-pdf', 'rotate-pdf', 'crop-pdf', 'organize-pdf', 'delete-pdf-pages', 'extract-pdf-pages'].map((slug) => {
                      const t = toolsData.find((x) => x.slug === slug);
                      if (!t) return null;
                      return (
                        <Link
                          key={slug}
                          to={`/${slug}`}
                          className="px-2 py-1.5 rounded text-xs text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800 font-medium truncate"
                        >
                          {t.name}
                        </Link>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-sans font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mb-1">
                    Sign &amp; Security
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {['sign-pdf', 'redact-pdf', 'protect-pdf', 'unlock-pdf', 'watermark-pdf', 'add-page-numbers'].map((slug) => {
                      const t = toolsData.find((x) => x.slug === slug);
                      if (!t) return null;
                      return (
                        <Link
                          key={slug}
                          to={`/${slug}`}
                          className="px-2 py-1.5 rounded text-xs text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800 font-medium truncate"
                        >
                          {t.name}
                        </Link>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-sans font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider mb-1">
                    Convert &amp; Edit
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {['edit-pdf', 'flatten-pdf', 'image-to-pdf', 'pdf-to-image', 'pdf-to-text', 'txt-to-pdf'].map((slug) => {
                      const t = toolsData.find((x) => x.slug === slug);
                      if (!t) return null;
                      return (
                        <Link
                          key={slug}
                          to={`/${slug}`}
                          className="px-2 py-1.5 rounded text-xs text-paper-800 dark:text-paper-200 hover:bg-paper-200 dark:hover:bg-paper-800 font-medium truncate"
                        >
                          {t.name}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  window.dispatchEvent(new CustomEvent('open-pwa-install'));
                }}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 text-xs font-bold font-sans text-accent bg-accent/10 border border-accent/30 hover:bg-accent/20 rounded-xl shadow-flat-sm text-center"
              >
                <Download className="w-4 h-4 text-accent" />
                <span>Install Paper Work App (Offline)</span>
              </button>

              <Link
                to="/editor"
                className="w-full inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 text-sm font-bold text-white bg-accent hover:bg-accent-hover rounded shadow-flat-sm text-center"
              >
                Open the editor
              </Link>
            </div>
          </div>
        )}
      </header>
    </>
  );
};
