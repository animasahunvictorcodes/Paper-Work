import React, { useState } from 'react';
import { Sheet, Dialog, Stack, Row, Banner, Chip } from '../ui';
import {
  batesNumberingService,
  BatesOptions,
  BatesPosition,
  BatesFontFamily,
  BatesLogEntry,
} from '../../services/batesNumberingService';
import { Shield, Check, Download } from 'lucide-react';

interface BatesNumberingModalProps {
  isOpen: boolean;
  onClose: () => void;
  isMobile: boolean;
  activePdfBytes: Uint8Array | null;
  activeFileName?: string;
  totalPages: number;
  onApplyBates: (newPdfBytes: Uint8Array, message: string) => void;
  onNotify?: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

export const BatesNumberingModal: React.FC<BatesNumberingModalProps> = ({
  isOpen,
  onClose,
  isMobile,
  activePdfBytes,
  activeFileName = 'Document.pdf',
  totalPages,
  onApplyBates,
  onNotify,
}) => {
  const [prefix, setPrefix] = useState('CONFIDENTIAL-');
  const [startNumber, setStartNumber] = useState(1);
  const [paddingDigits, setPaddingDigits] = useState(6);
  const [suffix, setSuffix] = useState('');
  const [position, setPosition] = useState<BatesPosition>('bottom-right');
  const [pageScope, setPageScope] = useState<'all' | 'skip-cover' | 'custom'>('all');
  const [customRange, setCustomRange] = useState('');
  const [fontFamily, setFontFamily] = useState<BatesFontFamily>('Helvetica');
  const [fontSize, setFontSize] = useState(10);
  const [color, setColor] = useState<'black' | 'gray' | 'red' | 'blue'>('black');
  const [includeBackgroundPill, setIncludeBackgroundPill] = useState(true);

  const [isApplying, setIsApplying] = useState(false);
  const [lastLog, setLastLog] = useState<BatesLogEntry[] | null>(null);

  const previewString = batesNumberingService.formatBatesNumber(
    startNumber,
    prefix,
    paddingDigits,
    suffix
  );

  const handleApply = async () => {
    if (!activePdfBytes) return;
    setIsApplying(true);

    try {
      const options: BatesOptions = {
        prefix,
        startNumber,
        paddingDigits,
        suffix,
        position,
        marginX: 36,
        marginY: 36,
        pageScope,
        customPageRange: customRange,
        fontFamily,
        fontSize,
        color,
        includeBackgroundPill,
      };

      const result = await batesNumberingService.applyBatesNumbering(activePdfBytes, options);
      setLastLog(result.log);
      onApplyBates(
        result.pdfBytes,
        `Stamped ${result.log.length} pages with Bates numbering (${previewString})`
      );
      onNotify?.(
        `Bates numbering stamped successfully across ${result.log.length} pages`,
        'success'
      );
      onClose();
    } catch (err: any) {
      onNotify?.(`Failed to apply Bates numbering: ${err.message}`, 'error');
    } finally {
      setIsApplying(false);
    }
  };

  const handleDownloadCsv = () => {
    if (!lastLog) return;
    const csvContent = batesNumberingService.generateBatesIndexCsv(activeFileName, lastLog);
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Bates-Index-${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify?.('Bates production index CSV downloaded', 'success');
  };

  const positions: { key: BatesPosition; label: string }[] = [
    { key: 'top-left', label: 'Top Left' },
    { key: 'top-center', label: 'Top Center' },
    { key: 'top-right', label: 'Top Right' },
    { key: 'bottom-left', label: 'Bottom Left' },
    { key: 'bottom-center', label: 'Bottom Center' },
    { key: 'bottom-right', label: 'Bottom Right' },
  ];

  const content = (
    <Stack gap="4" className="p-4 overflow-y-auto max-h-[82dvh] text-paper-800 dark:text-paper-100">
      <Banner variant="info">
        <Row gap="2" align="center">
          <Shield className="w-4 h-4 text-emerald-600" />
          <span className="text-xs font-semibold">Legal & Compliance Bates Stamping</span>
        </Row>
        <p className="text-xs text-paper-600 dark:text-paper-300 mt-0.5">
          Standard sequential Bates stamping for legal discovery and evidence pagination. Stamps are injected as native vector text without rasterizing document pages.
        </p>
      </Banner>

      {/* Live Sample Preview Card */}
      <div className="bg-paper-50 dark:bg-paper-900 border border-paper-200 dark:border-paper-800 rounded-xl p-4 text-center">
        <span className="text-[10px] uppercase font-bold text-paper-500 tracking-wider block mb-1">
          Live Stamp Preview (Page 1):
        </span>
        <div className="inline-block px-3 py-1.5 bg-white dark:bg-paper-800 border border-paper-300 dark:border-paper-700 rounded-md font-sans text-sm font-bold shadow-sm">
          <span
            style={{
              color:
                color === 'red'
                  ? '#dc2626'
                  : color === 'blue'
                  ? '#2563eb'
                  : color === 'gray'
                  ? '#64748b'
                  : '#0f172a',
            }}
          >
            {previewString}
          </span>
        </div>
        <p className="text-[11px] text-paper-500 mt-1">
          Next: {batesNumberingService.formatBatesNumber(startNumber + 1, prefix, paddingDigits, suffix)}
        </p>
      </div>

      {/* Configuration Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-paper-600 dark:text-paper-300 block mb-1">
            Prefix
          </label>
          <input
            type="text"
            value={prefix}
            onChange={(e) => setPrefix(e.target.value)}
            className="w-full text-xs px-3 py-2 rounded-lg border border-paper-300 dark:border-paper-600 bg-white dark:bg-paper-900 font-sans"
            placeholder="e.g. PLAINTIFF-EX-"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-paper-600 dark:text-paper-300 block mb-1">
            Suffix
          </label>
          <input
            type="text"
            value={suffix}
            onChange={(e) => setSuffix(e.target.value)}
            className="w-full text-xs px-3 py-2 rounded-lg border border-paper-300 dark:border-paper-600 bg-white dark:bg-paper-900 font-sans"
            placeholder="e.g. -CONFIDENTIAL"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-paper-600 dark:text-paper-300 block mb-1">
            Start Number
          </label>
          <input
            type="number"
            min="1"
            value={startNumber}
            onChange={(e) => setStartNumber(Math.max(1, parseInt(e.target.value, 10) || 1))}
            className="w-full text-xs px-3 py-2 rounded-lg border border-paper-300 dark:border-paper-600 bg-white dark:bg-paper-900 font-sans"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-paper-600 dark:text-paper-300 block mb-1">
            Zero Padding Digits
          </label>
          <Row gap="2">
            {[4, 6, 8].map((digits) => (
              <Chip
                key={digits}
                active={paddingDigits === digits}
                onClick={() => setPaddingDigits(digits)}
              >
                {digits} Digits
              </Chip>
            ))}
          </Row>
        </div>
      </div>

      {/* Position Matrix (6 standard legal positions) */}
      <div>
        <label className="text-xs font-bold text-paper-500 uppercase tracking-wide block mb-2">
          Stamp Position:
        </label>
        <div className="grid grid-cols-3 gap-2">
          {positions.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPosition(p.key)}
              className={`py-2 px-1 text-center rounded-lg border text-xs font-semibold transition-all ${
                position === p.key
                  ? 'bg-paper-900 text-white dark:bg-white dark:text-paper-900 border-paper-900 dark:border-white shadow-sm'
                  : 'bg-paper-50 dark:bg-paper-800 border-paper-200 dark:border-paper-700 hover:bg-paper-100 text-paper-700 dark:text-paper-300'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Page Scope Selection */}
      <div>
        <label className="text-xs font-bold text-paper-500 uppercase tracking-wide block mb-2">
          Page Range:
        </label>
        <Row gap="2" wrap>
          <Chip active={pageScope === 'all'} onClick={() => setPageScope('all')}>
            All Pages ({totalPages})
          </Chip>
          <Chip active={pageScope === 'skip-cover'} onClick={() => setPageScope('skip-cover')}>
            Skip Cover Page (Pages 2 - {totalPages})
          </Chip>
          <Chip active={pageScope === 'custom'} onClick={() => setPageScope('custom')}>
            Custom Range
          </Chip>
        </Row>

        {pageScope === 'custom' && (
          <div className="mt-2">
            <input
              type="text"
              value={customRange}
              onChange={(e) => setCustomRange(e.target.value)}
              placeholder="e.g. 1-5, 8, 11-15"
              className="w-full text-xs px-3 py-2 rounded-lg border border-paper-300 dark:border-paper-600 bg-white dark:bg-paper-900 font-sans"
            />
          </div>
        )}
      </div>

      {/* Styling Options */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-paper-200 dark:border-paper-800">
        <div>
          <label className="text-[11px] font-semibold text-paper-600 dark:text-paper-300 block mb-1">
            Font Family
          </label>
          <select
            value={fontFamily}
            onChange={(e) => setFontFamily(e.target.value as BatesFontFamily)}
            className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-paper-300 dark:border-paper-600 bg-white dark:bg-paper-900"
          >
            <option value="Helvetica">Helvetica Bold</option>
            <option value="Courier">Courier Bold (Typewriter)</option>
            <option value="TimesRoman">Times Roman Bold</option>
          </select>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-paper-600 dark:text-paper-300 block mb-1">
            Font Size
          </label>
          <select
            value={fontSize}
            onChange={(e) => setFontSize(parseInt(e.target.value, 10))}
            className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-paper-300 dark:border-paper-600 bg-white dark:bg-paper-900"
          >
            <option value="8">8 pt (Compact)</option>
            <option value="10">10 pt (Standard)</option>
            <option value="12">12 pt (Large)</option>
            <option value="14">14 pt (Prominent)</option>
          </select>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-paper-600 dark:text-paper-300 block mb-1">
            Ink Color
          </label>
          <select
            value={color}
            onChange={(e) => setColor(e.target.value as any)}
            className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-paper-300 dark:border-paper-600 bg-white dark:bg-paper-900"
          >
            <option value="black">Black (Default)</option>
            <option value="gray">Dark Gray</option>
            <option value="red">Red (Confidential)</option>
            <option value="blue">Navy Blue</option>
          </select>
        </div>
      </div>

      {/* Legibility Pill Checkbox */}
      <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
        <input
          type="checkbox"
          checked={includeBackgroundPill}
          onChange={(e) => setIncludeBackgroundPill(e.target.checked)}
          className="rounded accent-red-600"
        />
        <span>Draw subtle white background pill (ensures stamp legibility over existing text/images)</span>
      </label>

      {/* Footer Actions */}
      <Row justify="between" align="center" className="pt-2 border-t border-paper-200 dark:border-paper-800">
        <button
          type="button"
          className="px-4 py-2 rounded-xl border border-paper-300 dark:border-paper-600 font-semibold text-xs hover:bg-paper-100 dark:hover:bg-paper-800 min-h-[44px]"
          onClick={onClose}
        >
          <span>Cancel</span>
        </button>

        <Row gap="2">
          {lastLog && (
            <button
              type="button"
              className="px-4 py-2 rounded-xl border border-paper-300 dark:border-paper-600 font-semibold text-xs hover:bg-paper-100 dark:hover:bg-paper-800 flex items-center gap-1.5 min-h-[44px]"
              onClick={handleDownloadCsv}
            >
              <Download className="w-4 h-4" />
              <span>Download Index CSV</span>
            </button>
          )}

          <button
            type="button"
            className="px-4 py-2 rounded-xl bg-red-600 text-white font-semibold text-xs hover:bg-red-700 flex items-center gap-2 shadow-sm min-h-[44px] disabled:opacity-50"
            onClick={handleApply}
            disabled={isApplying}
          >
            <Check className="w-4 h-4" />
            <span>{isApplying ? 'Applying Stamps...' : 'Stamp Bates Numbers'}</span>
          </button>
        </Row>
      </Row>
    </Stack>
  );

  if (isMobile) {
    return (
      <Sheet isOpen={isOpen} onClose={onClose} title="Bates Numbering">
        {content}
      </Sheet>
    );
  }

  return (
    <Dialog isOpen={isOpen} onClose={onClose} title="Bates Numbering & Legal Stamping" maxWidth="max-w-2xl">
      {content}
    </Dialog>
  );
};
