import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams, Navigate, useNavigate } from 'react-router-dom';
import { getToolBySlug, toolsData, ToolItem } from '../data/tools';
import { StampBadge } from '../components/brand/StampBadge';
import { useEditorStore } from '../store/editorStore';
import { ToolMiniDemo } from '../components/brand/ToolMiniDemo';

const MergeQuickFlow = React.lazy(() =>
  import('../components/tools/MergeQuickFlow').then((m) => ({ default: m.MergeQuickFlow }))
);
const SplitQuickFlow = React.lazy(() =>
  import('../components/tools/SplitQuickFlow').then((m) => ({ default: m.SplitQuickFlow }))
);
const OrganizeQuickFlow = React.lazy(() =>
  import('../components/tools/OrganizeQuickFlows').then((m) => ({ default: m.OrganizeQuickFlow }))
);
const CompressQuickFlow = React.lazy(() =>
  import('../components/tools/CompressQuickFlow').then((m) => ({ default: m.CompressQuickFlow }))
);
const ImagesToPdfQuickFlow = React.lazy(() =>
  import('../components/tools/ImagesToPdfQuickFlow').then((m) => ({ default: m.ImagesToPdfQuickFlow }))
);
const TextToPdfQuickFlow = React.lazy(() =>
  import('../components/tools/TextToPdfQuickFlow').then((m) => ({ default: m.TextToPdfQuickFlow }))
);
const PdfToImageQuickFlow = React.lazy(() =>
  import('../components/tools/PdfToImageQuickFlow').then((m) => ({ default: m.PdfToImageQuickFlow }))
);
const PdfToTextQuickFlow = React.lazy(() =>
  import('../components/tools/PdfToTextQuickFlow').then((m) => ({ default: m.PdfToTextQuickFlow }))
);
const WatermarkQuickFlow = React.lazy(() =>
  import('../components/tools/WatermarkQuickFlow').then((m) => ({ default: m.WatermarkQuickFlow }))
);
const SecurityQuickFlow = React.lazy(() =>
  import('../components/tools/SecurityQuickFlows').then((m) => ({ default: m.SecurityQuickFlow }))
);

const QUICK_FLOW_SLUGS = new Set([
  'merge-pdf',
  'split-pdf',
  'delete-pdf-pages',
  'extract-pdf-pages',
  'rotate-pdf',
  'crop-pdf',
  'add-page-numbers',
  'flatten-pdf',
  'compress-pdf',
  'image-to-pdf',
  'txt-to-pdf',
  'pdf-to-image',
  'pdf-to-text',
  'watermark-pdf',
  'protect-pdf',
  'unlock-pdf',
]);
import { clipCopy } from '../copy';
import { updateClipSituation } from '../clip/situationStore';
import {
  ArrowRight,
  ChevronDown,
  ShieldCheck,
  CheckCircle2,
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
  Upload,
  FileText,
  RotateCcw,
  Layers,
  Trash2,
  Lock,
  Sparkles,
} from 'lucide-react';

const iconMap: Record<string, React.ReactNode> = {
  FileSpreadsheet: <FileSpreadsheet className="w-6 h-6 text-accent" />,
  Scissors: <Scissors className="w-6 h-6 text-accent" />,
  Minimize2: <Minimize2 className="w-6 h-6 text-accent" />,
  Edit3: <Edit3 className="w-6 h-6 text-accent" />,
  PenTool: <PenTool className="w-6 h-6 text-accent" />,
  RotateCw: <RotateCw className="w-6 h-6 text-accent" />,
  Crop: <Crop className="w-6 h-6 text-accent" />,
  ShieldAlert: <ShieldAlert className="w-6 h-6 text-accent" />,
  Stamp: <Stamp className="w-6 h-6 text-accent" />,
  ListOrdered: <ListOrdered className="w-6 h-6 text-accent" />,
  Unlock: <Unlock className="w-6 h-6 text-accent" />,
  Image: <Image className="w-6 h-6 text-accent" />,
  FileImage: <FileImage className="w-6 h-6 text-accent" />,
  LayoutGrid: <LayoutGrid className="w-6 h-6 text-accent" />,
  Layers: <Layers className="w-6 h-6 text-accent" />,
  Trash2: <Trash2 className="w-6 h-6 text-accent" />,
  Lock: <Lock className="w-6 h-6 text-accent" />,
  FileText: <FileText className="w-6 h-6 text-accent" />,
};

