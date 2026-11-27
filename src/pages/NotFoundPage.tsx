import React from 'react';
import { Link } from 'react-router-dom';
import { Mascot } from '../components/brand/Mascot';
import { StampBadge } from '../components/brand/StampBadge';
import { copy } from '../copy';
import { ArrowRight } from 'lucide-react';
import { toolsData } from '../data/tools';

export const NotFoundPage: React.FC = () => {
  const popularTools = toolsData.slice(0, 4);

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center space-y-8">
      <div>
        <Mascot state="confused" size={100} />
      </div>

      <div className="space-y-3">
        <StampBadge rotation={-3} variant="accent">
          404 Not Found
        </StampBadge>
        <h1 className="text-3xl sm:text-4xl font-black text-paper-900 dark:text-paper-100">
          This page wandered off.
        </h1>
        <p className="text-sm sm:text-base text-paper-600 dark:text-paper-400 max-w-md mx-auto leading-relaxed">
          {copy.notFound.message}
        </p>
      </div>

      <div className="pt-2">
        <Link
          to="/editor"
          className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-white bg-accent hover:bg-accent-hover rounded shadow-flat"
        >
          <span>{copy.notFound.openEditor}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="pt-8 border-t border-paper-200 dark:border-paper-800">
        <div className="text-xs font-heading font-bold uppercase tracking-wider text-paper-500 mb-4">
          {copy.notFound.popularTools}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {popularTools.map(t => (
            <Link
              key={t.slug}
              to={`/${t.slug}`}
              className="p-3 rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 hover:border-paper-900 text-xs font-bold text-paper-800 dark:text-paper-200 hover:text-accent"
            >
              {t.name}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};
