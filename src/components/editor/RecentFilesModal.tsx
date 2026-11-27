import React, { useState, useEffect } from 'react';
import { Sheet, Dialog, Stack, Row, Banner, Chip } from '../ui';
import { Clock, HardDrive, Trash2, RotateCcw, AlertTriangle, FileText, CheckCircle2, Edit2, Check, X } from 'lucide-react';
import { recentFilesService, RecentFileItem, VersionSnapshot } from '../../services/recentFilesService';
import { storageManager, StorageEstimateInfo } from '../../services/storageManager';
import { sanitizeFileName } from '../../utils/sanitizeFileName';

interface RecentFilesModalProps {
  isOpen: boolean;
  onClose: () => void;
  isMobile?: boolean;
  onOpenPdf?: (file: File | Blob, name: string) => void;
  onRevertVersion?: (bytes: Uint8Array, label: string) => void;
}

export const RecentFilesModal: React.FC<RecentFilesModalProps> = ({
  isOpen,
  onClose,
  isMobile = false,
  onOpenPdf,
  onRevertVersion,
}) => {
  const [activeTab, setActiveTab] = useState<'recent' | 'versions' | 'storage'>('recent');
  const [recentEnabled, setRecentEnabled] = useState(storageManager.isRecentFilesEnabled());
  const [versionEnabled, setVersionEnabled] = useState(storageManager.isVersionHistoryEnabled());
  const [recentFiles, setRecentFiles] = useState<RecentFileItem[]>([]);
  const [versions, setVersions] = useState<Omit<VersionSnapshot, 'pdfBytes'>[]>([]);
  const [storageInfo, setStorageInfo] = useState<StorageEstimateInfo>({ usageBytes: 0, quotaBytes: 1, percentUsed: 0 });
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const handleStartRename = (item: RecentFileItem) => {
    setEditingId(item.id);
    setEditingName(item.name);
  };

  const handleSaveRename = async (id: string) => {
    const { sanitized } = sanitizeFileName(editingName);
    await recentFilesService.renameRecentFile(id, sanitized);
    setRecentFiles((prev) => prev.map((f) => (f.id === id ? { ...f, name: sanitized } : f)));
    setEditingId(null);
  };

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen]);

  const loadData = async () => {
    setLoading(true);
    try {
      const files = await recentFilesService.getRecentFiles();
      setRecentFiles(files);
      setVersions(recentFilesService.getSessionVersions());
      const est = await storageManager.getStorageEstimate();
      setStorageInfo(est);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleRecent = (enabled: boolean) => {
    storageManager.setRecentFilesEnabled(enabled);
    setRecentEnabled(enabled);
    if (!enabled) {
      recentFilesService.clearAllRecentFiles();
      setRecentFiles([]);
    }
  };

  const handleToggleVersion = (enabled: boolean) => {
    storageManager.setVersionHistoryEnabled(enabled);
    setVersionEnabled(enabled);
    if (!enabled) {
      recentFilesService.clearSessionVersions();
      setVersions([]);
    }
  };

  const handleClearAllRecent = async () => {
    await recentFilesService.clearAllRecentFiles();
    setRecentFiles([]);
    setSuccessMsg('Recent files cleared with zero traces.');
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleOpenFile = async (item: RecentFileItem) => {
    if (!item.hasStoredData) {
      alert('This document was recorded by metadata only. To reload, open the original file.');
      return;
    }
    const blob = await recentFilesService.getRecentFileBlob(item.id);
    if (blob && onOpenPdf) {
      onOpenPdf(blob, item.name);
      onClose();
    }
  };

  const handleRevertVersion = (id: string, action: string) => {
    const bytes = recentFilesService.getVersionBytes(id);
    if (bytes && onRevertVersion) {
      onRevertVersion(bytes, action);
      onClose();
    }
  };

  const content = (
    <Stack gap="4" className="w-full">
      {/* Navigation Tabs */}
      <Row gap="2" className="flex-wrap border-b border-paper-200 dark:border-paper-700 pb-2">
        <Chip
          active={activeTab === 'recent'}
          onClick={() => setActiveTab('recent')}
          aria-label="Recent Files Tab"
        >
          <Clock className="w-3.5 h-3.5 mr-1" />
          Recent Files ({recentFiles.length})
        </Chip>
        <Chip
          active={activeTab === 'versions'}
          onClick={() => setActiveTab('versions')}
          aria-label="Version History Tab"
        >
          <RotateCcw className="w-3.5 h-3.5 mr-1" />
          Version History ({versions.length})
        </Chip>
        <Chip
          active={activeTab === 'storage'}
          onClick={() => setActiveTab('storage')}
          aria-label="Storage Tab"
        >
          <HardDrive className="w-3.5 h-3.5 mr-1" />
          Storage Quota ({storageInfo.percentUsed}%)
        </Chip>
      </Row>

      {successMsg && (
        <Banner variant="success">
          <Row gap="2" align="center">
            <CheckCircle2 className="w-4 h-4 text-paper-900 dark:text-paper-100 flex-shrink-0" />
            <span className="text-xs">{successMsg}</span>
          </Row>
        </Banner>
      )}

      {/* TAB 1: RECENT FILES */}
      {activeTab === 'recent' && (
        <Stack gap="4">
          <div className="p-3 bg-paper-100 dark:bg-paper-800 rounded-lg border border-paper-200 dark:border-paper-700">
            <Row justify="between" align="center" className="flex-wrap gap-2">
              <div>
                <p className="text-sm font-medium text-paper-900 dark:text-paper-100">
                  Remember recent files
                </p>
                <p className="text-xs text-paper-500 dark:text-paper-400 mt-0.5">
                  Stored 100% locally in browser IndexedDB with 7-day auto-purge. Never sent to any server.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={recentEnabled}
                  onChange={(e) => handleToggleRecent(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-paper-300 peer-focus:outline-none rounded-full peer dark:bg-paper-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-paper-900 dark:peer-checked:bg-paper-100"></div>
              </label>
            </Row>
          </div>

          {!recentEnabled ? (
            <Banner variant="info">
              <p className="text-xs text-paper-600 dark:text-paper-400">
                Recent files tracking is <strong>OFF</strong>. Paper Work preserves zero records of opened documents on your device. Toggle the switch above if you wish to retain a 7-day private history.
              </p>
            </Banner>
          ) : recentFiles.length === 0 ? (
            <div className="py-8 text-center text-paper-500 dark:text-paper-400">
              <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm font-medium">No recent documents found</p>
              <p className="text-xs mt-1">Files you open will appear here for up to 7 days.</p>
            </div>
          ) : (
            <Stack gap="2">
              <Row justify="between" align="center">
                <span className="text-xs font-semibold uppercase tracking-wider text-paper-500">
                  Saved Documents
                </span>
                <button
                  onClick={handleClearAllRecent}
                  className="text-xs text-red-600 hover:text-red-700 font-medium flex items-center gap-1 min-h-[32px] px-2 rounded hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear All History
                </button>
              </Row>

              <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                {recentFiles.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 bg-white dark:bg-paper-800 rounded-lg border border-paper-200 dark:border-paper-700 hover:border-paper-400 transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      {editingId === item.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveRename(item.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            autoFocus
                            onFocus={(e) => e.target.select()}
                            className="px-2 py-1 bg-paper-50 dark:bg-paper-950 border border-accent rounded text-base md:text-xs font-sans text-paper-900 dark:text-paper-100 flex-1 min-w-0 min-h-[36px]"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveRename(item.id)}
                            className="p-1 rounded bg-accent text-white hover:bg-accent-hover min-h-[36px] min-w-[36px] flex items-center justify-center"
                            aria-label="Save rename"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="p-1 rounded bg-paper-200 dark:bg-paper-700 text-paper-700 dark:text-paper-300 min-h-[36px] min-w-[36px] flex items-center justify-center"
                            aria-label="Cancel rename"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-medium text-paper-900 dark:text-paper-100 truncate" title={item.name}>
                            {item.name}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleStartRename(item)}
                            className="p-1 text-paper-400 hover:text-accent rounded min-h-[32px] min-w-[32px] flex items-center justify-center"
                            aria-label={`Rename ${item.name}`}
                            title="Rename recent file"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                      <p className="text-xs text-paper-500 dark:text-paper-400 mt-0.5">
                        {item.pageCount} {item.pageCount === 1 ? 'page' : 'pages'} • {storageManager.formatBytes(item.sizeBytes)} • {new Date(item.timestamp).toLocaleDateString()}
                      </p>
                    </div>
                    {item.hasStoredData ? (
                      <button
                        onClick={() => handleOpenFile(item)}
                        className="px-3 py-1.5 bg-paper-900 hover:bg-black dark:bg-paper-100 dark:hover:bg-white text-white dark:text-paper-900 text-xs font-medium rounded min-h-[36px]"
                      >
                        Open
                      </button>
                    ) : (
                      <span className="text-xs text-paper-400 italic">Metadata only</span>
                    )}
                  </div>
                ))}
              </div>
            </Stack>
          )}
        </Stack>
      )}

      {/* TAB 2: VERSION HISTORY */}
      {activeTab === 'versions' && (
        <Stack gap="4">
          <div className="p-3 bg-paper-100 dark:bg-paper-800 rounded-lg border border-paper-200 dark:border-paper-700">
            <Row justify="between" align="center" className="flex-wrap gap-2">
              <div>
                <p className="text-sm font-medium text-paper-900 dark:text-paper-100">
                  Track in-session versions
                </p>
                <p className="text-xs text-paper-500 dark:text-paper-400 mt-0.5">
                  Allows reverting to any point in your current session. Wiped when you close the tab.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={versionEnabled}
                  onChange={(e) => handleToggleVersion(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-paper-300 peer-focus:outline-none rounded-full peer dark:bg-paper-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-paper-900 dark:peer-checked:bg-paper-100"></div>
              </label>
            </Row>
          </div>

          {!versionEnabled ? (
            <Banner variant="info">
              <p className="text-xs text-paper-600 dark:text-paper-400">
                In-session version tracking is currently disabled.
              </p>
            </Banner>
          ) : versions.length === 0 ? (
            <div className="py-8 text-center text-paper-500 dark:text-paper-400">
              <RotateCcw className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm font-medium">No session edits yet</p>
              <p className="text-xs mt-1">Actions you take in the editor will create rollback checkpoints here.</p>
            </div>
          ) : (
            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {versions.map((ver, idx) => (
                <div
                  key={ver.id}
                  className="p-3 bg-white dark:bg-paper-800 rounded-lg border border-paper-200 dark:border-paper-700 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-paper-900 dark:text-paper-100 truncate">
                      {idx === 0 ? 'Current State' : ver.action}
                    </p>
                    <p className="text-xs text-paper-500 dark:text-paper-400 mt-0.5">
                      {ver.pageCount} pages • {storageManager.formatBytes(ver.sizeBytes)} • {new Date(ver.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                  {idx !== 0 && (
                    <button
                      onClick={() => handleRevertVersion(ver.id, ver.action)}
                      className="px-3 py-1.5 bg-paper-200 hover:bg-paper-300 dark:bg-paper-700 dark:hover:bg-paper-600 text-paper-900 dark:text-paper-100 text-xs font-medium rounded min-h-[36px]"
                    >
                      Revert
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Stack>
      )}

      {/* TAB 3: STORAGE QUOTA */}
      {activeTab === 'storage' && (
        <Stack gap="4">
          <div className="p-4 bg-paper-100 dark:bg-paper-800 rounded-lg border border-paper-200 dark:border-paper-700 space-y-3">
            <Row justify="between" align="center">
              <span className="text-sm font-medium text-paper-900 dark:text-paper-100">
                Browser Storage Used
              </span>
              <span className="text-xs font-semibold text-paper-600 dark:text-paper-300">
                {storageManager.formatBytes(storageInfo.usageBytes)} of {storageManager.formatBytes(storageInfo.quotaBytes)} ({storageInfo.percentUsed}%)
              </span>
            </Row>

            {/* Storage Progress Bar */}
            <div className="w-full bg-paper-200 dark:bg-paper-700 rounded-full h-2.5 overflow-hidden">
              <div
                className={`h-2.5 rounded-full transition-all duration-300 ${
                  storageInfo.percentUsed > 80
                    ? 'bg-accent'
                    : 'bg-paper-900 dark:bg-paper-100'
                }`}
                style={{ width: `${Math.max(2, storageInfo.percentUsed)}%` }}
              ></div>
            </div>

            {storageInfo.percentUsed > 80 && (
              <Banner variant="warning">
                <Row gap="2" align="center">
                  <AlertTriangle className="w-4 h-4 text-accent flex-shrink-0" />
                  <span className="text-xs">Storage usage exceeds 80%. Consider clearing cached files or OCR language models.</span>
                </Row>
              </Banner>
            )}
          </div>

          <Row justify="between" align="center" className="pt-2">
            <p className="text-xs text-paper-500 dark:text-paper-400">
              Only offline caches, recent files, and local settings are stored.
            </p>
            <button
              onClick={handleClearAllRecent}
              className="text-xs text-red-600 hover:text-red-700 font-medium px-3 py-1.5 border border-red-200 dark:border-red-900 rounded hover:bg-red-50 dark:hover:bg-red-950/30 min-h-[36px]"
            >
              Purge Local Cache
            </button>
          </Row>
        </Stack>
      )}

      {/* Footer Close */}
      <div className="pt-3 border-t border-paper-200 dark:border-paper-700 flex justify-end">
        <button
          onClick={onClose}
          className="px-4 py-2 bg-paper-200 hover:bg-paper-300 dark:bg-paper-700 dark:hover:bg-paper-600 text-paper-900 dark:text-paper-100 text-xs font-medium rounded min-h-[44px]"
        >
          Close
        </button>
      </div>
    </Stack>
  );

  if (isMobile) {
    return (
      <Sheet isOpen={isOpen} onClose={onClose} title="Files & Storage">
        {content}
      </Sheet>
    );
  }

  return (
    <Dialog isOpen={isOpen} onClose={onClose} title="Files & Storage Management" maxWidth="max-w-lg">
      {content}
    </Dialog>
  );
};
