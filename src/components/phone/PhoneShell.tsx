import React, { useState } from 'react';
import { useEditorStore, EditorTool } from '../../store/editorStore';
import { PhoneTopBar } from './PhoneTopBar';
import { PhoneContextBar } from './PhoneContextBar';
import { PhoneCanvasViewport } from './PhoneCanvasViewport';
import { PhoneBottomNav } from './PhoneBottomNav';
import { ChangesSheet } from './ChangesSheet';
import { updateClipSituation } from '../../clip/situationStore';
import { MoreSheet } from './MoreSheet';
import { PhoneBottomSheet } from './PhoneBottomSheet';
import { PhonePagesSheet } from './PhonePagesSheet';
import { PhoneAnnotatePanel } from './PhoneAnnotatePanel';
import { SignaturePad } from '../editor/SignaturePad';
import { RedactPanel } from '../editor/RedactPanel';
import { TextEditModal } from '../editor/TextEditModal';
import { StampsPanel } from '../editor/StampsPanel';
import { CompressPanel } from '../editor/CompressPanel';
import { ConvertPanel } from '../editor/ConvertPanel';
import { CropPanel } from '../editor/CropPanel';
import { SettingsModal } from '../editor/SettingsModal';
import { UnlockModal } from '../editor/UnlockModal';
import { DocumentSearchBar } from '../editor/DocumentSearchBar';
import { PhoneClipAvatar } from './PhoneClipAvatar';
import { PhoneQuickActionsSheet } from './PhoneQuickActionsSheet';
import { Sliders } from 'lucide-react';
import { useMascot, MascotProp } from '../../context/MascotContext';
import { Mascot } from '../brand/Mascot';

interface PhoneShellProps {
  onExport: () => void;
  onOpenNewFile: (files: FileList) => void;
  onCloseDocument: () => void;
  onStartTour: () => void;
  onOpenHelp: () => void;
  onSplitRange?: (range: string) => void;
  onSplitAll?: () => void;
  onUnlock?: (password: string) => void;
}

