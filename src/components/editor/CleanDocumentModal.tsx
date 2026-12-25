import React, { useState, useEffect } from 'react';
import { useEditorStore } from '../../store/editorStore';
import { useActiveShell } from '../../hooks/useActiveShell';
import {
  documentSanitizer,
  SanitizerAudit,
  SanitizeReport,
} from '../../services/documentSanitizer';
import { Dialog } from '../ui/Dialog';
import { Sheet } from '../ui/Sheet';
import { Banner } from '../ui/Banner';
import { toastManager } from '../../services/toastManager';
import {
  ShieldCheck,
  Download,
  FileCheck,
  CheckSquare,
  Square,
  Loader2,
  Trash2,
  Lock,
  Globe,
  Layers,
  FileCode,
  Paperclip,
  Bookmark,
  Image as ImageIcon,
  CheckCircle2,
} from 'lucide-react';

interface CleanDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CleanDocumentModal: React.FC<CleanDocumentModalProps> = ({
  isOpen,
  onClose,
}) => {
  const isPhone = useActiveShell() === 'phone';
  const { pdfBytes, fileName, setDocument } = useEditorStore();

  const [audit, setAudit] = useState<SanitizerAudit | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSanitizing, setIsSanitizing] = useState(false);
  const [report, setReport] = useState<SanitizeReport | null>(null);

  // Checkbox options
  const [stripInfo, setStripInfo] = useState(true);
  const [stripXmp, setStripXmp] = useState(true);
  const [stripEmbeddedFiles, setStripEmbeddedFiles] = useState(true);
  const [stripJavaScript, setStripJavaScript] = useState(true);
  const [stripAnnotations, setStripAnnotations] = useState(false); // default off to protect user markups
  const [stripHiddenLayers, setStripHiddenLayers] = useState(true);
  const [stripThumbnails, setStripThumbnails] = useState(true);
  const [stripBookmarks, setStripBookmarks] = useState(false);
  const [stripExternalLinks, setStripExternalLinks] = useState(false);

  // Metadata customizer
  const [customTitle, setCustomTitle] = useState('');
  const [customAuthor, setCustomAuthor] = useState('');
  const [producerChoice, setProducerChoice] = useState<'paperwork' | 'blank' | 'keep'>('paperwork');

  // Load and inspect document on open
  useEffect(() => {
    if (isOpen && pdfBytes) {
      setIsLoading(true);
      setReport(null);
      documentSanitizer
        .inspectDocument(pdfBytes)
        .then((data) => {
          setAudit(data);
          setCustomTitle(data.infoFields.title || '');
          setCustomAuthor(data.infoFields.author || '');
        })
        .catch((err) => {
          toastManager.show('Failed to inspect document metadata: ' + err.message, 'error');
        })
        .finally(() => {
          setIsLoading(false);
        });
    }
  }, [isOpen, pdfBytes]);

  const handleSelectAll = () => {
    setStripInfo(true);
    setStripXmp(true);
    setStripEmbeddedFiles(true);
    setStripJavaScript(true);
    setStripAnnotations(true);
    setStripHiddenLayers(true);
    setStripThumbnails(true);
    setStripBookmarks(true);
    setStripExternalLinks(true);
  };

  const handleDeselectAll = () => {
    setStripInfo(false);
    setStripXmp(false);
    setStripEmbeddedFiles(false);
    setStripJavaScript(false);
    setStripAnnotations(false);
    setStripHiddenLayers(false);
    setStripThumbnails(false);
    setStripBookmarks(false);
    setStripExternalLinks(false);
  };

  const executeSanitize = async (): Promise<{ sanitizedBytes: Uint8Array; report: SanitizeReport } | null> => {
    if (!pdfBytes) return null;
    setIsSanitizing(true);
    try {
      const res = await documentSanitizer.sanitizeDocument(pdfBytes, {
        stripInfo,
        stripXmp,
        stripEmbeddedFiles,
        stripJavaScript,
        stripAnnotations,
        stripHiddenLayers,
        stripThumbnails,
        stripBookmarks,
        stripExternalLinks,
        customTitle: stripInfo ? customTitle.trim() : undefined,
        customAuthor: stripInfo ? customAuthor.trim() : undefined,
        producerChoice,
      });
      setReport(res.report);
      return res;
    } catch (err: any) {
      toastManager.show(err?.message || 'Sanitization failed.', 'error');
      return null;
    } finally {
      setIsSanitizing(false);
    }
  };

  const handleDownloadSanitized = async () => {
    const res = await executeSanitize();
    if (!res) return;

    const blob = new Blob([res.sanitizedBytes as unknown as BlobPart], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.replace(/\.pdf$/i, '') + '-clean.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toastManager.show('Clean document downloaded.', 'success');
  };

  const handleApplyToEditor = async () => {
    const res = await executeSanitize();
    if (!res) return;

    let pageCount = useEditorStore.getState().pages.length || 1;
    try {
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(res.sanitizedBytes, { ignoreEncryption: true });
      pageCount = doc.getPageCount() || pageCount;
    } catch {
      // fallback to store page count
    }

    setDocument(
      fileName.replace(/\.pdf$/i, '') + '-clean.pdf',
      res.sanitizedBytes,
      pageCount
    );
    toastManager.show('Clean document loaded into editor.', 'success');
    onClose();
  };

  const renderContent = () => (
    <div className="flex flex-col space-y-4 text-paper-900 dark:text-paper-100 text-sm">
      {/* Intro Banner */}
      <Banner variant="info" title="Privacy Protection">
        Strip invisible metadata, tracking scripts, hidden layers, and author information
        to protect privacy before sharing.
      </Banner>

      {/* Select All / Deselect All Controls */}
      <div className="flex items-center justify-between border-b border-paper-200 dark:border-paper-800 pb-2">
        <span className="text-xs font-bold uppercase tracking-wider text-paper-600 dark:text-paper-400">
          Sanitization Checklist
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={handleSelectAll}
            className="text-xs text-accent hover:underline min-h-[36px] px-2 flex items-center"
          >
            Select all
          </button>
          <span className="text-paper-300 dark:text-paper-700">|</span>
          <button
            onClick={handleDeselectAll}
            className="text-xs text-paper-500 hover:text-paper-800 dark:hover:text-paper-200 min-h-[36px] px-2 flex items-center"
          >
            Clear all
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="py-8 flex flex-col items-center justify-center gap-2 text-paper-500 text-xs">
          <Loader2 className="w-5 h-5 animate-spin text-accent" />
          <span>Analyzing document structure...</span>
        </div>
      ) : (
        <div className="space-y-2">
          {/* Checklist Items */}
          {[
            {
              id: 'stripInfo',
              label: 'Document Info & Author Metadata',
              desc: 'Author, Creation date, Modification date, Creator application',
              count: audit ? audit.infoFields.count : 0,
              checked: stripInfo,
              onChange: setStripInfo,
              icon: Lock,
            },
            {
              id: 'stripXmp',
              label: 'XMP Metadata Stream',
              desc: 'Embedded XML metadata packet often containing software serials & history',
              count: audit?.hasXmpMetadata ? 1 : 0,
              checked: stripXmp,
              onChange: setStripXmp,
              icon: FileCode,
            },
            {
              id: 'stripEmbeddedFiles',
              label: 'Embedded File Attachments',
              desc: 'Hidden documents, spreadsheets, or images attached inside the PDF',
              count: audit ? audit.embeddedFilesCount : 0,
              checked: stripEmbeddedFiles,
              onChange: setStripEmbeddedFiles,
              icon: Paperclip,
            },
            {
              id: 'stripJavaScript',
              label: 'JavaScript & Auto-Actions',
              desc: 'Executable scripts, open actions, and background form triggers',
              count: audit ? audit.javascriptActionsCount : 0,
              checked: stripJavaScript,
              onChange: setStripJavaScript,
              icon: FileCode,
            },
            {
              id: 'stripHiddenLayers',
              label: 'Hidden Layers (Optional Content)',
              desc: 'Layers that may be hidden in view but readable in other software',
              count: audit?.hasHiddenLayers ? 1 : 0,
              checked: stripHiddenLayers,
              onChange: setStripHiddenLayers,
              icon: Layers,
            },
            {
              id: 'stripThumbnails',
              label: 'Page Thumbnail Caches',
              desc: 'Cached thumbnail images stored directly inside the PDF catalog',
              count: audit ? audit.thumbnailsCount : 0,
              checked: stripThumbnails,
              onChange: setStripThumbnails,
              icon: ImageIcon,
            },
            {
              id: 'stripBookmarks',
              label: 'Document Bookmarks / Outlines',
              desc: 'Table of contents hierarchy and bookmark tree',
              count: audit ? audit.bookmarksCount : 0,
              checked: stripBookmarks,
              onChange: setStripBookmarks,
              icon: Bookmark,
            },
            {
              id: 'stripExternalLinks',
              label: 'External Website Links',
              desc: 'Clickable URL hyperlinks pointing to third-party web addresses',
              count: audit ? audit.externalLinksCount : 0,
              checked: stripExternalLinks,
              onChange: setStripExternalLinks,
              icon: Globe,
            },
            {
              id: 'stripAnnotations',
              label: 'All Annotations & Sticky Notes',
              desc: 'User annotations, stamps, notes, and comments across all pages',
              count: audit ? audit.annotationsCount : 0,
              checked: stripAnnotations,
              onChange: setStripAnnotations,
              icon: Trash2,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                onClick={() => item.onChange(!item.checked)}
                className={`flex items-start justify-between p-3 rounded-xl border cursor-pointer min-h-[48px] transition-colors ${
                  item.checked
                    ? 'border-accent/40 bg-accent/5 dark:bg-accent/10'
                    : 'border-paper-200 dark:border-paper-800 bg-white dark:bg-paper-950 hover:bg-paper-50 dark:hover:bg-paper-900'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 pr-2">
                  <div className="pt-0.5">
                    {item.checked ? (
                      <CheckSquare className="w-4 h-4 text-accent shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-paper-400 shrink-0" />
                    )}
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-paper-900 dark:text-paper-100">
                        {item.label}
                      </span>
                      {item.count > 0 ? (
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-sans font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                          {item.count} found
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-sans text-paper-400 bg-paper-100 dark:bg-paper-800">
                          None
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-paper-500 leading-normal">{item.desc}</p>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Metadata Customizer Section */}
          <div className="p-3.5 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-700 space-y-3">
            <span className="text-xs font-bold text-paper-800 dark:text-paper-200 block">
              Metadata Customizer (Optional)
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] text-paper-600 dark:text-paper-400 font-medium">
                  Document Title
                </label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g. Agreement or blank"
                  className="w-full px-2.5 py-1.5 text-xs rounded bg-white dark:bg-paper-900 border border-paper-300 dark:border-paper-700 min-h-[40px]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-paper-600 dark:text-paper-400 font-medium">
                  Author Name
                </label>
                <input
                  type="text"
                  value={customAuthor}
                  onChange={(e) => setCustomAuthor(e.target.value)}
                  placeholder="e.g. Anonymous or blank"
                  className="w-full px-2.5 py-1.5 text-xs rounded bg-white dark:bg-paper-900 border border-paper-300 dark:border-paper-700 min-h-[40px]"
                />
              </div>
            </div>

            <div className="space-y-1 pt-1">
              <label className="text-[11px] text-paper-600 dark:text-paper-400 font-medium">
                Producer Tag
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'paperwork', label: 'Paper Work' },
                  { id: 'blank', label: 'Blank (Empty)' },
                  { id: 'keep', label: 'Keep Original' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setProducerChoice(opt.id as any)}
                    className={`py-1.5 px-2 text-xs rounded-lg border font-medium min-h-[36px] transition-colors ${
                      producerChoice === opt.id
                        ? 'border-accent bg-accent/10 text-accent font-bold'
                        : 'border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 text-paper-700 dark:text-paper-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Post-Sanitization Report Card */}
      {report && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100 space-y-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="font-bold text-xs">Document Sanitized Successfully</span>
          </div>
          <div className="text-xs font-sans space-y-1">
            <div>
              &bull; Stripped {report.strippedInfoFields} Info fields,{' '}
              {report.strippedEmbeddedFiles} attachments, {report.strippedJavaScript} scripts
            </div>
            <div>
              &bull; Removed {report.strippedAnnotations} annotations,{' '}
              {report.strippedExternalLinks} links, {report.strippedThumbnails} thumbnails
            </div>
            <div>
              &bull; Cleaned file size: {(report.sanitizedBytes / 1024).toFixed(1)} KB (saved{' '}
              {(report.bytesSaved / 1024).toFixed(1)} KB)
            </div>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
        <button
          onClick={handleDownloadSanitized}
          disabled={isSanitizing || isLoading}
          className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-accent text-white font-bold text-sm shadow-sm hover:opacity-95 disabled:opacity-50 min-h-[48px] transition-all"
        >
          {isSanitizing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Sanitizing...</span>
            </>
          ) : (
            <>
              <Download className="w-4 h-4" />
              <span>Sanitize &amp; Download</span>
            </>
          )}
        </button>

        <button
          onClick={handleApplyToEditor}
          disabled={isSanitizing || isLoading}
          className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 text-paper-900 dark:text-paper-100 font-bold text-sm shadow-sm hover:bg-paper-100 dark:hover:bg-paper-800 disabled:opacity-50 min-h-[48px] transition-all"
        >
          <FileCheck className="w-4 h-4" />
          <span>Apply to Editor</span>
        </button>
      </div>
    </div>
  );

  if (isPhone) {
    return (
      <Sheet isOpen={isOpen} onClose={onClose} title="Clean Document (Sanitize)">
        <div className="p-4 pb-8 overflow-y-auto max-h-[85dvh]">{renderContent()}</div>
      </Sheet>
    );
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Clean Document (Sanitize Metadata)"
      maxWidth="max-w-xl"
    >
      <div className="p-6 overflow-y-auto max-h-[85dvh]">{renderContent()}</div>
    </Dialog>
  );
};
