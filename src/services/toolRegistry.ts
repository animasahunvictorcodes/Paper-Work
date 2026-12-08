/**
 * Feature-Module Registry (Requirement 0.3)
 *
 * Central directory of every tool, declaring:
 * - Identification & metadata
 * - Semantic icon key
 * - Functional category (Organize, Edit, Sign and Fill, Secure, Convert, Scan)
 * - Supported entry points across mobile & desktop shells
 * - Technical requirements (secure context, camera, WASM, workers)
 * - Bundle/asset sizes and licensing
 */

export type ToolCategory =
  | 'organize'
  | 'edit'
  | 'sign'
  | 'secure'
  | 'convert'
  | 'scan';

export type ToolEntryPoint =
  | 'launcher'
  | 'quick-actions'
  | 'more-sheet'
  | 'desktop-tab'
  | 'desktop-toolbar';

export interface ToolRequirement {
  secureContext?: boolean; // HTTPS required (e.g. camera)
  camera?: boolean;
  wasm?: boolean;
  workers?: boolean;
}

export interface ToolDefinition {
  id: string;
  name: string;
  shortName?: string;
  description: string;
  icon: string;
  category: ToolCategory;
  entryPoints: ToolEntryPoint[];
  requirements: ToolRequirement;
  estimatedAssetSizeKb: number;
  license: string;
  marketingRoute?: string;
  editorToolId?: string;
  isReady: boolean;
}

export const CATEGORY_LABELS: Record<ToolCategory, string> = {
  organize: 'Organize',
  edit: 'Edit & Annotate',
  sign: 'Sign & Fill',
  secure: 'Secure & Optimize',
  convert: 'Convert & Export',
  scan: 'Scan & Search',
};

