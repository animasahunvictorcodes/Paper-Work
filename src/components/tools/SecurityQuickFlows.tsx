import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { ToolQuickFlow, QuickFlowResult } from './ToolQuickFlow';
import { estimateOperationMemory } from '../../services/engine/memoryBudgeter';
import { classifyPdfError, PdfOperationError } from '../../services/engine/errorTaxonomy';
import { buildOutputFileName } from '../../services/engine/fileName';
import { useEditorStore } from '../../store/editorStore';

export const SecurityQuickFlow: React.FC<{ mode: 'protect' | 'unlock' }> = ({ mode }) => {
  const navigate = useNavigate();
  const { setDocument, resetEditor, setActiveTool } = useEditorStore();

  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStage, setProgressStage] = useState('');
  const [error, setError] = useState<PdfOperationError | null>(null);
  const [result, setResult] = useState<QuickFlowResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const budget = file ? estimateOperationMemory('flatten', file.size) : null;

  const handleFilesSelected = (fileList: FileList) => {
    const f = fileList[0];
    if (!f) return;
    setError(null);
    setFile(f);
  };

  const handleProcess = async () => {
    if (!file) return;
    if (!password.trim()) {
      setError(
        classifyPdfError(
          new Error(
            mode === 'protect'
              ? 'Enter an open password before protecting this PDF.'
              : 'Enter the document password to unlock it.'
          )
        )
      );
      return;
    }

    setError(null);
    setIsProcessing(true);
    setProgressPercent(20);
    setProgressStage(
      mode === 'protect' ? 'Encrypting PDF with AES-256 locally...' : 'Decrypting PDF locally...'
    );

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { passwordProtectService } = await import('../../services/passwordProtectService');
      const { pdfWorkerClient } = await import('../../services/pdfWorkerClient');

      let outBytes: Uint8Array;
      if (mode === 'protect') {
        const opts = {
          userPassword: password,
          ownerPassword: ownerPassword.trim() || password,
          algorithm: 'aes-256' as const,
          permissions: {
            allowPrinting: 'high' as const,
            allowCopying: true,
            allowModifying: true,
            allowAnnotating: true,
            allowAccessibility: true,
          },
        };
        outBytes = await pdfWorkerClient.encryptPdf(bytes, opts, {
          signal: controller.signal,
          onProgress: (pct, msg) => {
            setProgressPercent(pct);
            setProgressStage(msg);
          },
          fallback: () => passwordProtectService.encryptPdfDirect(bytes, opts),
        });
      } else {
        outBytes = await pdfWorkerClient.unlockPdfVector(bytes, password, {
          signal: controller.signal,
          onProgress: (pct, msg) => {
            setProgressPercent(pct);
            setProgressStage(msg);
          },
          fallback: () => passwordProtectService.unlockPdfVectorDirect(bytes, password),
        });
      }

      setResult({
        bytes: outBytes,
        fileName: buildOutputFileName(file.name, mode === 'protect' ? 'protected' : 'unlocked', 'pdf'),
        mimeType: 'application/pdf',
        summaryText:
          mode === 'protect'
            ? `Encrypted with AES-256 (R=6) · ${(outBytes.byteLength / 1024).toFixed(1)} KB`
            : `Password removed locally · ${(outBytes.byteLength / 1024).toFixed(1)} KB`,
      });
    } catch (err) {
      setError(classifyPdfError(err));
    } finally {
      setIsProcessing(false);
      abortRef.current = null;
    }
  };

  const handleOpenInEditor = (res: QuickFlowResult) => {
    resetEditor();
    setDocument(res.fileName, res.bytes, res.pageCount || 1);
    setActiveTool('organize');
    navigate('/editor?tool=organize');
  };

  const optionsSlot = file ? (
    <div className="p-3 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 space-y-2 text-xs">
      <label className="block space-y-1">
        <span className="font-semibold text-paper-600 dark:text-paper-400">
          {mode === 'protect' ? 'Open password (AES-256)' : 'Current document password'}
        </span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter password"
          className="w-full px-2.5 py-1.5 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-950"
        />
      </label>
      {mode === 'protect' && (
        <label className="block space-y-1">
          <span className="font-semibold text-paper-600 dark:text-paper-400">
            Owner password (optional)
          </span>
          <input
            type="password"
            value={ownerPassword}
            onChange={(e) => setOwnerPassword(e.target.value)}
            placeholder="Defaults to open password"
            className="w-full px-2.5 py-1.5 rounded border border-paper-300 dark:border-paper-700 bg-paper-50 dark:bg-paper-950"
          />
        </label>
      )}
      <p className="text-[11px] text-paper-500">
        Only for files you own or are authorized to modify. Paper Work never guesses or cracks passwords.
      </p>
    </div>
  ) : null;

  return (
    <ToolQuickFlow
      accept="application/pdf"
      multiple={false}
      dropLabel={
        mode === 'protect'
          ? 'Drop a PDF here to protect with AES-256'
          : 'Drop a password-protected PDF here to unlock'
      }
      dropSublabel={
        mode === 'protect'
          ? 'Encrypt locally using Web Crypto AES-256 Revision 6. Zero uploads.'
          : 'Remove a password you supply, preserving vector text and pages. Zero uploads.'
      }
      selectButtonLabel={file ? 'Choose Different PDF' : 'Select PDF File'}
      processButtonLabel={mode === 'protect' ? 'Protect PDF' : 'Unlock PDF'}
      canProcess={Boolean(file) && password.trim().length > 0}
      isProcessing={isProcessing}
      progressPercent={progressPercent}
      progressStage={progressStage}
      error={error}
      budget={budget}
      result={result}
      nextSteps={
        mode === 'protect'
          ? [
              { slug: 'unlock-pdf', label: 'Unlock PDF' },
              { slug: 'compress-pdf', label: 'Compress PDF' },
            ]
          : [
              { slug: 'edit-pdf', label: 'Edit PDF' },
              { slug: 'merge-pdf', label: 'Merge PDFs' },
            ]
      }
      onFilesSelected={handleFilesSelected}
      onPrefetch={() => {
        void import('../../services/passwordProtectService');
      }}
      onProcess={handleProcess}
      onCancel={() => abortRef.current?.abort()}
      onReset={() => {
        setFile(null);
        setPassword('');
        setOwnerPassword('');
        setResult(null);
        setError(null);
      }}
      onOpenInEditor={handleOpenInEditor}
      onResultFileNameChange={(name) =>
        setResult((prev) => (prev ? { ...prev, fileName: name } : prev))
      }
      fileListSlot={
        file ? (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-900 text-xs">
            <FileText className="w-4 h-4 text-accent shrink-0" />
            <span className="truncate font-semibold">{file.name}</span>
            <span className="text-paper-500 shrink-0">{(file.size / 1024).toFixed(0)} KB</span>
          </div>
        ) : null
      }
      optionsSlot={optionsSlot}
    />
  );
};