interface ToolPageProps {
  tool?: ToolItem;
}

function getTargetEditorUrl(tool: ToolItem): string {
  if (tool.slug === 'flatten-pdf') return '/editor?tool=convert&mode=flatten';
  if (tool.slug === 'pdf-to-text' || tool.slug === 'txt-to-pdf') return '/editor?tool=convert&mode=text';
  if (tool.slug === 'pdf-to-image') return '/editor?tool=convert&mode=to-image';
  if (tool.slug === 'image-to-pdf') return '/editor?tool=convert&mode=to-pdf';
  if (tool.slug === 'delete-pdf-pages') return '/editor?tool=organize&action=delete';
  if (tool.slug === 'extract-pdf-pages') return '/editor?tool=organize&action=extract';
  if (tool.slug === 'protect-pdf') return '/editor?tool=protect';
  return `/editor?tool=${tool.toolKey}`;
}

export const ToolPage: React.FC<ToolPageProps> = ({ tool: propTool }) => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const tool = propTool || (slug ? getToolBySlug(slug) : undefined);

  const { pdfBytes, fileName, setDocument, resetEditor, setActiveTool } = useEditorStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  if (!tool) {
    return <Navigate to="/404" replace />;
  }

  const baseEditorUrl = getTargetEditorUrl(tool);
  const sampleEditorUrl = `${baseEditorUrl}${baseEditorUrl.includes('?') ? '&' : '?'}sample=1`;
  const honestNote =
    tool.slug === 'sign-pdf'
      ? clipCopy.remarks.toolPageSignHonest.text
      : tool.slug === 'unlock-pdf' || tool.slug === 'protect-pdf'
      ? clipCopy.remarks.toolPageUnlockHonest.text
      : tool.slug === 'redact-pdf'
      ? clipCopy.remarks.toolPageSerious.text
      : null;

  const relatedTools = tool.relatedSlugs
    .map(s => getToolBySlug(s))
    .filter((t): t is ToolItem => !!t);

  const handleFileDrop = async (files: FileList) => {
    if (!files || files.length === 0) return;
    setIsReading(true);

    try {
      resetEditor();
      const { pdfRenderer } = await import('../services/pdfRenderer');
      pdfRenderer.clearCache();

      const fileArray = Array.from(files);
      const isImage = (f: File) =>
        f.type.startsWith('image/') || /\.(png|jpe?g|webp|avif|bmp|gif)$/i.test(f.name);
      const isImgTask = tool.slug === 'image-to-pdf' || fileArray.every(isImage);

      if (isImgTask) {
        const { convertImagesToPdf } = await import('../services/imageToPdf');
        const converted = await convertImagesToPdf(fileArray);
        setDocument(converted.fileName, converted.pdfBytes, converted.pageCount);
        setActiveTool('organize');
        navigate('/editor?tool=organize');
        return;
      }

      const file = files[0];
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const proxy = await pdfRenderer.loadDocument(bytes);

      setDocument(file.name, bytes, proxy.numPages);
      setActiveTool(tool.toolKey as any);
      navigate(getTargetEditorUrl(tool));
    } catch (err) {
      console.warn('Could not load dropped file:', err);
      navigate(getTargetEditorUrl(tool));
    } finally {
      setIsReading(false);
    }
  };

  return (
    <div className="flex flex-col w-full">
      {/* 1. Header / Hero section */}
      <section data-tool-section="overview" className="py-16 md:py-20 border-b border-paper-200 dark:border-paper-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex items-center gap-2">
            <StampBadge rotation={-2} variant="accent">
              Private Tool
            </StampBadge>
            <span className="text-xs font-sans text-paper-500">100% In-Browser</span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-paper-900 dark:text-paper-100 leading-tight">
            {tool.h1}
          </h1>

          <p className="text-base sm:text-lg text-paper-600 dark:text-paper-400 leading-relaxed max-w-2xl">
            {tool.intro}
          </p>

          {honestNote && (
            <div
              data-testid="tool-honest-note"
              className="p-3 rounded-lg bg-paper-100 dark:bg-paper-900 border border-paper-300 dark:border-paper-700 text-xs font-sans text-paper-700 dark:text-paper-300 flex items-center gap-2 max-w-2xl"
            >
              <ShieldCheck className="w-4 h-4 text-paper-600 dark:text-paper-400 shrink-0" />
              <span>{honestNote}</span>
            </div>
          )}

          {/* Direct actions: Open in editor & Try with sample */}
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={baseEditorUrl}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-accent hover:bg-accent-hover rounded shadow-flat-sm transition-colors focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span>{clipCopy.labels.openInEditor}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to={sampleEditorUrl}
              data-testid="tool-try-sample-link"
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-paper-900 dark:text-paper-100 bg-white dark:bg-paper-900 hover:bg-paper-200 dark:hover:bg-paper-800 border border-paper-300 dark:border-paper-700 rounded transition-colors focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Sparkles className="w-4 h-4 text-accent" />
              <span>{clipCopy.labels.tryWithSample}</span>
            </Link>
          </div>

          {/* Active document pill notification if user has an existing document */}
          {pdfBytes && fileName && (
            <div className="p-3.5 rounded-lg bg-paper-100 dark:bg-paper-900 border border-paper-300 dark:border-paper-700 flex flex-wrap items-center justify-between gap-3 text-xs font-sans">
              <div className="flex items-center gap-2 text-paper-700 dark:text-paper-300">
                <FileText className="w-4 h-4 text-accent shrink-0" />
                <span>
                  Currently open: <strong className="text-paper-900 dark:text-paper-100">{fileName}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to={getTargetEditorUrl(tool)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 rounded font-bold hover:opacity-90 transition-opacity"
                >
                  <span>Use {fileName}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <button
                  onClick={() => resetEditor()}
                  className="px-2.5 py-1.5 text-paper-700 dark:text-paper-300 hover:text-red-600 dark:hover:text-red-400 bg-white dark:bg-paper-800 rounded border border-paper-300 dark:border-paper-700 font-semibold transition-colors"
                  title="Clear previous document and start fresh"
                >
                  Start fresh
                </button>
              </div>
            </div>
          )}

          {/* 3-Second Looping Mini Demo with Clip holding tool prop */}
          <ToolMiniDemo slug={tool.slug} toolName={tool.name} />

          {/* Primary Tool Dropzone: Lazy inline quick-flow for migrated tools, drop-to-editor otherwise */}
          {isHydrated && QUICK_FLOW_SLUGS.has(tool.slug) ? (
            <React.Suspense
              fallback={
                <div className="p-8 rounded-xl border-2 border-dashed border-paper-300 dark:border-paper-700 text-center text-xs text-paper-500">
                  Loading local tool...
                </div>
              }
            >
              {tool.slug === 'merge-pdf' && <MergeQuickFlow />}
              {tool.slug === 'split-pdf' && <SplitQuickFlow />}
              {tool.slug === 'delete-pdf-pages' && <OrganizeQuickFlow kind="delete" />}
              {tool.slug === 'extract-pdf-pages' && <OrganizeQuickFlow kind="extract" />}
              {tool.slug === 'rotate-pdf' && <OrganizeQuickFlow kind="rotate" />}
              {tool.slug === 'crop-pdf' && <OrganizeQuickFlow kind="crop" />}
              {tool.slug === 'add-page-numbers' && <OrganizeQuickFlow kind="page-numbers" />}
              {tool.slug === 'flatten-pdf' && <OrganizeQuickFlow kind="flatten" />}
              {tool.slug === 'compress-pdf' && <CompressQuickFlow />}
              {tool.slug === 'image-to-pdf' && <ImagesToPdfQuickFlow />}
              {tool.slug === 'txt-to-pdf' && <TextToPdfQuickFlow />}
              {tool.slug === 'pdf-to-image' && <PdfToImageQuickFlow />}
              {tool.slug === 'pdf-to-text' && <PdfToTextQuickFlow />}
              {tool.slug === 'watermark-pdf' && <WatermarkQuickFlow />}
              {tool.slug === 'protect-pdf' && <SecurityQuickFlow mode="protect" />}
              {tool.slug === 'unlock-pdf' && <SecurityQuickFlow mode="unlock" />}
            </React.Suspense>
          ) : (
            <>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  if (e.dataTransfer.files) handleFileDrop(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`p-8 sm:p-12 rounded-xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center text-center ${
                  isDragOver
                    ? 'border-accent bg-accent/5 dark:bg-accent/10 scale-[1.01]'
                    : 'border-paper-400 dark:border-paper-700 hover:border-paper-900 dark:hover:border-paper-400 bg-paper-100/50 dark:bg-paper-900/50'
                }`}
              >
                <div className="w-12 h-12 rounded bg-paper-200 dark:bg-paper-800 flex items-center justify-center mb-3">
                  <Upload className="w-6 h-6 text-accent" />
                </div>
                <h3 className="text-base sm:text-lg font-black text-paper-900 dark:text-paper-100 mb-1">
                  {isReading
                    ? tool.slug === 'image-to-pdf'
                      ? 'Converting images to PDF...'
                      : 'Reading PDF...'
                    : tool.slug === 'image-to-pdf'
                    ? 'Drop images to convert to PDF (PNG, JPG, WebP), or browse'
                    : `Drop a PDF to ${tool.name.toLowerCase()} here, or browse`}
                </h3>
                <p className="text-xs text-paper-500 max-w-sm mb-4">
                  {tool.slug === 'image-to-pdf'
                    ? 'Creates a multi-page PDF directly on your device. Zero server uploads.'
                    : 'Runs 100% inside your browser. Your document is never uploaded to any server.'}
                </p>
                <span className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-accent hover:bg-accent-hover rounded shadow-flat-sm active:translate-x-0.5 active:translate-y-0.5 transition-all">
                  <span>{tool.slug === 'image-to-pdf' ? 'Select Images' : 'Select PDF File'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>

              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                accept={
                  tool.slug === 'image-to-pdf'
                    ? 'image/png,image/jpeg,image/webp,image/avif,image/bmp,application/pdf'
                    : 'application/pdf,image/jpeg,image/png,image/webp'
                }
                multiple={tool.slug === 'image-to-pdf' || tool.slug === 'merge-pdf'}
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) handleFileDrop(e.target.files);
                }}
              />

              <div className="text-xs font-sans text-paper-500 flex items-center gap-2 pt-1">
                <ShieldCheck className="w-4 h-4 text-accent" />
                <span>Files stay in your browser. No server uploads.</span>
              </div>
            </>
          )}
        </div>
      </section>

      {/* 2. 3-Step "How to [do task]" Section */}
      <section id="tool-steps" data-tool-section="steps" className="py-16 bg-paper-100 dark:bg-paper-900/40 border-b border-paper-200 dark:border-paper-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10">
            <span className="text-xs font-heading font-bold uppercase tracking-wider text-accent">
              Step-by-Step
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-paper-900 dark:text-paper-100 mt-1">
              How to {tool.name.toLowerCase()} in your browser
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {tool.steps.map((step, idx) => (
              <div
                key={idx}
                className="p-5 rounded-lg border-2 border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-950 space-y-2"
              >
                <div className="font-sans text-xl font-black text-accent">
                  0{idx + 1}
                </div>
                <p className="text-xs sm:text-sm text-paper-700 dark:text-paper-300 leading-relaxed font-medium">
                  {step}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Benefit Points */}
      <section data-tool-section="benefits" className="py-16 border-b border-paper-200 dark:border-paper-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10">
            <span className="text-xs font-heading font-bold uppercase tracking-wider text-accent">
              Core Benefits
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-paper-900 dark:text-paper-100 mt-1">
              Why use Paper Work for {tool.name.toLowerCase()}?
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {tool.benefits.map((benefit, idx) => (
              <div
                key={idx}
                className="p-5 rounded border border-paper-300 dark:border-paper-800 space-y-2"
              >
                <div className="flex items-center gap-2 font-bold text-base text-paper-900 dark:text-paper-100">
                  <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />
                  <span>{benefit.title}</span>
                </div>
                <p className="text-xs sm:text-sm text-paper-600 dark:text-paper-400 leading-relaxed">
                  {benefit.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. FAQs specific to that tool */}
      <section data-tool-section="faq" className="py-16 bg-paper-100 dark:bg-paper-900/40 border-b border-paper-200 dark:border-paper-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10">
            <span className="text-xs font-heading font-bold uppercase tracking-wider text-accent">
              Questions & Answers
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-paper-900 dark:text-paper-100 mt-1">
              {tool.name} FAQ
            </h2>
          </div>

          <div className="space-y-3">
            {tool.faqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={idx}
                  className="border-b border-paper-200 dark:border-paper-800 pb-3"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => {
                      const nextIdx = isOpen ? null : idx;
                      setOpenFaqIndex(nextIdx);
                      updateClipSituation({
                        faqItemOpen: nextIdx !== null,
                        ...(nextIdx === null ? { lastFaqClosedAt: Date.now() } : {}),
                      });
                    }}
                    className="w-full min-h-[44px] flex items-center justify-between text-left gap-4 font-bold text-base text-paper-900 dark:text-paper-100 hover:text-accent transition-colors py-1 focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-paper-500 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-accent' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pt-2 text-xs sm:text-sm text-paper-600 dark:text-paper-400 leading-relaxed">
                      {faq.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Related Tools Section */}
      {relatedTools.length > 0 && (
        <section data-tool-section="related" className="py-16 border-b border-paper-200 dark:border-paper-800">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-8">
              <span className="text-xs font-heading font-bold uppercase tracking-wider text-accent">
                Unified Workspace
              </span>
              <h2 className="text-2xl font-black text-paper-900 dark:text-paper-100 mt-1">
                Related PDF Tools
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {relatedTools.map(rel => (
                <Link
                  key={rel.slug}
                  to={`/${rel.slug}`}
                  className="p-4 rounded border border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-950 hover:border-paper-900 dark:hover:border-paper-200 group transition-all"
                >
                  <div className="w-8 h-8 rounded border border-paper-200 dark:border-paper-800 flex items-center justify-center mb-2">
                    {iconMap[rel.iconName] || <Edit3 className="w-4 h-4 text-accent" />}
                  </div>
                  <h3 className="font-bold text-sm text-paper-900 dark:text-paper-100 group-hover:text-accent">
                    {rel.name}
                  </h3>
                  <p className="text-[11px] text-paper-500 line-clamp-2 mt-1">
                    {rel.shortDesc}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. Bottom CTA Band */}
      <section data-tool-section="cta" className="py-16 bg-paper-100 dark:bg-paper-900/60">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-4">
          <h2 className="text-2xl sm:text-3xl font-black text-paper-900 dark:text-paper-100">
            Start using {tool.name} right now.
          </h2>
          <p className="text-xs sm:text-sm text-paper-500">
            No signup. No downloads needed. Everything stays in your browser.
          </p>
          <div className="pt-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-8 py-3.5 text-base font-bold text-white bg-accent hover:bg-accent-hover rounded shadow-flat active:translate-x-0.5 active:translate-y-0.5 transition-all"
            >
              <span>Choose PDF for {tool.name}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
