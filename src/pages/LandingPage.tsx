import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { Mascot } from '../components/brand/Mascot';
import { MascotExpression, MascotProp, MascotEffect, useMascot } from '../context/MascotContext';
import { useClipDraggable } from '../components/mascot/useClipDraggable';
import { StampPadPlayground } from '../components/mascot/StampPadPlayground';
import { sounds } from '../services/soundEffects';
import { StampBadge } from '../components/brand/StampBadge';
import { HeroSigningMockup } from '../components/brand/HeroSigningMockup';
import { ToolMiniDemo } from '../components/brand/ToolMiniDemo';
import { copy } from '../copy';
import { toolsData } from '../data/tools';
import { useEditorStore } from '../store/editorStore';
import { updateClipSituation, useClipSituation } from '../clip/situationStore';
import { useClipCommandRunner } from '../clip/commandRunner';
import { useI18n } from '../services/i18n';
import {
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
  Image as ImageIcon,
  FileImage,
  LayoutGrid,
  ShieldCheck,
  ArrowRight,
  Zap,
  Lock,
  Wifi,
  ChevronDown,
  ChevronUp,
  Search,
  X,
  Sparkles,
  Layers,
  Cpu,
  CheckCircle2,
  Moon,
  Hand,
  FileText,
  Trash2,
} from 'lucide-react';

const iconMap: Record<string, React.ReactNode> = {
  FileSpreadsheet: <FileSpreadsheet className="w-5 h-5 text-accent" />,
  Scissors: <Scissors className="w-5 h-5 text-accent" />,
  Minimize2: <Minimize2 className="w-5 h-5 text-accent" />,
  Edit3: <Edit3 className="w-5 h-5 text-accent" />,
  PenTool: <PenTool className="w-5 h-5 text-accent" />,
  RotateCw: <RotateCw className="w-5 h-5 text-accent" />,
  Crop: <Crop className="w-5 h-5 text-accent" />,
  ShieldAlert: <ShieldAlert className="w-5 h-5 text-accent" />,
  Stamp: <Stamp className="w-5 h-5 text-accent" />,
  ListOrdered: <ListOrdered className="w-5 h-5 text-accent" />,
  Unlock: <Unlock className="w-5 h-5 text-accent" />,
  Image: <ImageIcon className="w-5 h-5 text-accent" />,
  FileImage: <FileImage className="w-5 h-5 text-accent" />,
  LayoutGrid: <LayoutGrid className="w-5 h-5 text-accent" />,
  Layers: <Layers className="w-5 h-5 text-accent" />,
  Trash2: <Trash2 className="w-5 h-5 text-accent" />,
  Lock: <Lock className="w-5 h-5 text-accent" />,
  FileText: <FileText className="w-5 h-5 text-accent" />,
};

