import React from 'react';
import { Layout } from '../components/layout/Layout';
import { ShieldCheck, ExternalLink } from 'lucide-react';

interface DependencyLicense {
  name: string;
  version: string;
  license: string;
  description: string;
  url: string;
}

const PRODUCTION_DEPENDENCIES: DependencyLicense[] = [
  {
    name: 'pdf-lib',
    version: '1.17.1',
    license: 'MIT',
    description: 'Create and modify PDF documents in pure JavaScript/TypeScript.',
    url: 'https://github.com/Hopding/pdf-lib',
  },
  {
    name: 'pdfjs-dist',
    version: '4.10.38',
    license: 'Apache-2.0',
    description: 'PDF reader in JavaScript (Mozilla PDF.js).',
    url: 'https://github.com/mozilla/pdf.js',
  },
  {
    name: 'react',
    version: '18.3.1',
    license: 'MIT',
    description: 'The library for web and native user interfaces.',
    url: 'https://react.dev',
  },
  {
    name: 'react-dom',
    version: '18.3.1',
    license: 'MIT',
    description: 'React package for working with the DOM.',
    url: 'https://react.dev',
  },
  {
    name: 'react-router-dom',
    version: '6.28.0',
    license: 'MIT',
    description: 'Declarative routing for React web applications.',
    url: 'https://reactrouter.com',
  },
  {
    name: 'zustand',
    version: '5.0.1',
    license: 'MIT',
    description: 'Bear necessities for state management in React.',
    url: 'https://github.com/pmndrs/zustand',
  },
  {
    name: 'idb-keyval',
    version: '6.2.1',
    license: 'Apache-2.0',
    description: 'A super-simple-small keyval store implemented with IndexedDB.',
    url: 'https://github.com/jakearchibald/idb-keyval',
  },
  {
    name: 'jszip',
    version: '3.10.2',
    license: 'MIT (Dual MIT/GPL-3.0-or-later; used under MIT)',
    description: 'Create, read and edit .zip files with JavaScript.',
    url: 'https://github.com/Stuk/jszip',
  },
  {
    name: 'lucide-react',
    version: '0.462.0',
    license: 'ISC',
    description: 'Beautiful & consistent icon toolkit made by the community.',
    url: 'https://lucide.dev',
  },
];

export const ThirdPartyLicensesPage: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <div className="space-y-4 mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-paper-200 dark:bg-paper-800 text-xs font-mono text-paper-700 dark:text-paper-300">
            <ShieldCheck className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
            <span>Open Source Compliance & License Audit</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-paper-900 dark:text-paper-100 tracking-tight">
            Third-Party Software Notices
          </h1>
          <p className="text-sm text-paper-600 dark:text-paper-400 leading-relaxed max-w-2xl">
            Paper Work is built on trusted, permissive open-source software (MIT, Apache 2.0, ISC).
            Zero proprietary tracking, zero analytics scripts, and zero viral copyleft (GPL/AGPL)
            runtimes are bundled into client distributions.
          </p>
        </div>

        <div className="bg-paper-100 dark:bg-paper-900 border border-paper-300 dark:border-paper-800 rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-paper-200 dark:bg-paper-800 text-paper-700 dark:text-paper-300 font-mono border-b border-paper-300 dark:border-paper-700">
                <tr>
                  <th className="p-3">Package</th>
                  <th className="p-3">Version</th>
                  <th className="p-3">License</th>
                  <th className="p-3 hidden sm:table-cell">Purpose</th>
                  <th className="p-3">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-paper-200 dark:divide-paper-800 font-sans">
                {PRODUCTION_DEPENDENCIES.map((dep) => (
                  <tr key={dep.name} className="hover:bg-paper-50 dark:hover:bg-paper-850">
                    <td className="p-3 font-bold font-mono text-paper-900 dark:text-paper-100">
                      {dep.name}
                    </td>
                    <td className="p-3 font-mono text-paper-600 dark:text-paper-400">
                      {dep.version}
                    </td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded bg-paper-200 dark:bg-paper-800 font-mono text-[11px] text-paper-800 dark:text-paper-200">
                        {dep.license}
                      </span>
                    </td>
                    <td className="p-3 text-paper-600 dark:text-paper-400 hidden sm:table-cell">
                      {dep.description}
                    </td>
                    <td className="p-3">
                      <a
                        href={dep.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-accent hover:underline font-mono"
                      >
                        <span>Repo</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-8 p-4 rounded-xl bg-paper-100 dark:bg-paper-900 border border-paper-300 dark:border-paper-800 text-xs text-paper-600 dark:text-paper-400 space-y-2">
          <p className="font-bold text-paper-900 dark:text-paper-100">License Disclaimer</p>
          <p>
            The software components listed above are provided by their respective copyright holders "as is",
            without warranty of any kind, express or implied. In no event shall the authors or copyright holders
            be liable for any claim, damages or other liability.
          </p>
        </div>
      </div>
  );
};