export const PhoneShell: React.FC<PhoneShellProps> = ({
  onExport,
  onOpenNewFile,
  onCloseDocument,
  onStartTour,
  onOpenHelp,
  onSplitRange,
  onSplitAll,
  onUnlock,
}) => {
  const {
    activeTool,
    setActiveTool,
    currentPageIndex,
    deleteAnnotation,
    addAnnotation,
    updateAnnotation,
    isSearchOpen,
    setIsSearchOpen,
    passwordRequired,
    setPasswordRequired,
  } = useEditorStore();

  const { isQuickActionsOpen, closeQuickActions } = useMascot();

  const [changesOpen, setChangesOpen] = useState(false);
  const [toolSheetOpen, setToolSheetOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsDefaultTab, setSettingsDefaultTab] = useState<'general' | 'clip' | 'storage' | 'diagnostics'>('general');
  const [editingTextItem, setEditingTextItem] = useState<any | null>(null);

  React.useEffect(() => {
    updateClipSituation({
      modalOrSheetOpen:
        toolSheetOpen ||
        moreSheetOpen ||
        settingsOpen ||
        changesOpen ||
        isSearchOpen ||
        passwordRequired ||
        Boolean(editingTextItem),
    });
  }, [
    toolSheetOpen,
    moreSheetOpen,
    settingsOpen,
    changesOpen,
    isSearchOpen,
    passwordRequired,
    editingTextItem,
  ]);

  React.useEffect(() => {
    const onOpenSettings = (e: Event) => {
      const tab = (e as CustomEvent<{ tab?: 'general' | 'clip' | 'storage' | 'diagnostics' }>).detail?.tab || 'general';
      setSettingsDefaultTab(tab);
      setSettingsOpen(true);
    };
    const onOpenChanges = () => setChangesOpen(true);
    window.addEventListener('open-settings-modal', onOpenSettings);
    window.addEventListener('open-changes-modal', onOpenChanges);
    return () => {
      window.removeEventListener('open-settings-modal', onOpenSettings);
      window.removeEventListener('open-changes-modal', onOpenChanges);
    };
  }, []);

  // Review hook listener (VITE_REVIEW / dev review only)
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleReviewAction = (e: any) => {
      const { type, payload } = e.detail || {};
      if (type === 'open-sheet') {
        const { id } = payload || {};
        if (id === 'changes') setChangesOpen(true);
        else if (id === 'more') setMoreSheetOpen(true);
        else if (id === 'settings') setSettingsOpen(true);
        else if (['pages', 'annotate', 'sign', 'redact', 'watermark', 'compress', 'convert'].includes(id)) {
          setActiveTool(id === 'pages' ? 'organize' : id);
          setToolSheetOpen(true);
        } else if (id === 'text-edit') {
          setActiveTool('edit-text');
          setEditingTextItem({
            id: 'sample-line-1',
            text: '1. SCOPE OF SERVICES: The Consultant shall provide document processing.',
            x: 0.1,
            y: 0.2,
            width: 0.8,
            height: 0.05,
            fontSize: 16,
            fontFamily: 'sans-serif',
            color: '#18181b',
          });
        } else if (id === 'close') {
          setChangesOpen(false);
          setToolSheetOpen(false);
          setMoreSheetOpen(false);
          setSettingsOpen(false);
          setEditingTextItem(null);
        }
      }
    };
    window.addEventListener('review-shell-action', handleReviewAction);
    return () => window.removeEventListener('review-shell-action', handleReviewAction);
  }, [setActiveTool]);

  const getToolProp = (tool: EditorTool): MascotProp => {
    switch (tool) {
      case 'organize': return 'merge';
      case 'annotate':
      case 'sign': return 'sign';
      case 'edit-text': return 'edit-text';
      case 'crop': return 'crop';
      case 'watermark': return 'watermark';
      case 'page-numbers': return 'page-numbers';
      case 'redact': return 'redact';
      case 'compress': return 'compress';
      case 'convert': return 'image-to-pdf';
      default: return 'none';
    }
  };

  const handleSelectTool = (tool: EditorTool) => {
    if (activeTool === tool) {
      // Tapping already-active tool toggles its options sheet
      setToolSheetOpen((prev) => !prev);
    } else {
      setActiveTool(tool);
      // For tools requiring dedicated controls or panels, open tool sheet
      if (['organize', 'annotate', 'sign', 'crop', 'watermark', 'page-numbers', 'compress', 'convert'].includes(tool)) {
        setToolSheetOpen(true);
      } else {
        setToolSheetOpen(false);
      }
    }
  };

  const handleSaveTextEdit = (data: any) => {
    if (!editingTextItem) return;
    const targetIdx = editingTextItem.targetPageIndex ?? currentPageIndex;

    if (editingTextItem.id) {
      updateAnnotation(editingTextItem.id, {
        text: data.text,
        fontSize: data.fontSize,
        fontFamily: data.fontFamily,
        fontWeight: data.fontWeight,
        fontStyle: data.fontStyle,
        color: data.color,
        backgroundColor: data.backgroundColor,
        maskPadding: data.paddingX,
        fitToWidth: data.fitToWidth,
      });
    } else {
      addAnnotation({
        type: 'text-edit',
        pageIndex: targetIdx,
        x: editingTextItem.x || 0.1,
        y: editingTextItem.y || 0.1,
        width: editingTextItem.width || 0.3,
        height: editingTextItem.height || 0.05,
        color: data.color,
        backgroundColor: data.backgroundColor,
        strokeWidth: 1,
        fontSize: data.fontSize,
        fontFamily: data.fontFamily,
        fontWeight: data.fontWeight,
        fontStyle: data.fontStyle,
        text: data.text,
        maskPadding: data.paddingX,
        fitToWidth: data.fitToWidth,
      });
    }
    setEditingTextItem(null);
  };

  const getToolSheetTitle = () => {
    switch (activeTool) {
      case 'organize':
        return 'Manage Pages';
      case 'annotate':
        return 'Annotation Tools';
      case 'sign':
        return 'Signature Studio';
      case 'redact':
        return 'Redaction Details';
      case 'watermark':
        return 'Watermark Settings';
      case 'page-numbers':
        return 'Page Numbering';
      case 'compress':
        return 'Compress PDF';
      case 'crop':
        return 'Crop Pages';
      case 'convert':
        return 'Convert PDF';
      default:
        return `${activeTool.replace('-', ' ')} Options`;
    }
  };

  return (
    <div
      data-testid="phone-shell"
      className="h-[100dvh] max-h-[100dvh] w-full max-w-full overflow-x-clip flex flex-col bg-paper-50 dark:bg-paper-950 select-none overscroll-contain pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]"
      style={{
        overscrollBehaviorY: 'contain',
        overflowX: 'clip',
      }}
    >
      {/* 1. Phone Top Bar (Requirement M1.2 & M1.3: 48px height) */}
      <PhoneTopBar
        onExport={onExport}
        onOpenChanges={() => setChangesOpen(true)}
        onOpenNewFile={onOpenNewFile}
        onCloseDocument={onCloseDocument}
        onStartTour={onStartTour}
        onOpenHelp={onOpenHelp}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Search Bar Overlay when Find is open */}
      {isSearchOpen && (
        <div className="w-full shrink-0 z-30 shadow-md">
          <DocumentSearchBar />
        </div>
      )}

      {/* 2. Phone Context Bar (Requirement M1.2 & M2.2: 56px, only when tool active) */}
      <PhoneContextBar
        onOpenToolSheet={() => setToolSheetOpen(true)}
        onOpenTextModal={() => {
          setEditingTextItem({
            id: undefined,
            originalText: '',
            currentText: '',
            x: 50,
            y: 100,
            width: 200,
            height: 24,
            fontSize: 14,
            fontFamily: 'sans-serif',
            color: '#18181b',
          });
        }}
      />

      {/* 3. Phone Canvas Viewport (Requirement M1.2, M1.5 & M2.3) */}
      <div className="flex-1 w-full min-h-0 flex flex-col relative overflow-hidden">
        <PhoneCanvasViewport
          onOpenTextEdit={(item) => setEditingTextItem(item)}
        />
      </div>

      {/* 4. Phone Bottom Nav (Requirement M1.2 & M2.1: 56px height) */}
      <PhoneBottomNav
        onOpenMore={() => setMoreSheetOpen(true)}
        onSelectTool={handleSelectTool}
      />

      {/* 5. Document Changes Sheet (Requirement M1.4 & M2.2) */}
      <ChangesSheet
        isOpen={changesOpen}
        onClose={() => setChangesOpen(false)}
      />

      {/* 6. Active Tool Options Bottom Sheet (Requirement M2.2: 40% & 85% snap points, non-modal for tools) */}
      <PhoneBottomSheet
        isOpen={toolSheetOpen}
        onClose={() => setToolSheetOpen(false)}
        title={getToolSheetTitle()}
        icon={<Sliders className="w-4 h-4 text-accent" />}
        isModal={false}
        initialSnap={activeTool === 'organize' ? 'full' : 'half'}
      >
        {activeTool === 'sign' && (
          <SignaturePad onClose={() => setToolSheetOpen(false)} />
        )}

        {activeTool === 'annotate' && (
          <PhoneAnnotatePanel onClose={() => setToolSheetOpen(false)} />
        )}

        {activeTool === 'redact' && (
          <RedactPanel />
        )}

        {activeTool === 'organize' && (
          <div className="flex-1 min-h-0 h-full flex flex-col">
            <PhonePagesSheet
              onAddFiles={onOpenNewFile}
              onSplitRange={onSplitRange}
              onClose={() => setToolSheetOpen(false)}
            />
          </div>
        )}

        {(activeTool === 'watermark' || activeTool === 'page-numbers') && (
          <StampsPanel />
        )}

        {activeTool === 'compress' && (
          <CompressPanel />
        )}

        {activeTool === 'convert' && (
          <ConvertPanel />
        )}

        {activeTool === 'crop' && (
          <CropPanel />
        )}

        {!['sign', 'annotate', 'redact', 'organize', 'crop', 'watermark', 'page-numbers', 'compress', 'convert'].includes(activeTool) && (
          <div className="p-4 text-center text-sm font-sans text-paper-700 dark:text-paper-300">
            Options for {activeTool.replace('-', ' ')} are ready in the context bar above.
          </div>
        )}
      </PhoneBottomSheet>

      {/* 7. Mobile More Tools Sheet (Requirement M2.4: 12 comprehensive tools) */}
      <MoreSheet
        isOpen={moreSheetOpen}
        onClose={() => setMoreSheetOpen(false)}
        onSelectTool={(tool) => {
          setActiveTool(tool);
          setToolSheetOpen(true);
        }}
        onOpenFind={() => setIsSearchOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenHelp={onOpenHelp}
        onOpenUnlock={() => setPasswordRequired(true)}
        onExitToSite={onCloseDocument}
        onStartTour={onStartTour}
      />

      {/* 8. Settings Modal */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        defaultTab={settingsDefaultTab}
      />

      {/* 9. Password Unlock Modal */}
      {passwordRequired && onUnlock && (
        <UnlockModal
          onUnlock={onUnlock}
        />
      )}

      {/* 10. Text Edit Modal for Mobile (Requirement M3.4 preview & edit) */}
      {editingTextItem && (
        <TextEditModal
          item={editingTextItem}
          canvasWidth={editingTextItem.modalCanvasWidth || 360}
          canvasHeight={editingTextItem.modalCanvasHeight || 500}
          onSave={handleSaveTextEdit}
          onDelete={
            editingTextItem.id
              ? () => {
                  deleteAnnotation(editingTextItem.id);
                  setEditingTextItem(null);
                }
              : undefined
          }
          onClose={() => setEditingTextItem(null)}
        />
      )}

      {/* 11. Phone Clip Avatar & Quick Actions Sheet (Requirement A1, A3, A6) */}
      <PhoneClipAvatar
        onOpenHelp={onOpenHelp}
        onOpenSettings={() => setSettingsOpen(true)}
        onReplayTour={onStartTour}
      />

      <PhoneQuickActionsSheet
        isOpen={isQuickActionsOpen}
        onClose={closeQuickActions}
        onOpenMoreTools={() => setMoreSheetOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenHelp={onOpenHelp}
        onCloseDocument={onCloseDocument}
      />
    </div>
  );
};