const FAQItem: React.FC<{ q: string; a: string }> = ({ q, a }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-paper-200 dark:border-paper-800 py-2">
      <button
        onClick={() => {
          const next = !open;
          setOpen(next);
          updateClipSituation({
            faqItemOpen: next,
            ...(next ? {} : { lastFaqClosedAt: Date.now() }),
          });
        }}
        className="w-full min-h-[44px] flex items-center justify-between text-left gap-4 group focus-visible:ring-2 focus-visible:ring-accent rounded-sm py-2"
        aria-expanded={open}
      >
        <span className="font-bold text-base sm:text-lg text-paper-900 dark:text-paper-100 group-hover:text-accent transition-colors">
          {q}
        </span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-accent shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-paper-400 shrink-0 group-hover:text-accent transition-colors" />
        )}
      </button>
      {open && (
        <div className="pt-2 text-sm text-paper-600 dark:text-paper-400 leading-relaxed animate-float-up">
          {a}
        </div>
      )}
    </div>
  );
};

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { setDocument, resetEditor } = useEditorStore();
  const { t, lang } = useI18n();
  const clipSituation = useClipSituation();
  const runClipCommand = useClipCommandRunner();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | 'organize' | 'security' | 'convert'>('all');
  const [heroArrivalWave, setHeroArrivalWave] = useState(() => !clipSituation.reducedMotion && !clipSituation.hushClip);
  const [playgroundState, setPlaygroundState] = useState<MascotExpression>('idle');
  const [playgroundProp, setPlaygroundProp] = useState<MascotProp>('none');
  const [playgroundEffect, setPlaygroundEffect] = useState<MascotEffect>('none');
  const [playgroundSpeech, setPlaygroundSpeech] = useState<string | null>('Watching your cursor.');
  const [isFlipping, setIsFlipping] = useState(false);
  const [propIndex, setPropIndex] = useState(0);
  const [pokeIdx, setPokeIdx] = useState(0);

  useEffect(() => {
    if (!heroArrivalWave) return;
    const t = window.setTimeout(() => setHeroArrivalWave(false), 1800);
    return () => window.clearTimeout(t);
  }, [heroArrivalWave]);

  const TOOL_PROPS: { prop: MascotProp; slug: string; label: string; speech: string }[] = [
    { prop: 'sign', slug: 'sign-pdf', label: 'Pen', speech: 'Need ink? Draw, type or scan.' },
    { prop: 'split', slug: 'split-pdf', label: 'Scissors', speech: 'Snip pages cleanly.' },
    { prop: 'redact', slug: 'redact-pdf', label: 'Marker', speech: 'Permanent black box redaction.' },
    { prop: 'compress', slug: 'compress-pdf', label: 'Press', speech: 'Squeeze bytes client-side.' },
    { prop: 'watermark', slug: 'watermark-pdf', label: 'Stamp', speech: 'CONFIDENTIAL stamp ready.' },
    { prop: 'unlock', slug: 'unlock-pdf', label: 'Key', speech: 'Decrypt passwords locally.' },
    { prop: 'image-to-pdf', slug: 'image-to-pdf', label: 'Photo', speech: 'Turn pictures into PDFs.' },
  ];

  const handleSelectExpression = (exp: MascotExpression) => {
    sounds.playPop();
    setPlaygroundState(exp);
    setPlaygroundEffect('none');
    if (exp === 'idle') setPlaygroundSpeech('Watching your cursor.');
    else if (exp === 'working') setPlaygroundSpeech('Processing pages locally.');
    else if (exp === 'happy') setPlaygroundSpeech('PDF ready for export!');
    else if (exp === 'confused') setPlaygroundSpeech('Wait, what format is this?');
    else if (exp === 'wave') setPlaygroundSpeech('Hi there! Need PDF help?');
    else if (exp === 'serious') setPlaygroundSpeech('Zero bytes leave this device.');
  };

  const handleDoFlip = () => {
    sounds.playExportChime();
    setIsFlipping(true);
    setPlaygroundState('delighted');
    setPlaygroundEffect('sparkle');
    setPlaygroundSpeech('Whoa! 360° of privacy.');
    setTimeout(() => {
      setIsFlipping(false);
      setPlaygroundEffect('none');
    }, 750);
  };

  const handleCycleProp = () => {
    sounds.playPaperRustle();
    const nextIdx = (propIndex + 1) % TOOL_PROPS.length;
    setPropIndex(nextIdx);
    const item = TOOL_PROPS[nextIdx];
    setPlaygroundProp(item.prop);
    setPlaygroundState('working');
    setPlaygroundEffect('none');
    setPlaygroundSpeech(item.speech);
  };

  const handleTakeNap = () => {
    sounds.playPop();
    setPlaygroundState('sleepy');
    setPlaygroundEffect('zzz');
    setPlaygroundProp('none');
    setPlaygroundSpeech('Zzz... wake me with a PDF...');
  };

  const POKE_QUIPS = [
    'Zero servers. That is our promise.',
    'I folded this corner myself.',
    '100% in your browser memory.',
    'Go ahead, unplug your Wi-Fi.',
    'No tracking. No accounts. Ever.',
    'Hey! That tickles.',
  ];

  const handlePokePlayground = () => {
    sounds.playPop();
    const next = (pokeIdx + 1) % POKE_QUIPS.length;
    setPokeIdx(next);
    setPlaygroundState('happy');
    setPlaygroundEffect('sparkle');
    setPlaygroundSpeech(POKE_QUIPS[next]);
    setTimeout(() => {
      setPlaygroundEffect('none');
    }, 2000);
  };
  const [loadingSample, setLoadingSample] = useState(false);

  // Feed Clip a file state (Section D.3)
  const [isDragOverHero, setIsDragOverHero] = useState(false);
  const [isFeedingClip, setIsFeedingClip] = useState(false);
  const [feedProgressText, setFeedProgressText] = useState('');
  const [dropNotice, setDropNotice] = useState<{
    type: 'error' | 'image' | 'multi-pdf' | 'multi-image' | 'large';
    message: string;
    files?: File[];
  } | null>(null);

  const { emit: emitMascot } = useMascot();

  // Prefetch editor chunk on CTA hover or dragover
  const prefetchEditor = () => {
    import('./EditorPage');
  };

  // Pick up & Drop Mascot with Screen Wall Collisions (Section D.5 & D.7)
  const {
    isDragging,
    dangleAngle,
    scaleTransform,
    isCollidingWall,
    screenPos,
    snappedCorner,
    resetClipPosition,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  } = useClipDraggable({
    enabled: true,
    onDropAction: (type, el) => {
      if (type === 'theme') {
        el.click();
      } else if (type === 'cta') {
        navigate('/editor');
      } else if (type === 'tool') {
        el.click();
      } else if (type === 'faq') {
        el.click();
      }
    },
  });

  // Handle file feeding to Clip
  const handleFileFeed = async (files: FileList | File[]) => {
    if (!files || files.length === 0) return;
    setIsFeedingClip(true);
    setFeedProgressText('Reading pages... 100% on this device');
    sounds.playPaperRustle();

    const fileArray = Array.from(files);
    const isImage = (f: File) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|avif|bmp|gif)$/i.test(f.name);

    // 0 bytes or corrupted
    if (fileArray[0].size === 0) {
      setIsFeedingClip(false);
      setDropNotice({
        type: 'error',
        message: 'This file is empty (0 bytes). Try another file.',
      });
      emitMascot('feed_empty', {
        expression: 'confused',
        speech: 'This file is empty. Try another file.',
        priority: 'error',
      });
      return;
    }

    // Images dropped
    if (fileArray.every(isImage)) {
      setIsFeedingClip(false);
      if (fileArray.length > 1) {
        setDropNotice({
          type: 'multi-image',
          message: `Found ${fileArray.length} images. Turn them into a single PDF?`,
          files: fileArray,
        });
      } else {
        setDropNotice({
          type: 'image',
          message: "That's an image, not a PDF. I can turn it into one.",
          files: fileArray,
        });
      }
      return;
    }

    // Multiple PDFs dropped
    const pdfFiles = fileArray.filter((f) => f.name.toLowerCase().endsWith('.pdf') || f.type === 'application/pdf');
    if (pdfFiles.length > 1) {
      setIsFeedingClip(false);
      setDropNotice({
        type: 'multi-pdf',
        message: `Found ${pdfFiles.length} PDFs. Combine and merge them?`,
        files: pdfFiles,
      });
      return;
    }

    // Not a PDF
    if (!pdfFiles.length) {
      setIsFeedingClip(false);
      setDropNotice({
        type: 'error',
        message: "That's not a PDF. Please drop a valid .pdf document.",
      });
      emitMascot('feed_non_pdf', {
        expression: 'confused',
        speech: "That's not a PDF. Images? I can turn them into one.",
        priority: 'error',
      });
      return;
    }

    const primaryFile = pdfFiles[0];

    // File over 50MB notice
    if (primaryFile.size > 50 * 1024 * 1024) {
      setFeedProgressText('File over 50 MB. Processing in local WebAssembly memory...');
    }

    try {
      resetEditor();
      const { pdfRenderer } = await import('../services/pdfRenderer');
      pdfRenderer.clearCache();
      const buffer = await primaryFile.arrayBuffer();
      const doc = await pdfRenderer.loadDocument(new Uint8Array(buffer));

      setDocument(primaryFile.name, new Uint8Array(buffer), doc.numPages);
      sounds.playStamp();
      emitMascot('feed_success', {
        expression: 'happy',
        effect: 'sparkle',
        speech: 'File loaded! Opening editor...',
        priority: 'success',
        duration: 2000,
      });

      navigate('/editor');
    } catch (err: any) {
      setIsFeedingClip(false);
      if (err?.name === 'PasswordException' || String(err).includes('password')) {
        // Continue to unlock prompt in editor
        navigate('/editor');
        return;
      }
      setDropNotice({
        type: 'error',
        message: "This file couldn't be opened. It may be corrupted or damaged.",
      });
      emitMascot('feed_corrupt', {
        expression: 'confused',
        speech: 'Damaged file. Try another file.',
        priority: 'error',
      });
    }
  };

  // Window drag & drop listener
  useEffect(() => {
    const handleWindowDragOver = (e: DragEvent) => {
      e.preventDefault();
      prefetchEditor();
    };
    const handleWindowDrop = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        handleFileFeed(e.dataTransfer.files);
      }
    };

    window.addEventListener('dragover', handleWindowDragOver);
    window.addEventListener('drop', handleWindowDrop);

    return () => {
      window.removeEventListener('dragover', handleWindowDragOver);
      window.removeEventListener('drop', handleWindowDrop);
    };
  }, []);

  const handleOpenSample = async () => {
    setLoadingSample(true);
    try {
      resetEditor();
      const { generateSamplePdf } = await import('../services/sampleDoc');
      const sample = await generateSamplePdf();
      setDocument(sample.fileName, sample.bytes, sample.pageCount);
      navigate('/editor');
    } catch (e) {
      navigate('/editor');
    } finally {
      setLoadingSample(false);
    }
  };

  // Group all 20 tools by category (Requirement 8)
  const organizeTools = useMemo(
    () =>
      toolsData.filter((t) =>
        [
          'merge-pdf',
          'split-pdf',
          'organize-pdf',
          'rotate-pdf',
          'crop-pdf',
          'edit-pdf',
          'delete-pdf-pages',
          'extract-pdf-pages',
          'add-page-numbers',
        ].includes(t.slug)
      ),
    []
  );
  const securityTools = useMemo(
    () =>
      toolsData.filter((t) =>
        ['sign-pdf', 'redact-pdf', 'watermark-pdf', 'protect-pdf', 'unlock-pdf'].includes(t.slug)
      ),
    []
  );
  const convertTools = useMemo(
    () =>
      toolsData.filter((t) =>
        ['compress-pdf', 'image-to-pdf', 'pdf-to-image', 'flatten-pdf', 'pdf-to-text', 'txt-to-pdf'].includes(
          t.slug
        )
      ),
    []
  );

  const filterList = (list: typeof toolsData) => {
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (t) => t.name.toLowerCase().includes(q) || t.shortDesc.toLowerCase().includes(q) || t.slug.includes(q)
    );
  };

  const filteredOrganize =
    activeCategory === 'all' || activeCategory === 'organize' ? filterList(organizeTools) : [];
  const filteredSecurity =
    activeCategory === 'all' || activeCategory === 'security' ? filterList(securityTools) : [];
  const filteredConvert =
    activeCategory === 'all' || activeCategory === 'convert' ? filterList(convertTools) : [];

  return (
    <div className="flex flex-col w-full">
      {/* ═══ 1. HERO (Base Tone) ═══ */}
      <section id="section-hero" className="relative overflow-hidden py-16 md:py-24 bg-paper-50 dark:bg-paper-950 border-b border-paper-200 dark:border-paper-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left: Text + CTAs */}
            <div className="lg:col-span-7 space-y-6">
              <div className="animate-float-up">
                <StampBadge rotation={-2} variant="accent">
                  Private &amp; In-Browser
                </StampBadge>
              </div>

              {/* Crisp Flat Heading: No red/cyan shadow */}
              <h1 className="animate-float-up-delay-1 text-[clamp(1.85rem,5.5vw,3.75rem)] font-black tracking-tight text-paper-900 dark:text-paper-100 leading-[1.08]">
                {lang === 'en' ? (
                  <>
                    PDF tools that{' '}
                    <span className="text-accent underline decoration-wavy decoration-accent/40 decoration-2">
                      mind their own business.
                    </span>
                  </>
                ) : (
                  t('brand.tagline')
                )}
              </h1>

              {/* Privacy Promise Location 1 */}
              <p className="animate-float-up-delay-2 text-base sm:text-lg text-paper-600 dark:text-paper-400 max-w-xl leading-relaxed">
                {t('brand.subheading')}
              </p>

              <div className="animate-float-up-delay-3 flex flex-wrap items-center gap-4 pt-1">
                <Link
                  to="/editor"
                  onMouseEnter={prefetchEditor}
                  onFocus={prefetchEditor}
                  data-clip-drop-target="cta"
                  data-clip-cta="primary"
                  data-clip-target="open-editor-btn"
                  data-clip-explain="Launch the full studio editor to organize, edit, annotate, and export."
                  className="inline-flex items-center gap-2 px-7 py-3.5 text-base font-black text-white bg-accent hover:bg-accent-hover rounded-lg shadow-flat active:translate-x-0.5 active:translate-y-0.5 transition-all focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span>{t('btn.openEditor')}</span>
                  <ArrowRight className="w-5 h-5" />
                </Link>

                <button
                  onClick={handleOpenSample}
                  disabled={loadingSample}
                  data-clip-target="try-sample-btn"
                  data-clip-explain="Generate and open a private sample contract in the editor."
                  className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-semibold text-paper-900 dark:text-paper-100 hover:bg-paper-200 dark:hover:bg-paper-800 border-2 border-paper-300 dark:border-paper-700 rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <Sparkles className="w-4 h-4 text-accent" />
                  <span>{loadingSample ? 'Creating sample...' : t('landing.trySample')}</span>
                </button>

                <Link
                  to="/how-it-works"
                  className="text-sm font-sans text-paper-600 dark:text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 underline decoration-dotted"
                >
                  {t('nav.howItWorks')}
                </Link>
              </div>

              <div className="animate-float-up-delay-4 flex items-center gap-2 text-xs font-sans text-paper-500 dark:text-paper-400">
                <ShieldCheck className="w-4 h-4 text-accent" />
                <span>{t('offline.reassurance')}</span>
              </div>

              {/* Popular Tools Quick Pills Bar */}
              <div className="animate-float-up-delay-4 pt-1">
                <div className="text-[11px] font-heading font-bold uppercase tracking-wider text-paper-500 dark:text-paper-400 mb-2">
                  {t('landing.popularTools')}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { label: 'Merge PDF', slug: 'merge-pdf', icon: FileSpreadsheet },
                    { label: 'Compress PDF', slug: 'compress-pdf', icon: Minimize2 },
                    { label: 'Sign & Fill', slug: 'sign-pdf', icon: PenTool },
                    { label: 'Edit Text', slug: 'edit-pdf', icon: Edit3 },
                    { label: 'Image to PDF', slug: 'image-to-pdf', icon: ImageIcon },
                    { label: 'Redact PDF', slug: 'redact-pdf', icon: ShieldAlert },
                  ].map((item) => (
                    <Link
                      key={item.slug}
                      to={`/${item.slug}`}
                      data-clip-drop-target="tool"
                      data-clip-explain={`Open ${item.label} tool`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-sans font-semibold bg-white dark:bg-paper-900 border border-paper-300 dark:border-paper-700 text-paper-800 dark:text-paper-200 hover:border-accent hover:text-accent shadow-xs transition-colors"
                    >
                      <item.icon className="w-3.5 h-3.5 text-accent" />
                      <span>{item.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Enlarged Clip (Feed a file & Draggable) + Autoplay Signing Mockup */}
            <div
              style={{ paddingTop: '24px' }}
              className="lg:col-span-5 flex flex-col items-center justify-center animate-float-up-delay-2 relative"
            >
              {/* Feed Clip / Draggable Mascot in Hero */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOverHero(true);
                  prefetchEditor();
                }}
                onDragLeave={() => setIsDragOverHero(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOverHero(false);
                  if (e.dataTransfer?.files) {
                    handleFileFeed(e.dataTransfer.files);
                  }
                }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                className={`flex items-center gap-3 mb-2 self-start pl-2 rounded-2xl transition-all cursor-grab active:cursor-grabbing ${
                  isDragOverHero
                    ? 'border-2 border-dashed border-accent p-2 bg-accent/10 shadow-lg'
                    : isDragging || snappedCorner
                    ? 'opacity-25 scale-95 border-2 border-dashed border-accent/40'
                    : 'border-2 border-transparent'
                }`}
                title="Feed Clip a PDF or drag Clip around"
              >
                <Mascot
                  state={
                    isDragOverHero
                      ? 'surprised'
                      : isFeedingClip
                      ? 'working'
                      : heroArrivalWave
                      ? 'wave'
                      : clipSituation.lingeringOnPrimaryCta
                      ? 'curious'
                      : 'idle'
                  }
                  prop={isDragOverHero ? 'none' : 'sign'}
                  pointDirection={
                    !isDragOverHero && !isFeedingClip && !heroArrivalWave && clipSituation.lingeringOnPrimaryCta
                      ? 'left'
                      : null
                  }
                  size={88}
                  interactive={!isDragging && !snappedCorner}
                  showSpeech={false}
                />
                <div className="flex flex-col gap-0.5">
                  <div className="bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 text-xs font-sans font-bold px-2.5 py-1 rounded shadow-sm rotate-[-3deg]">
                    {isDragOverHero
                      ? 'Drop to open'
                      : isFeedingClip
                      ? 'Reading pages...'
                      : clipSituation.hasSavedSession
                      ? 'Your last session is waiting.'
                      : 'Feed me a PDF or drag me'}
                  </div>
                  {clipSituation.hasSavedSession ? (
                    <div className="flex items-center gap-2 pl-1 pt-0.5">
                      <Link
                        to="/editor"
                        onMouseEnter={prefetchEditor}
                        className="text-[11px] font-sans font-bold text-accent hover:underline"
                      >
                        Restore session
                      </Link>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          runClipCommand('clear-saved-session');
                          resetEditor();
                        }}
                        className="text-[11px] font-sans text-paper-500 hover:text-paper-900 dark:hover:text-paper-100 underline"
                      >
                        Start fresh
                      </button>
                    </div>
                  ) : (
                    <span className="text-[10px] font-sans text-paper-500 pl-1">
                      {isDragging ? 'Dragging against walls...' : 'Drop PDF here or drag Clip around'}
                    </span>
                  )}
                </div>
              </div>

              {/* Dragging Portal: Renders on top of ALL screen elements via document.body */}
              {typeof document !== 'undefined' && (isDragging || snappedCorner) && createPortal(
                <div
                  style={{
                    position: 'fixed',
                    left: 0,
                    top: 0,
                    transform: `translate3d(${screenPos.x}px, ${screenPos.y}px, 0) rotate(${dangleAngle}deg) ${scaleTransform}`,
                    zIndex: 99999999,
                    pointerEvents: isDragging ? 'none' : 'auto',
                    transition: isDragging
                      ? isCollidingWall
                        ? 'transform 70ms cubic-bezier(0.1, 0.9, 0.2, 1)'
                        : 'none'
                      : 'transform 240ms cubic-bezier(0.2, 0.9, 0.3, 1.2)',
                  }}
                  onDoubleClick={resetClipPosition}
                  className="select-none will-change-transform filter drop-shadow-2xl cursor-grab active:cursor-grabbing group"
                >
                  <Mascot
                    state={isCollidingWall ? 'surprised' : isDragging ? 'surprised' : 'idle'}
                    prop="sign"
                    size={72}
                    interactive={!isDragging}
                    showSpeech={true}
                  />
                  {snappedCorner && !isDragging && (
                    <button
                      onClick={resetClipPosition}
                      className="absolute -bottom-6 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-paper-900/90 text-white dark:bg-paper-100 dark:text-paper-900 text-[10px] font-sans whitespace-nowrap shadow-md opacity-90 hover:opacity-100 transition-opacity"
                      title="Double-click to return home"
                    >
                      Dock back
                    </button>
                  )}
                </div>,
                document.body
              )}

              {/* Progress notice during file reading */}
              {isFeedingClip && (
                <div className="w-full text-xs font-sans font-semibold text-accent mb-2 px-2 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-accent" />
                  <span>{feedProgressText}</span>
                </div>
              )}

              {/* Edge Case Notice Banner (D.3) */}
              {dropNotice && (
                <div className="w-full mb-3 p-3 rounded-xl border-2 border-accent bg-paper-100 dark:bg-paper-900 shadow-flat text-xs font-sans space-y-2 animate-float-up">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-paper-900 dark:text-paper-100">
                      {dropNotice.message}
                    </span>
                    <button
                      onClick={() => setDropNotice(null)}
                      className="p-1 rounded text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 transition-colors"
                      aria-label="Dismiss notice"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-paper-200 dark:border-paper-800">
                    {(dropNotice.type === 'image' || dropNotice.type === 'multi-image') && dropNotice.files && (
                      <button
                        onClick={async () => {
                          const imgs = dropNotice.files!;
                          setDropNotice(null);
                          setIsFeedingClip(true);
                          setFeedProgressText('Converting images to PDF...');
                          const { convertImagesToPdf } = await import('../services/imageToPdf');
                          const res = await convertImagesToPdf(imgs);
                          setDocument(res.fileName, res.pdfBytes, res.pageCount);
                          navigate('/editor?tool=organize');
                        }}
                        className="px-3 py-1 rounded-md bg-accent text-white font-sans font-bold text-xs hover:bg-accent-hover transition-colors"
                      >
                        Convert to PDF
                      </button>
                    )}
                    {dropNotice.type === 'multi-pdf' && dropNotice.files && (
                      <button
                        onClick={async () => {
                          const pdfs = dropNotice.files!;
                          setDropNotice(null);
                          setIsFeedingClip(true);
                          setFeedProgressText('Loading first PDF into editor...');
                          const { pdfRenderer } = await import('../services/pdfRenderer');
                          const buf = await pdfs[0].arrayBuffer();
                          const doc = await pdfRenderer.loadDocument(new Uint8Array(buf));
                          setDocument(pdfs[0].name, new Uint8Array(buf), doc.numPages);
                          navigate('/editor?tool=organize');
                        }}
                        className="px-3 py-1 rounded-md bg-accent text-white font-sans font-bold text-xs hover:bg-accent-hover transition-colors"
                      >
                        Merge PDFs in Editor
                      </button>
                    )}
                    {dropNotice.type === 'error' && (
                      <button
                        onClick={() => {
                          setDropNotice(null);
                          navigate('/editor');
                        }}
                        className="px-3 py-1 rounded-md bg-paper-200 dark:bg-paper-800 text-paper-800 dark:text-paper-200 font-sans font-bold text-xs hover:bg-accent hover:text-white transition-colors"
                      >
                        Open Editor Directly
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Autoplay Signing Loop Mockup */}
              <HeroSigningMockup />
            </div>
          </div>
        </div>
      </section>

      {/* ═══ 2. STAMP STRIP (Raised Tone - Privacy Promise Location 2) ═══ */}
      <section className="py-8 border-b border-paper-200 dark:border-paper-800 bg-paper-100 dark:bg-paper-900/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center sm:text-left">
            {[
              { badge: copy.badges.staysOnDevice, detail: 'Zero bytes sent over the wire.', rot: -2, icon: Lock },
              { badge: copy.badges.noAccount, detail: 'No email, no login, no popups.', rot: 2, icon: ShieldCheck },
              { badge: copy.badges.worksOffline, detail: 'Pull the plug. It still works.', rot: -1, icon: Wifi },
            ].map(({ badge, detail, rot, icon: Icon }) => (
              <div key={badge} className="flex flex-col items-center sm:items-start gap-2">
                <StampBadge rotation={rot} variant="accent">
                  {badge}
                </StampBadge>
                <div className="flex items-center gap-1.5 text-xs font-sans text-paper-600 dark:text-paper-400">
                  <Icon className="w-4 h-4 text-accent" />
                  <span>{detail}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ 3. TOOLS GRID GROUPED BY CATEGORY (Base Tone - Requirement 8) ═══ */}
      <section id="section-tools" className="py-20 bg-paper-50 dark:bg-paper-950 border-b border-paper-200 dark:border-paper-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Header + Search */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-paper-200 dark:border-paper-800 pb-8">
            <div>
              <span className="text-xs font-heading font-semibold text-accent">
                All {toolsData.length} tools
              </span>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-paper-900 dark:text-paper-100 mt-1">
                {t('landing.sectionTools')}
              </h2>
              <p className="text-base text-paper-600 dark:text-paper-400 max-w-xl mt-2 leading-relaxed">
                Open your document once. Organize, annotate, sign, edit text, redact, and compress without re-uploading between tasks.
              </p>
            </div>

            {/* Instant Search */}
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-paper-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find a tool (e.g. compress, sign)..."
                className="w-full min-h-[44px] pl-9 pr-10 py-2.5 text-xs font-sans rounded-lg border-2 border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 text-paper-900 dark:text-paper-100 placeholder:text-paper-400 focus:outline-none focus:border-accent"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-paper-400 hover:text-paper-700 dark:hover:text-paper-200"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Chips */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all' as const, label: `All Tools (${toolsData.length})` },
              { id: 'organize' as const, label: `Organize & Edit (${organizeTools.length})` },
              { id: 'security' as const, label: `Sign & Security (${securityTools.length})` },
              { id: 'convert' as const, label: `Convert & Compress (${convertTools.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                  activeCategory === tab.id
                    ? 'bg-accent text-white border-accent shadow-flat-sm'
                    : 'bg-white dark:bg-paper-900 border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300 hover:border-paper-900 dark:hover:border-paper-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Group 1: Organize & Edit */}
          {filteredOrganize.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-accent" />
                <h3 className="font-sans font-bold text-sm uppercase tracking-wider text-paper-900 dark:text-paper-100">
                  Organize &amp; Edit
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredOrganize.map((tool) => (
                  <Link
                    key={tool.slug}
                    to={`/${tool.slug}`}
                    data-clip-tool-slug={tool.slug}
                    className="p-5 rounded-xl border-2 border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-900/60 hover:border-paper-900 dark:hover:border-paper-300 transition-all group flex flex-col justify-between"
                  >
                    <div>
                      <div className="w-10 h-10 rounded-lg border border-paper-300 dark:border-paper-700 bg-paper-100 dark:bg-paper-800 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                        {iconMap[tool.iconName] || <Edit3 className="w-5 h-5 text-accent" />}
                      </div>
                      <h4 className="font-black text-base text-paper-900 dark:text-paper-100 group-hover:text-accent transition-colors">
                        {tool.name}
                      </h4>
                      <p className="text-sm text-paper-600 dark:text-paper-400 mt-1 leading-relaxed">
                        {tool.shortDesc}
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-paper-200 dark:border-paper-800 flex items-center justify-end text-paper-400 group-hover:text-accent">
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Group 2: Sign & Security (5 tools + 1 Filler card = 6 cards, NO orphan!) */}
          {filteredSecurity.length > 0 && (
            <div className="space-y-4 pt-4">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-accent" />
                <h3 className="font-sans font-bold text-sm uppercase tracking-wider text-paper-900 dark:text-paper-100">
                  Sign &amp; Security
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredSecurity.map((tool) => (
                  <Link
                    key={tool.slug}
                    to={`/${tool.slug}`}
                    data-clip-tool-slug={tool.slug}
                    className="p-5 rounded-xl border-2 border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-900/60 hover:border-paper-900 dark:hover:border-paper-300 transition-all group flex flex-col justify-between"
                  >
                    <div>
                      <div className="w-10 h-10 rounded-lg border border-paper-300 dark:border-paper-700 bg-paper-100 dark:bg-paper-800 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                        {iconMap[tool.iconName] || <ShieldAlert className="w-5 h-5 text-accent" />}
                      </div>
                      <h4 className="font-black text-base text-paper-900 dark:text-paper-100 group-hover:text-accent transition-colors">
                        {tool.name}
                      </h4>
                      <p className="text-sm text-paper-600 dark:text-paper-400 mt-1 leading-relaxed">
                        {tool.shortDesc}
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-paper-200 dark:border-paper-800 flex items-center justify-end text-paper-400 group-hover:text-accent">
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </Link>
                ))}

                {/* Filler card to prevent orphan card in last row (Requirement 8) */}
                <Link
                  to="/editor"
                  className="p-5 rounded-xl border-2 border-dashed border-accent/60 bg-accent/5 dark:bg-accent/10 hover:border-accent hover:bg-accent/15 transition-all group flex flex-col justify-between"
                >
                  <div>
                    <div className="w-10 h-10 rounded-lg bg-accent text-white flex items-center justify-center mb-3">
                      <Zap className="w-5 h-5" />
                    </div>
                    <h4 className="font-black text-base text-accent">
                      All tools in one workspace
                    </h4>
                    <p className="text-sm text-paper-700 dark:text-paper-300 mt-1 leading-relaxed">
                      Open editor directly to work with all tools in a single session without switching pages.
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-accent/20 flex items-center justify-between text-xs font-sans font-bold text-accent">
                    <span>Open editor</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              </div>
            </div>
          )}

          {/* Group 3: Convert & Compress (3 tools = exactly 1 row, NO orphan!) */}
          {filteredConvert.length > 0 && (
            <div className="space-y-4 pt-4">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-accent" />
                <h3 className="font-sans font-bold text-sm uppercase tracking-wider text-paper-900 dark:text-paper-100">
                  Convert &amp; Compress
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredConvert.map((tool) => (
                  <Link
                    key={tool.slug}
                    to={`/${tool.slug}`}
                    data-clip-tool-slug={tool.slug}
                    className="p-5 rounded-xl border-2 border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-900/60 hover:border-paper-900 dark:hover:border-paper-300 transition-all group flex flex-col justify-between"
                  >
                    <div>
                      <div className="w-10 h-10 rounded-lg border border-paper-300 dark:border-paper-700 bg-paper-100 dark:bg-paper-800 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                        {iconMap[tool.iconName] || <Minimize2 className="w-5 h-5 text-accent" />}
                      </div>
                      <h4 className="font-black text-base text-paper-900 dark:text-paper-100 group-hover:text-accent transition-colors">
                        {tool.name}
                      </h4>
                      <p className="text-sm text-paper-600 dark:text-paper-400 mt-1 leading-relaxed">
                        {tool.shortDesc}
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-paper-200 dark:border-paper-800 flex items-center justify-end text-paper-400 group-hover:text-accent">
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Studio Pro Workflows Strip */}
          {!searchQuery.trim() && activeCategory === 'all' && (
            <div className="pt-6 border-t border-paper-200 dark:border-paper-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-accent" />
                  <h3 className="font-sans font-bold text-sm uppercase tracking-wider text-paper-900 dark:text-paper-100">
                    Pro Studio Workflows
                  </h3>
                </div>
                <span className="text-xs text-paper-500">
                  Launch directly in the browser workspace
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { tool: 'compare', name: 'Compare PDFs', desc: 'Visual slider & word diff' },
                  { tool: 'ocr', name: 'OCR Text Scan', desc: 'Make scans searchable' },
                  { tool: 'make-fillable', name: 'Form Builder', desc: 'Create AcroForm fields' },
                  { tool: 'bates', name: 'Bates Stamp', desc: 'Legal exhibit numbering' },
                  { tool: 'smart-redact', name: 'Smart Redact', desc: 'Auto-detect SSN & emails' },
                  { tool: 'clean-doc', name: 'Sanitize PDF', desc: 'Scrub metadata & scripts' },
                ].map((pro) => (
                  <Link
                    key={pro.tool}
                    to={`/editor?tool=${pro.tool}&sample=1`}
                    className="p-3.5 rounded-xl border border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-900/60 hover:border-accent transition-all group"
                  >
                    <div className="text-xs font-black text-paper-900 dark:text-paper-100 group-hover:text-accent transition-colors">
                      {pro.name}
                    </div>
                    <div className="text-[11px] text-paper-500 mt-0.5 leading-snug">
                      {pro.desc}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ═══ 4. HOW IT WORKS (Raised Tone - Privacy Promise Location 3) ═══ */}
      <section id="section-how-it-works" className="py-20 bg-paper-100 dark:bg-paper-900/60 border-b border-paper-200 dark:border-paper-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16 space-y-2">
            <span className="text-xs font-heading font-semibold text-accent">
              How it works
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-paper-900 dark:text-paper-100">
              {t('landing.sectionSteps')}
            </h2>
            <p className="text-base text-paper-600 dark:text-paper-400">
              No server queues. No email verification required to receive your document.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            {[
              {
                n: '01',
                title: 'Open a PDF',
                body: 'Drop your document into the browser. Not a single byte leaves your device: files load directly into client-side WebAssembly memory.',
              },
              {
                n: '02',
                title: 'Edit & Sign',
                body: 'Reorder pages, sign contracts, black out numbers, or compress in one continuous session without downloading between steps.',
              },
              {
                n: '03',
                title: 'Download instantly',
                body: 'Hit Export. The final PDF compiles directly on your CPU and downloads to your folder immediately.',
              },
            ].map(({ n, title, body }, idx) => (
              <div
                key={n}
                data-how-step={idx + 1}
                className="p-6 rounded-2xl border-2 border-paper-300 dark:border-paper-800 bg-white dark:bg-paper-950 space-y-3 shadow-xs"
              >
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-accent text-white font-black text-sm font-sans">
                  {n}
                </div>
                <h3 className="font-black text-xl text-paper-900 dark:text-paper-100">{title}</h3>
                <p className="text-sm text-paper-600 dark:text-paper-400 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ 5. WHAT YOU GET (Base Tone - Alternating Split Rows - Requirement 9) ═══ */}
      <section id="section-what-you-get" className="py-24 bg-paper-50 dark:bg-paper-950 border-b border-paper-200 dark:border-paper-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-xs font-heading font-semibold text-accent">
              What you get
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-paper-900 dark:text-paper-100">
              {t('landing.sectionEngineered')}
            </h2>
            <p className="text-base text-paper-600 dark:text-paper-400">
              Traditional web PDF editors are lead-capture funnels with artificial limits. We built a fast, client-side utility instead.
            </p>
          </div>

          {/* Row 1: Left Text, Right Visual */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-4">
              <span className="font-sans text-xs font-bold uppercase tracking-wider text-accent">
                Unified Studio
              </span>
              <h3 className="text-2xl sm:text-3xl font-black text-paper-900 dark:text-paper-100">
                One workspace instead of ten different websites.
              </h3>
              <p className="text-base text-paper-600 dark:text-paper-400 leading-relaxed">
                Need to delete page 3, sign page 7, black out an account number, and compress the file for email? Do it all in one uninterrupted session. No downloading, re-uploading, or juggling browser tabs.
              </p>
              <div className="pt-2 flex items-center gap-3 text-xs font-sans text-paper-700 dark:text-paper-300">
                <CheckCircle2 className="w-4 h-4 text-accent" />
                <span>Zero tab-hopping between single-purpose tools</span>
              </div>
            </div>
            <div className="lg:col-span-6 p-6 rounded-2xl bg-paper-100 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 shadow-flat flex flex-col gap-3">
              <div className="flex items-center gap-2 border-b border-paper-300 dark:border-paper-700 pb-3 text-xs font-sans font-bold">
                <Layers className="w-4 h-4 text-accent" />
                <span>Single Document Session</span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center text-xs font-sans">
                <div className="p-2 rounded bg-white dark:bg-paper-950 border border-paper-300 dark:border-paper-700">1. Organize</div>
                <div className="p-2 rounded bg-white dark:bg-paper-950 border border-paper-300 dark:border-paper-700">2. Sign</div>
                <div className="p-2 rounded bg-white dark:bg-paper-950 border border-paper-300 dark:border-paper-700">3. Redact</div>
                <div className="p-2 rounded bg-accent text-white font-bold">4. Export</div>
              </div>
            </div>
          </div>

          {/* Row 2: Left Visual, Right Text */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="order-2 lg:order-1 lg:col-span-6 p-6 rounded-2xl bg-paper-100 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 shadow-flat flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center text-accent">
                <Lock className="w-6 h-6" />
              </div>
              <div className="text-lg font-black text-paper-900 dark:text-paper-100">
                Zero Cloud Egress
              </div>
              <div className="text-xs font-sans text-paper-600 dark:text-paper-400 max-w-sm">
                Runs via local WebAssembly and Canvas APIs. Even if your internet disconnects mid-edit, your document and exports work flawlessly.
              </div>
              <div className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 text-xs font-sans font-bold border border-emerald-500/20">
                0 B Transmitted over Network
              </div>
            </div>
            <div className="order-1 lg:order-2 lg:col-span-6 space-y-4">
              <span className="font-sans text-xs font-bold uppercase tracking-wider text-accent">
                Security Model
              </span>
              <h3 className="text-2xl sm:text-3xl font-black text-paper-900 dark:text-paper-100">
                True client-side privacy by architecture.
              </h3>
              <p className="text-base text-paper-600 dark:text-paper-400 leading-relaxed">
                There is no remote server capable of receiving your document. WebAssembly and pdf-lib execute directly on your local device. Open DevTools or pull your network cable: everything operates normally.
              </p>
              <div className="pt-2 flex items-center gap-3 text-xs font-sans text-paper-700 dark:text-paper-300">
                <CheckCircle2 className="w-4 h-4 text-accent" />
                <span>Truthful live network counter in editor status bar</span>
              </div>
            </div>
          </div>

          {/* Row 3: Left Text, Right Visual */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-4">
              <span className="font-sans text-xs font-bold uppercase tracking-wider text-accent">
                Clean Exports
              </span>
              <h3 className="text-2xl sm:text-3xl font-black text-paper-900 dark:text-paper-100">
                Permanent redactions. Zero watermarks.
              </h3>
              <p className="text-base text-paper-600 dark:text-paper-400 leading-relaxed">
                When you redact sensitive data, pages are permanently flattened to images so blacked-out text cannot ever be extracted. When you don't, pages retain their original vector crispness without watermark stamps.
              </p>
              <div className="pt-2 flex items-center gap-3 text-xs font-sans text-paper-700 dark:text-paper-300">
                <CheckCircle2 className="w-4 h-4 text-accent" />
                <span>No "Edited by" badges stamped on your documents</span>
              </div>
            </div>
            <div className="lg:col-span-6 p-6 rounded-2xl bg-paper-100 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 shadow-flat flex flex-col gap-3">
              <div className="p-3 bg-white dark:bg-paper-950 rounded border border-paper-300 dark:border-paper-700 flex items-center justify-between text-xs font-sans">
                <span>Account Number:</span>
                <span className="px-3 py-0.5 bg-black text-white rounded">REDACTED</span>
              </div>
              <div className="p-3 bg-white dark:bg-paper-950 rounded border border-paper-300 dark:border-paper-700 flex items-center justify-between text-xs font-sans">
                <span>Export Quality:</span>
                <span className="text-accent font-bold">100% Vector Clean</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ 6. HONEST TRADE-OFFS & ARCHITECTURAL COMPARISON (Raised Tone) ═══ */}
      <section id="section-trade-offs" className="py-16 bg-paper-100 dark:bg-paper-900/60 border-b border-paper-200 dark:border-paper-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="p-7 rounded-2xl border-2 border-paper-900 dark:border-paper-700 bg-white dark:bg-paper-950 shadow-flat flex flex-col sm:flex-row gap-5 items-start">
            <StampBadge rotation={-2} variant="neutral" className="shrink-0 mt-1">
              Honest
            </StampBadge>
            <div className="space-y-3">
              <h3 className="font-black text-lg text-paper-900 dark:text-paper-100">
                Two engineering trade-offs we won't hide:
              </h3>
              <ul className="text-sm text-paper-700 dark:text-paper-300 space-y-2 list-disc list-inside leading-relaxed">
                <li>
                  <strong>Text editing:</strong> PDFs are digital paper, not flowable text files. We overlay corrected text; rare proprietary fonts may not match 100%.
                </li>
                <li>
                  <strong>True redaction:</strong> Pages containing redactions become flat images on export so blacked-out words cannot be copy-pasted or forensically recovered.
                </li>
              </ul>
            </div>
          </div>

          {/* Local vs Cloud PDF Tools Comparison Table */}
          <div className="p-6 sm:p-8 rounded-2xl border-2 border-paper-900 dark:border-paper-700 bg-white dark:bg-paper-950 shadow-flat space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-paper-200 dark:border-paper-800 pb-4">
              <div>
                <span className="text-xs font-heading font-bold uppercase tracking-wider text-accent">
                  How We Compare
                </span>
                <h3 className="text-xl sm:text-2xl font-black text-paper-900 dark:text-paper-100 mt-0.5">
                  Paper Work vs. Cloud PDF Tools
                </h3>
              </div>
              <span className="px-2.5 py-1 text-[11px] font-sans font-bold rounded bg-accent/10 text-accent border border-accent/20 shrink-0 self-start sm:self-auto">
                Architectural Advantage
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-sans">
                <thead>
                  <tr className="border-b border-paper-200 dark:border-paper-800 text-paper-500 uppercase tracking-wider">
                    <th className="py-2.5 pr-4">Dimension</th>
                    <th className="py-2.5 px-4 text-accent font-bold">Paper Work</th>
                    <th className="py-2.5 pl-4 text-paper-600 dark:text-paper-400">Typical Cloud Tools</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-paper-200 dark:divide-paper-800">
                  <tr>
                    <td className="py-3 pr-4 font-bold text-paper-900 dark:text-paper-100">Document Privacy</td>
                    <td className="py-3 px-4 font-semibold text-emerald-600 dark:text-emerald-400">100% In-Browser (0 B Egress)</td>
                    <td className="py-3 pl-4 text-paper-600 dark:text-paper-400">Uploaded to third-party AWS cloud</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-bold text-paper-900 dark:text-paper-100">Price &amp; Subscriptions</td>
                    <td className="py-3 px-4 font-semibold text-emerald-600 dark:text-emerald-400">Free forever ($0, no card)</td>
                    <td className="py-3 pl-4 text-paper-600 dark:text-paper-400">$108 / year subscription</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-bold text-paper-900 dark:text-paper-100">Daily Limits</td>
                    <td className="py-3 px-4 font-semibold text-emerald-600 dark:text-emerald-400">Unlimited documents &amp; pages</td>
                    <td className="py-3 pl-4 text-paper-600 dark:text-paper-400">1 to 2 free tasks per day</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-bold text-paper-900 dark:text-paper-100">Workflow Continuity</td>
                    <td className="py-3 px-4 font-semibold text-emerald-600 dark:text-emerald-400">All-in-one studio session</td>
                    <td className="py-3 pl-4 text-paper-600 dark:text-paper-400">Must download &amp; re-upload per tool</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-bold text-paper-900 dark:text-paper-100">Offline Functionality</td>
                    <td className="py-3 px-4 font-semibold text-emerald-600 dark:text-emerald-400">Works 100% offline without wifi</td>
                    <td className="py-3 pl-4 text-paper-600 dark:text-paper-400">Requires active internet connection</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ 7. MEET CLIP: INTERACTIVE MASCOT PLAYGROUND (Base Tone) ═══ */}
      <section id="section-meet-clip" className="py-20 bg-paper-50 dark:bg-paper-950 border-b border-paper-200 dark:border-paper-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="p-8 sm:p-10 rounded-2xl border-2 border-paper-900 dark:border-paper-700 bg-paper-100 dark:bg-paper-900 shadow-flat flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="space-y-4 text-center md:text-left flex-1">
              <div className="flex items-center gap-2 justify-center md:justify-start">
                <StampBadge rotation={-1} variant="accent">
                  Resident Mascot
                </StampBadge>
                <span className="text-xs font-sans text-paper-600 dark:text-paper-400">Zero backend, all attitude</span>
              </div>
              <h3 className="text-3xl font-black text-paper-900 dark:text-paper-100">
                Meet Clip.
              </h3>
              <p className="text-base text-paper-600 dark:text-paper-400 max-w-md leading-relaxed">
                A simple folded sheet of digital paper who cares intensely about your privacy and is slightly tired of how complicated PDFs are. Try poking him or testing his reactions:
              </p>

              {/* Expression chips */}
              <div className="space-y-2">
                <div className="text-[11px] font-sans uppercase tracking-wider text-paper-500 font-bold">
                  Expressions
                </div>
                <div className="flex flex-wrap gap-2 justify-center md:justify-start">
                  {(['idle', 'working', 'happy', 'confused', 'wave', 'serious'] as MascotExpression[]).map((st) => (
                    <button
                      key={st}
                      onClick={() => handleSelectExpression(st)}
                      className={`min-h-[44px] px-3.5 py-2 inline-flex items-center justify-center text-xs font-sans font-bold rounded-lg capitalize border transition-all ${
                        playgroundState === st && playgroundProp === 'none' && playgroundEffect === 'none'
                          ? 'bg-paper-900 text-white dark:bg-paper-100 dark:text-paper-900 border-transparent shadow-flat-sm'
                          : 'bg-white dark:bg-paper-950 text-paper-700 dark:text-paper-300 border-paper-300 dark:border-paper-700 hover:bg-paper-200 dark:hover:bg-paper-800'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Fun Mascot Actions */}
              <div className="space-y-2 pt-1">
                <div className="text-[11px] font-sans uppercase tracking-wider text-paper-500 font-bold">
                  Party Tricks
                </div>
                <div className="flex flex-wrap gap-2 justify-center md:justify-start">
                  <button
                    onClick={handleDoFlip}
                    className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 text-xs font-sans font-bold rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                    title="Watch Clip do a full flip"
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Do a flip!</span>
                  </button>
                  <button
                    onClick={handleCycleProp}
                    className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 text-xs font-sans font-bold rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-800 dark:text-blue-300 border border-blue-500/30 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                    title="Cycle through tool props"
                  >
                    <Scissors className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Tool props ({TOOL_PROPS[propIndex].label})</span>
                  </button>
                  <button
                    onClick={handleTakeNap}
                    className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 text-xs font-sans font-bold rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-800 dark:text-purple-300 border border-purple-500/30 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                    title="Let Clip take a quick nap"
                  >
                    <Moon className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Take a nap</span>
                  </button>
                  <button
                    onClick={handlePokePlayground}
                    className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 text-xs font-sans font-bold rounded-lg bg-accent/10 hover:bg-accent/20 text-accent border border-accent/30 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                    title="Poke Clip for banter"
                  >
                    <Hand className="w-3.5 h-3.5 text-accent" />
                    <span>Poke Clip</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Mascot Interactive Stage */}
            <div
              className={`flex flex-col items-center justify-center p-6 bg-white dark:bg-paper-950 rounded-2xl border-2 border-paper-300 dark:border-paper-700 min-w-[210px] sm:min-w-[250px] shadow-sm relative transition-all duration-300 ${
                isFlipping ? 'mascot-flip' : ''
              }`}
            >
              <Mascot
                state={playgroundState}
                prop={playgroundProp}
                effect={playgroundEffect}
                size={104}
                interactive
                onClick={handlePokePlayground}
              />
              <div className="mt-3 px-3 py-1.5 rounded-md bg-paper-100 dark:bg-paper-900 border border-paper-200 dark:border-paper-800 text-xs font-sans text-paper-700 dark:text-paper-300 text-center max-w-[200px] leading-relaxed select-none">
                {playgroundSpeech}
              </div>
              <div className="w-full mt-3">
                <ToolMiniDemo
                  slug={
                    clipSituation.hoveredToolCardSlug ||
                    TOOL_PROPS[propIndex].slug
                  }
                  toolName={
                    toolsData.find((t) => t.slug === clipSituation.hoveredToolCardSlug)?.name ||
                    TOOL_PROPS[propIndex].label
                  }
                  compact
                />
              </div>
              <span className="text-[10px] font-sans text-paper-400 mt-2">
                Click Clip directly to poke!
              </span>
            </div>
          </div>

          {/* Interactive Stamp Pad Toy (Section D.9) */}
          <div className="p-6 sm:p-8 rounded-2xl border-2 border-paper-300 dark:border-paper-700 bg-paper-100/70 dark:bg-paper-900/40 space-y-4">
            <div className="text-center space-y-1">
              <span className="text-[11px] font-heading font-bold uppercase tracking-wider text-accent">
                Interactive Stamp Pad
              </span>
              <h4 className="text-xl font-bold text-paper-900 dark:text-paper-100">
                Thump flat stamps onto digital paper
              </h4>
              <p className="text-xs text-paper-500 font-sans">
                A playground toy: thump up to 20 stamps anywhere on the sheet. Clip reacts to every stamp.
              </p>
            </div>
            <StampPadPlayground />
          </div>
        </div>
      </section>

      {/* ═══ 8. FAQ (Raised Tone - Exactly 5 Questions + "See all questions" link - Requirement 9) ═══ */}
      <section id="section-faq" className="py-20 bg-paper-100 dark:bg-paper-900/60 border-b border-paper-200 dark:border-paper-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="space-y-2">
            <span className="text-xs font-heading font-semibold text-accent">
              FAQ
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-paper-900 dark:text-paper-100">
              {t('landing.sectionFaq')}
            </h2>
          </div>

          <div className="divide-y divide-paper-200 dark:divide-paper-800">
            {[
              {
                q: 'Is Paper Work really free?',
                a: 'Yes. Because your browser does the computational work, we have no cloud server bills. No subscriptions, trial periods, or hidden paywalls.',
              },
              {
                q: 'Do you upload my PDF files anywhere?',
                a: 'No. Not even temporarily. Documents are opened directly in your browser’s local memory sandbox via WebAssembly and JavaScript. Disconnect from the internet and the editor still works.',
              },
              {
                q: 'Does it work offline?',
                a: 'Yes. Paper Work is a Progressive Web App with a local service worker cache. Once you load the site, you can use it on airplanes, trains, or offline sites.',
              },
              {
                q: 'What is the file size limit?',
                a: 'There is no server-enforced cap. You are only limited by your device RAM. Modern laptops handle 100+ MB PDFs with ease.',
              },
              {
                q: 'Does it work on phones and tablets?',
                a: 'Yes. The editor is fully responsive with a touch-friendly toolbar, off-canvas page drawer, and signature pad.',
              },
            ].map(({ q, a }) => (
              <FAQItem key={q} q={q} a={a} />
            ))}
          </div>

          {/* "See all questions" Link leading to /faq */}
          <div className="pt-4 text-center sm:text-left">
            <Link
              to="/faq"
              className="inline-flex items-center gap-2 text-sm font-sans font-bold text-accent hover:underline decoration-dotted"
            >
              <span>See all questions in our full FAQ</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ═══ 9. FINAL CTA (Base Tone - Privacy Promise Location 4 - Word 'nonsense' once at most) ═══ */}
      <section id="section-final-cta" className="py-24 bg-paper-50 dark:bg-paper-950 text-center space-y-6">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="inline-flex items-center justify-center">
            <StampBadge rotation={-2} variant="accent">
              100% In-Browser · Zero Server Uploads
            </StampBadge>
          </div>

          <div className="font-sans text-xs text-paper-500 dark:text-paper-400">
            No accounts. No credit card. No nonsense.
          </div>

          <h2 className="text-3xl sm:text-5xl font-black text-paper-900 dark:text-paper-100 tracking-tight">
            {t('landing.sectionReady')}
          </h2>

          <p className="text-base text-paper-600 dark:text-paper-400 max-w-md mx-auto leading-relaxed">
            Drag in a PDF and start. It takes about two seconds, runs on your device, and never touches a server.
          </p>

          <div className="pt-2">
            <Link
              to="/editor"
              data-clip-cta="primary"
              className="inline-flex items-center gap-3 px-9 py-4 text-lg font-black text-white bg-accent hover:bg-accent-hover rounded-xl shadow-flat active:translate-x-0.5 active:translate-y-0.5 transition-all focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span>Open the editor</span>
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
