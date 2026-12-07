import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { copy } from '../../copy';
import { toolsData } from '../../data/tools';
import { Logo } from '../brand/Logo';
import { useMascot } from '../../context/MascotContext';
import { LanguagePicker } from '../common/LanguagePicker';
import { useI18n } from '../../services/i18n';

export const Footer: React.FC = () => {
  const { hushClip, toggleHushClip } = useMascot();
  const { t, lang } = useI18n();

  const organizeTools = toolsData.filter((t) =>
    ['organize-pdf', 'merge-pdf', 'split-pdf', 'rotate-pdf', 'crop-pdf'].includes(t.slug)
  );

  const editSecurityTools = toolsData.filter((t) =>
    ['edit-pdf', 'sign-pdf', 'redact-pdf', 'unlock-pdf', 'watermark-pdf', 'add-page-numbers'].includes(t.slug)
  );

  const convertTools = toolsData.filter((t) =>
    ['compress-pdf', 'image-to-pdf', 'pdf-to-image'].includes(t.slug)
  );

  return (
    <footer className="w-full bg-paper-100 dark:bg-paper-900 border-t border-paper-300 dark:border-paper-800 text-paper-700 dark:text-paper-300 transition-colors select-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-12">
          {/* Col 1: Brand & Privacy Manifesto */}
          <div className="col-span-2 space-y-4">
            <Link
              to="/"
              className="inline-block focus-visible:ring-2 focus-visible:ring-accent rounded"
              aria-label="Paper Work - Home"
            >
              <Logo size="sm" />
            </Link>
            <p className="text-base text-paper-600 dark:text-paper-400 max-w-sm leading-relaxed">
              {t('brand.tagline')} {t('brand.subheading')}
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-paper-200 dark:bg-paper-800 text-xs font-sans font-medium text-paper-900 dark:text-paper-100 border border-paper-300 dark:border-paper-700">
              <ShieldCheck className="w-4 h-4 text-accent shrink-0" />
              <span>{lang === 'en' ? copy.brand.footerNote : t('offline.reassurance')}</span>
            </div>
          </div>

          {/* Col 2: Organize */}
          <div className="space-y-3">
            <h3 className="text-xs font-heading font-bold uppercase tracking-wider text-paper-900 dark:text-paper-100">
              {t('footer.organize')}
            </h3>
            <ul className="space-y-2 text-sm">
              {organizeTools.map((tool) => (
                <li key={tool.slug}>
                  <Link
                    to={`/${tool.slug}`}
                    className="hover:text-accent dark:hover:text-accent transition-colors"
                  >
                    {tool.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3: Edit & Security */}
          <div className="space-y-3">
            <h3 className="text-xs font-heading font-bold uppercase tracking-wider text-paper-900 dark:text-paper-100">
              {t('footer.editSign')}
            </h3>
            <ul className="space-y-2 text-sm">
              {editSecurityTools.map((tool) => (
                <li key={tool.slug}>
                  <Link
                    to={`/${tool.slug}`}
                    className="hover:text-accent dark:hover:text-accent transition-colors"
                  >
                    {tool.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 4 & 5: Convert, Product & Legal */}
          <div className="space-y-6">
            <div className="space-y-3">
              <h3 className="text-xs font-heading font-bold uppercase tracking-wider text-paper-900 dark:text-paper-100">
                {t('footer.convertCompress')}
              </h3>
              <ul className="space-y-2 text-sm">
                {convertTools.map((tool) => (
                  <li key={tool.slug}>
                    <Link
                      to={`/${tool.slug}`}
                      className="hover:text-accent dark:hover:text-accent transition-colors"
                    >
                      {tool.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* One clean Legal group (Privacy, Terms, Security Model) */}
            <div className="space-y-3 pt-3 border-t border-paper-200 dark:border-paper-800">
              <h3 className="text-xs font-heading font-bold uppercase tracking-wider text-paper-900 dark:text-paper-100">
                {t('footer.legalTrust')}
              </h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link to="/privacy" className="hover:text-accent transition-colors">
                    {t('nav.privacy')}
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-accent transition-colors">
                    {t('nav.terms')}
                  </Link>
                </li>
                <li>
                  <Link to="/security-model" className="hover:text-accent transition-colors">
                    {t('nav.security')}
                  </Link>
                </li>
                <li>
                  <Link to="/licenses" className="hover:text-accent transition-colors">
                    {t('footer.licenses')}
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom bar without duplicate links, with LanguagePicker and Hush Clip toggle */}
        <div className="pt-8 border-t border-paper-300 dark:border-paper-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-sans text-paper-600 dark:text-paper-400">
          <div>
            &copy; 2026 {t('brand.name')}. {t('offline.reassurance')}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <LanguagePicker variant="full" dropDirection="up" />

            {/* Hush Clip Toggle in footer */}
            <button
              onClick={toggleHushClip}
              className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded bg-paper-200 dark:bg-paper-800 hover:bg-paper-300 dark:hover:bg-paper-700 text-paper-800 dark:text-paper-200 transition-colors border border-paper-300 dark:border-paper-700 focus-visible:ring-2 focus-visible:ring-accent"
              title={hushClip ? 'Click to re-enable Clip animations & speech' : 'Click to mute Clip animations & speech'}
            >
              {hushClip ? <VolumeX className="w-3.5 h-3.5 text-accent" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span>{hushClip ? t('footer.clipHushed') : t('footer.hushClip')}</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