export const TOOL_REGISTRY: ToolDefinition[] = [
  // Category 1: Organize
  {
    id: 'organize',
    name: 'Organize Pages',
    shortName: 'Pages',
    description: 'Reorder, rotate, split, or delete pages with visual grid overview',
    icon: 'pages',
    category: 'organize',
    entryPoints: ['launcher', 'quick-actions', 'desktop-tab', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 18,
    license: 'MIT',
    marketingRoute: '/organize-pdf',
    editorToolId: 'organize',
    isReady: true,
  },
  {
    id: 'rotate',
    name: 'Rotate Pages',
    shortName: 'Rotate',
    description: 'Rotate individual pages or entire document clockwise or counterclockwise',
    icon: 'rotate',
    category: 'organize',
    entryPoints: ['launcher', 'quick-actions', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 8,
    license: 'MIT',
    marketingRoute: '/rotate-pdf',
    isReady: true,
  },
  {
    id: 'split',
    name: 'Split PDF',
    shortName: 'Split',
    description: 'Extract specific page ranges into separate standalone PDF documents',
    icon: 'split',
    category: 'organize',
    entryPoints: ['launcher', 'quick-actions', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 12,
    license: 'MIT',
    marketingRoute: '/split-pdf',
    isReady: true,
  },
  {
    id: 'crop',
    name: 'Crop Margins',
    shortName: 'Crop',
    description: 'Trim margins or adjust page visible bounds with live visual handles',
    icon: 'crop',
    category: 'organize',
    entryPoints: ['launcher', 'quick-actions', 'desktop-tab', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 14,
    license: 'MIT',
    marketingRoute: '/crop-pdf',
    editorToolId: 'crop',
    isReady: true,
  },
  {
    id: 'merge',
    name: 'Merge PDFs',
    shortName: 'Merge',
    description: 'Combine multiple PDF files into one continuous document',
    icon: 'merge',
    category: 'organize',
    entryPoints: ['launcher', 'quick-actions', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 16,
    license: 'MIT',
    marketingRoute: '/merge-pdf',
    isReady: true,
  },

  // Category 2: Edit & Annotate
  {
    id: 'edit-text',
    name: 'Edit Text',
    shortName: 'Edit',
    description: 'Tap text to modify existing words directly on the page in-place',
    icon: 'edit-text',
    category: 'edit',
    entryPoints: ['launcher', 'quick-actions', 'desktop-tab', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 26,
    license: 'MIT',
    marketingRoute: '/edit-pdf',
    editorToolId: 'edit-text',
    isReady: true,
  },
  {
    id: 'annotate',
    name: 'Annotate & Draw',
    shortName: 'Annotate',
    description: 'Highlight text, draw freehand lines, add rectangles, circles, and notes',
    icon: 'annotate',
    category: 'edit',
    entryPoints: ['launcher', 'quick-actions', 'desktop-tab', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 24,
    license: 'MIT',
    editorToolId: 'annotate',
    isReady: true,
  },
  {
    id: 'watermark',
    name: 'Watermark',
    shortName: 'Watermark',
    description: 'Overlay custom diagonal text, confidential notices, or logos',
    icon: 'watermark',
    category: 'edit',
    entryPoints: ['launcher', 'quick-actions', 'desktop-tab', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 12,
    license: 'MIT',
    marketingRoute: '/watermark-pdf',
    editorToolId: 'watermark',
    isReady: true,
  },
  {
    id: 'page-numbers',
    name: 'Page Numbers',
    shortName: 'Numbers',
    description: 'Add clean numbered headers, footers, and Bates pagination',
    icon: 'page-numbers',
    category: 'edit',
    entryPoints: ['launcher', 'quick-actions', 'desktop-tab', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 12,
    license: 'MIT',
    marketingRoute: '/add-page-numbers',
    editorToolId: 'page-numbers',
    isReady: true,
  },

  // Category 3: Sign & Fill
  {
    id: 'sign',
    name: 'Sign & Fill',
    shortName: 'Sign',
    description: 'Draw or type your signature and place onto any document page',
    icon: 'sign',
    category: 'sign',
    entryPoints: ['launcher', 'quick-actions', 'desktop-tab', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 20,
    license: 'MIT',
    marketingRoute: '/sign-pdf',
    editorToolId: 'sign',
    isReady: true,
  },
  {
    id: 'make-fillable',
    name: 'Make Fillable (Form Builder)',
    shortName: 'Forms',
    description: 'Add interactive text inputs, checkboxes, radio groups, and dropdowns',
    icon: 'form',
    category: 'sign',
    entryPoints: ['launcher', 'quick-actions', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 24,
    license: 'MIT',
    isReady: true,
  },

  // Category 4: Secure & Optimize
  {
    id: 'redact',
    name: 'Redact (Blackout)',
    shortName: 'Redact',
    description: 'Permanently remove text, coordinates, and metadata with rasterization',
    icon: 'redact',
    category: 'secure',
    entryPoints: ['launcher', 'quick-actions', 'desktop-tab', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 22,
    license: 'MIT',
    marketingRoute: '/redact-pdf',
    editorToolId: 'redact',
    isReady: true,
  },
  {
    id: 'smart-redact',
    name: 'Smart Redact (Patterns)',
    shortName: 'Smart Redact',
    description: 'Batch-detect emails, phone numbers, SSNs, and custom regex for redaction',
    icon: 'smart-redact',
    category: 'secure',
    entryPoints: ['launcher', 'quick-actions', 'more-sheet'],
    requirements: { workers: true },
    estimatedAssetSizeKb: 18,
    license: 'MIT',
    isReady: true,
  },
  {
    id: 'compress',
    name: 'Compress PDF',
    shortName: 'Compress',
    description: 'Shrink document file size with image recompression and font deduping',
    icon: 'compress',
    category: 'secure',
    entryPoints: ['launcher', 'quick-actions', 'desktop-tab', 'more-sheet'],
    requirements: { workers: true },
    estimatedAssetSizeKb: 28,
    license: 'MIT',
    marketingRoute: '/compress-pdf',
    editorToolId: 'compress',
    isReady: true,
  },
  {
    id: 'clean-doc',
    name: 'Clean Document (Sanitize)',
    shortName: 'Sanitize',
    description: 'Strip hidden XMP metadata, tracking scripts, embedded files, and annotations',
    icon: 'shield',
    category: 'secure',
    entryPoints: ['launcher', 'quick-actions', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 14,
    license: 'MIT',
    isReady: true,
  },
  {
    id: 'protect',
    name: 'Password Protect',
    shortName: 'Protect',
    description: 'Encrypt PDF with AES-256 standard and set permissions',
    icon: 'lock',
    category: 'secure',
    entryPoints: ['launcher', 'quick-actions', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 16,
    license: 'MIT',
    marketingRoute: '/protect-pdf',
    isReady: true,
  },
  {
    id: 'unlock',
    name: 'Unlock PDF',
    shortName: 'Unlock',
    description: 'Remove password restrictions from PDF documents you own',
    icon: 'unlock',
    category: 'secure',
    entryPoints: ['launcher', 'quick-actions', 'desktop-tab', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 12,
    license: 'MIT',
    marketingRoute: '/unlock-pdf',
    editorToolId: 'unlock',
    isReady: true,
  },

  // Category 5: Convert & Export
  {
    id: 'convert',
    name: 'Convert PDF',
    shortName: 'Convert',
    description: 'Convert PDF pages to PNG/JPG or images into a clean PDF',
    icon: 'convert',
    category: 'convert',
    entryPoints: ['launcher', 'quick-actions', 'desktop-tab', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 16,
    license: 'MIT',
    marketingRoute: '/pdf-to-image',
    editorToolId: 'convert',
    isReady: true,
  },
  {
    id: 'flatten',
    name: 'Flatten PDF',
    shortName: 'Flatten',
    description: 'Merge all annotations, form fields, and layers permanently into base page',
    icon: 'flatten',
    category: 'convert',
    entryPoints: ['launcher', 'quick-actions', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 10,
    license: 'MIT',
    marketingRoute: '/flatten-pdf',
    isReady: true,
  },
  {
    id: 'compare',
    name: 'Compare PDFs',
    shortName: 'Compare',
    description: 'Visual side-by-side and textual difference highlighting between two files',
    icon: 'compare',
    category: 'convert',
    entryPoints: ['launcher', 'quick-actions', 'more-sheet'],
    requirements: { workers: true },
    estimatedAssetSizeKb: 22,
    license: 'MIT',
    isReady: true,
  },
  {
    id: 'validate-repair',
    name: 'Validate & Repair PDF',
    shortName: 'Repair',
    description: 'Run structural PDF checks and rebuild damaged cross-reference tables',
    icon: 'shield',
    category: 'secure',
    entryPoints: ['launcher', 'quick-actions', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 10,
    license: 'MIT',
    isReady: true,
  },
  {
    id: 'image-tools',
    name: 'Image Compress & Resize',
    shortName: 'Images',
    description: 'Resize and shrink JPG, PNG, and WebP images locally',
    icon: 'image',
    category: 'convert',
    entryPoints: ['launcher', 'quick-actions', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 8,
    license: 'MIT',
    isReady: true,
  },
  {
    id: 'html-to-pdf',
    name: 'HTML to PDF',
    shortName: 'HTML→PDF',
    description: 'Convert pasted HTML markup into a clean paginated PDF',
    icon: 'convert',
    category: 'convert',
    entryPoints: ['launcher', 'quick-actions', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 8,
    license: 'MIT',
    isReady: true,
  },
  {
    id: 'text-tools',
    name: 'Text Utilities',
    shortName: 'Text Tools',
    description: 'Line breaks, whitespace, plain text, word counter, duplicates, case, number-to-words, notepad & lorem',
    icon: 'edit',
    category: 'edit',
    entryPoints: ['launcher', 'quick-actions', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 10,
    license: 'MIT',
    isReady: true,
  },

  // Category 6: Scan & AI
  {
    id: 'scan',
    name: 'Camera Document Scanner',
    shortName: 'Scan',
    description: 'Capture physical receipts or contracts with perspective quad correction',
    icon: 'camera',
    category: 'scan',
    entryPoints: ['launcher', 'quick-actions', 'more-sheet'],
    requirements: { camera: true, secureContext: true },
    estimatedAssetSizeKb: 15,
    license: 'MIT',
    isReady: true,
  },
  {
    id: 'ocr',
    name: 'OCR (Searchable PDF)',
    shortName: 'OCR',
    description: 'Extract text layer from scanned pages with self-hosted on-device engine',
    icon: 'ocr',
    category: 'scan',
    entryPoints: ['launcher', 'quick-actions', 'more-sheet'],
    requirements: { wasm: true, workers: true },
    estimatedAssetSizeKb: 34,
    license: 'Apache-2.0',
    isReady: true,
  },
  {
    id: 'ask-clip',
    name: 'Find in Document',
    shortName: 'Find in Doc',
    description: 'Private 100% on-device search, summary highlights, and passage citations',
    icon: 'sparkles',
    category: 'scan',
    entryPoints: ['launcher', 'quick-actions', 'desktop-toolbar', 'more-sheet'],
    requirements: {},
    estimatedAssetSizeKb: 15,
    license: 'MIT',
    isReady: true,
  },
];

export class ToolRegistryService {
  getAllTools(): ToolDefinition[] {
    return TOOL_REGISTRY;
  }

  getToolsByCategory(category: ToolCategory): ToolDefinition[] {
    return TOOL_REGISTRY.filter((t) => t.category === category);
  }

  getToolById(id: string): ToolDefinition | undefined {
    return TOOL_REGISTRY.find((t) => t.id === id);
  }

  searchTools(query: string): ToolDefinition[] {
    const q = query.trim().toLowerCase();
    if (!q) return TOOL_REGISTRY;

    return TOOL_REGISTRY.filter((t) => {
      return (
        t.name.toLowerCase().includes(q) ||
        (t.shortName && t.shortName.toLowerCase().includes(q)) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    });
  }

  getEntryPointsFor(entryPoint: ToolEntryPoint): ToolDefinition[] {
    return TOOL_REGISTRY.filter((t) => t.entryPoints.includes(entryPoint));
  }
}

export const toolRegistry = new ToolRegistryService();
