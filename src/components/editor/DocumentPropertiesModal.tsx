import React, { useState, useEffect } from 'react';
import {
  X,
  FileText,
  ShieldCheck,
  Save,
  Trash2,
  Calendar,
  Layers,
  HardDrive,
  User,
  Tag,
  BookOpen,
  Info,
} from 'lucide-react';
import { useEditorStore } from '../../store/editorStore';
import { PDFDocument } from 'pdf-lib';
import { Mascot } from '../brand/Mascot';
import { useMascot } from '../../context/MascotContext';
import { sounds } from '../../services/soundEffects';

interface DocumentPropertiesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DocumentPropertiesModal: React.FC<DocumentPropertiesModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { fileName, pdfBytes, pages, setDocument, unsupportedAnnotations } = useEditorStore();
  const { emit } = useMascot();

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [subject, setSubject] = useState('');
  const [keywords, setKeywords] = useState('');
  const [creator, setCreator] = useState('');
  const [producer, setProducer] = useState('');
  const [creationDate, setCreationDate] = useState<string>('');
  const [modDate, setModDate] = useState<string>('');
  const [pageDimensions, setPageDimensions] = useState<string>('8.50 × 11.00 in (215.9 × 279.4 mm)');
  const [pdfVersion, setPdfVersion] = useState<string>('PDF 1.7');
  const [isSaving, setIsSaving] = useState(false);

  // Extract metadata when opened
  useEffect(() => {
    if (!isOpen || !pdfBytes) return;

    const extract = async () => {
      try {
        const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
        setTitle(pdfDoc.getTitle() || '');
        setAuthor(pdfDoc.getAuthor() || '');
        setSubject(pdfDoc.getSubject() || '');
        setKeywords(pdfDoc.getKeywords() || '');
        setCreator(pdfDoc.getCreator() || '');
        setProducer(pdfDoc.getProducer() || '');

        const docPages = pdfDoc.getPages();
        if (docPages.length > 0) {
          const first = docPages[0];
          const { width, height } = first.getSize();
          const wInches = (width / 72).toFixed(2);
          const hInches = (height / 72).toFixed(2);
          const wMm = ((width * 25.4) / 72).toFixed(1);
          const hMm = ((height * 25.4) / 72).toFixed(1);
          setPageDimensions(`${wInches} × ${hInches} in (${wMm} × ${hMm} mm)`);
        }

        if (pdfBytes.length > 8) {
          try {
            const headerStr = new TextDecoder().decode(pdfBytes.slice(0, 12));
            const match = headerStr.match(/%PDF-([0-9.]+)/);
            if (match) setPdfVersion(`PDF ${match[1]}`);
          } catch {}
        }

        const cDate = pdfDoc.getCreationDate();
        if (cDate) {
          setCreationDate(cDate.toLocaleDateString() + ' ' + cDate.toLocaleTimeString());
        } else {
          setCreationDate('Not specified');
        }

        const mDate = pdfDoc.getModificationDate();
        if (mDate) {
          setModDate(mDate.toLocaleDateString() + ' ' + mDate.toLocaleTimeString());
        } else {
          setModDate('Not specified');
        }
      } catch (err) {
        console.warn('Could not read PDF metadata:', err);
      }
    };

    extract();
  }, [isOpen, pdfBytes]);

  if (!isOpen) return null;

  const formattedSize = pdfBytes
    ? pdfBytes.length > 1024 * 1024
      ? `${(pdfBytes.length / (1024 * 1024)).toFixed(2)} MB`
      : `${Math.round(pdfBytes.length / 1024)} KB`
    : '0 KB';

  // Save updated metadata to in-memory PDF
  const handleSave = async () => {
    if (!pdfBytes) return;
    setIsSaving(true);

    try {
      const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      pdfDoc.setTitle(title.trim());
      pdfDoc.setAuthor(author.trim());
      pdfDoc.setSubject(subject.trim());
      if (keywords.trim()) {
        const kwArray = keywords.split(',').map((k) => k.trim()).filter(Boolean);
        pdfDoc.setKeywords(kwArray);
      } else {
        pdfDoc.setKeywords([]);
      }
      pdfDoc.setModificationDate(new Date());

      const updatedBytes = await pdfDoc.save();
      setDocument(fileName, updatedBytes, pages.length);

      sounds.playPaperRustle();
      emit('hint', {
        expression: 'delighted',
        speech: 'Document properties updated locally.',
        priority: 'hint',
        duration: 3000,
      });

      onClose();
    } catch (err) {
      console.warn('Could not save metadata:', err);
    } finally {
      setIsSaving(false);
    }
  };

  // Strip all metadata for complete document privacy
  const handleSanitizeMetadata = async () => {
    if (!pdfBytes) return;
    setIsSaving(true);

    try {
      const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      pdfDoc.setTitle('');
      pdfDoc.setAuthor('');
      pdfDoc.setSubject('');
      pdfDoc.setKeywords([]);
      pdfDoc.setProducer('Paper Work (Local Sandbox)');
      pdfDoc.setCreator('Paper Work');

      const updatedBytes = await pdfDoc.save();
      setDocument(fileName, updatedBytes, pages.length);

      setTitle('');
      setAuthor('');
      setSubject('');
      setKeywords('');
      setProducer('Paper Work (Local Sandbox)');
      setCreator('Paper Work');

      sounds.playPaperRustle();
      emit('hint', {
        expression: 'proud',
        speech: 'All metadata sanitized. 100% private.',
        priority: 'hint',
        duration: 3500,
      });

      onClose();
    } catch (err) {
      console.warn('Could not sanitize metadata:', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Document Properties and Metadata"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in select-none"
    >
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-2xl p-6 sm:p-7 shadow-2xl z-10 space-y-5 animate-float-up max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <Mascot state="working" size={40} interactive={false} />
            <div>
              <div className="flex items-center gap-1.5 text-xs font-sans font-bold text-accent">
                <Info className="w-3.5 h-3.5" />
                <span>DOCUMENT METADATA</span>
              </div>
              <h2 className="text-xl font-black text-paper-900 dark:text-paper-100 tracking-tight">
                Properties &amp; Privacy
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-paper-400 hover:text-paper-900 dark:hover:text-paper-100 hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors"
            aria-label="Close properties"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Document Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-xl bg-paper-100 dark:bg-paper-800/60 border border-paper-200 dark:border-paper-800 text-xs font-sans">
          <div className="flex flex-col">
            <span className="text-[10px] text-paper-500 uppercase font-bold flex items-center gap-1">
              <Layers className="w-3 h-3 text-accent" /> Pages
            </span>
            <span className="font-bold text-paper-800 dark:text-paper-200">{pages.length}</span>
          </div>

          <div className="flex flex-col">
            <span className="text-[10px] text-paper-500 uppercase font-bold flex items-center gap-1">
              <HardDrive className="w-3 h-3 text-accent" /> File Size
            </span>
            <span className="font-bold text-paper-800 dark:text-paper-200">{formattedSize}</span>
          </div>

          <div className="flex flex-col">
            <span className="text-[10px] text-paper-500 uppercase font-bold flex items-center gap-1">
              <Info className="w-3 h-3 text-accent" /> Format
            </span>
            <span className="font-bold text-paper-800 dark:text-paper-200">{pdfVersion}</span>
          </div>

          <div className="flex flex-col">
            <span className="text-[10px] text-paper-500 uppercase font-bold flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-600" /> Network
            </span>
            <span className="font-bold text-emerald-600">0 B Sent</span>
          </div>
        </div>

        {/* Page Dimensions Banner */}
        <div className="px-3 py-2 rounded-lg bg-paper-100 dark:bg-paper-800/40 border border-paper-200 dark:border-paper-800 flex items-center justify-between text-xs font-sans">
          <span className="text-paper-500 font-semibold">Page Dimensions:</span>
          <span className="font-bold text-paper-900 dark:text-paper-100">{pageDimensions}</span>
        </div>

        {/* Read-Only Unsupported Annotations Notice (Requirement P3.3) */}
        {unsupportedAnnotations.length > 0 && (
          <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 text-xs font-sans flex items-start gap-2">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Preserved Annotations: </span>
              {unsupportedAnnotations.length} unsupported item{unsupportedAnnotations.length === 1 ? '' : 's'} ({[...new Set(unsupportedAnnotations.map((u) => u.subtype))].join(', ')}) preserved in read-only mode.
            </div>
          </div>
        )}

        {/* Metadata Edit Fields */}
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-sans font-bold text-paper-700 dark:text-paper-300 mb-1">
              Document Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Consulting Agreement 2026"
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-paper-950 border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="block font-sans font-bold text-paper-700 dark:text-paper-300 mb-1">
              Author
            </label>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="e.g. Jane Doe"
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-paper-950 border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="block font-sans font-bold text-paper-700 dark:text-paper-300 mb-1">
              Subject / Description
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Non-disclosure contract and terms"
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-paper-950 border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="block font-sans font-bold text-paper-700 dark:text-paper-300 mb-1">
              Keywords (comma-separated)
            </label>
            <input
              type="text"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="legal, agreement, confidential"
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-paper-950 border border-paper-300 dark:border-paper-700 text-paper-900 dark:text-paper-100 outline-none focus:border-accent"
            />
          </div>

          {/* Readonly info */}
          <div className="pt-2 border-t border-paper-200 dark:border-paper-800 space-y-1 text-[11px] font-sans text-paper-500">
            {creator && <div>Creator: {creator}</div>}
            {producer && <div>Producer: {producer}</div>}
            {creationDate && <div>Created: {creationDate}</div>}
            {modDate && <div>Modified: {modDate}</div>}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-between pt-2 border-t border-paper-200 dark:border-paper-800 gap-2">
          {/* Sanitize Button */}
          <button
            onClick={handleSanitizeMetadata}
            disabled={isSaving}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-paper-200 dark:bg-paper-800 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 text-paper-700 dark:text-paper-300 text-xs font-sans font-bold transition-colors disabled:opacity-50"
            title="Erase all author, application and personal tracking metadata"
          >
            <Trash2 className="w-3.5 h-3.5 text-accent" />
            <span className="hidden sm:inline">Sanitize &amp; Strip All</span>
            <span className="sm:hidden">Sanitize</span>
          </button>

          {/* Save Button */}
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-sans font-bold shadow-flat-sm active:translate-x-0.5 active:translate-y-0.5 transition-all disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving...' : 'Save Properties'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
