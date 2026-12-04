import { toolsData } from './tools';

export const BASE_URL =
  (typeof process !== 'undefined' && process.env?.VITE_SITE_URL) ||
  'https://paper-work.indianibhoi.workers.dev';

export interface PageSeo {
  title: string;
  description: string;
  canonical: string;
  jsonLd: Record<string, any>[];
}

export function getSeoForRoute(path: string): PageSeo {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;

  // 1. Landing Page
  if (cleanPath === '/' || cleanPath === '') {
    return {
      title: 'Paper Work - Private, In-Browser PDF Editor',
      description: 'Organize, annotate, sign, redact, and edit PDFs in your browser. No accounts, no uploads, no cloud servers seeing your documents.',
      canonical: `${BASE_URL}/`,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'Paper Work',
          url: `${BASE_URL}/`,
          description: 'Private, in-browser PDF editor. Zero server uploads.',
        },
        {
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: 'Paper Work',
          url: `${BASE_URL}/`,
          logo: `${BASE_URL}/favicon.svg`,
        },
        {
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: 'Paper Work PDF Editor',
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'All',
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD',
          },
          browserRequirements: 'Requires JavaScript. Requires HTML5 Canvas & WebAssembly.',
        },
      ],
    };
  }

  // 2. Editor Page
  if (cleanPath === '/editor') {
    return {
      title: 'PDF Studio - Edit, Sign & Organize | Paper Work',
      description: 'Full-featured private PDF studio in your browser. Merge, split, annotate, redact, compress, and sign without server uploads.',
      canonical: `${BASE_URL}/editor`,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: 'Paper Work Editor',
          applicationCategory: 'Productivity',
          operatingSystem: 'All',
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD',
          },
        },
      ],
    };
  }

  // 3. Info Pages
  if (cleanPath === '/how-it-works') {
    return {
      title: 'How It Works - In-Browser PDF Processing | Paper Work',
      description: 'Learn how Paper Work processes PDFs locally in your browser using WebAssembly. Physical zero-upload privacy explained.',
      canonical: `${BASE_URL}/how-it-works`,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: 'How in-browser PDF processing works',
          description: 'Explaining local WebAssembly client-side PDF document manipulation.',
          publisher: {
            '@type': 'Organization',
            name: 'Paper Work',
            url: BASE_URL,
          },
        },
      ],
    };
  }

  if (cleanPath === '/faq') {
    return {
      title: 'PDF Editor FAQ - Privacy, Safety & Limits | Paper Work',
      description: 'Frequently asked questions about Paper Work: zero-upload security, offline usage, file size handling, and browser compatibility.',
      canonical: `${BASE_URL}/faq`,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: 'Is Paper Work completely free to use?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Yes. Every tool is 100% free with no trial periods or watermarks.',
              },
            },
            {
              '@type': 'Question',
              name: 'Do my files ever touch your servers?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'No. Paper Work operates entirely inside your web browser. There is no backend server receiving your documents.',
              },
            },
            {
              '@type': 'Question',
              name: 'Can I use Paper Work while offline?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Yes. Paper Work is a PWA that caches all necessary application code locally in your browser.',
              },
            },
          ],
        },
      ],
    };
  }

  if (cleanPath === '/about') {
    return {
      title: 'About Paper Work - The Story & Mission | Paper Work',
      description: 'Why we built Paper Work: a fast, honest document utility without cloud upload funnels, subscription traps, or tracking.',
      canonical: `${BASE_URL}/about`,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: 'About Paper Work',
          url: `${BASE_URL}/about`,
        },
      ],
    };
  }

  if (cleanPath === '/contact') {
    return {
      title: 'Contact Support | Paper Work',
      description: 'Get in touch with the Paper Work team for bug reports, feedback, and questions.',
      canonical: `${BASE_URL}/contact`,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'ContactPage',
          name: 'Contact Paper Work',
          url: `${BASE_URL}/contact`,
        },
      ],
    };
  }

  if (cleanPath === '/privacy') {
    return {
      title: 'Privacy Policy | Paper Work',
      description: 'Strict privacy policy: zero file uploads, no accounts, local IndexedDB storage, and no tracking cookies.',
      canonical: `${BASE_URL}/privacy`,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'Paper Work Privacy Policy',
          url: `${BASE_URL}/privacy`,
        },
      ],
    };
  }

  if (cleanPath === '/terms') {
    return {
      title: 'Terms of Use | Paper Work',
      description: 'Terms of service and legal agreement for the Paper Work browser application.',
      canonical: `${BASE_URL}/terms`,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'Paper Work Terms of Use',
          url: `${BASE_URL}/terms`,
        },
      ],
    };
  }

  if (cleanPath === '/security-model') {
    return {
      title: 'Security Model & Architecture | Paper Work',
      description: 'Learn how Paper Work processes PDFs 100% locally with zero server uploads, origin isolation, strict CSP, and verifiable privacy.',
      canonical: `${BASE_URL}/security-model`,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'Paper Work Security Model',
          url: `${BASE_URL}/security-model`,
        },
      ],
    };
  }

  if (cleanPath === '/404') {
    return {
      title: 'Page Not Found - 404 | Paper Work',
      description: 'This page wandered off. Return to the Paper Work home page or open the PDF editor.',
      canonical: `${BASE_URL}/404`,
      jsonLd: [],
    };
  }

  // 4. Check Tool Pages
  const toolSlug = cleanPath.replace(/^\//, '');
  const matchedTool = toolsData.find(t => t.slug === toolSlug);

  if (matchedTool) {
    return {
      title: matchedTool.title,
      description: matchedTool.metaDescription,
      canonical: `${BASE_URL}/${matchedTool.slug}`,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: `${matchedTool.name} - Paper Work`,
          applicationCategory: 'UtilityApplication',
          operatingSystem: 'All',
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD',
          },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: matchedTool.faqs.map(f => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: f.answer,
            },
          })),
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'Home',
              item: `${BASE_URL}/`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: matchedTool.name,
              item: `${BASE_URL}/${matchedTool.slug}`,
            },
          ],
        },
      ],
    };
  }

  // Fallback
  return {
    title: 'Paper Work - Private, In-Browser PDF Editor',
    description: 'Edit and manage PDFs entirely in your browser with zero server uploads.',
    canonical: `${BASE_URL}${cleanPath}`,
    jsonLd: [],
  };
}
