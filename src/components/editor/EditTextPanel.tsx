import React from 'react';
import { useEditorStore } from '../../store/editorStore';
import { useAnnotateStyleStore } from '../../store/annotateStyleStore';
import { Plus, Eye, EyeOff, Search, Trash2, Type } from 'lucide-react';

interface EditTextPanelProps {
  onOpenSearch?: () => void;
}

export const EditTextPanel: React.FC<EditTextPanelProps> = ({ onOpenSearch }) => {
  const {
    currentPageIndex,
    annotations,
    addAnnotation,
    deleteAnnotation,
    showTextAreas,
    setShowTextAreas,
    setActiveTool,
    setAnnotationSubTool,
    strokeColor,
    fontSize,
  } = useEditorStore();
  const { setEditingTextId } = useAnnotateStyleStore();

  const pageAnnos = annotations[currentPageIndex] || [];
  const textEdits = pageAnnos.filter((a) => a.type === 'text-edit' || a.type === 'text');

  const handleAddFloatingText = () => {
    const idBefore = new Set((useEditorStore.getState().annotations[currentPageIndex] || []).map((a) => a.id));
    addAnnotation({
      type: 'text',
      pageIndex: currentPageIndex,
      x: 0.15,
      y: 0.2,
      width: 0.35,
      height: 0.06,
      color: strokeColor === '#c53a27' ? '#111827' : strokeColor,
      fillColor: 'transparent',
      strokeWidth: 1,
      fontSize: fontSize || 14,
      fontFamily: 'sans-serif',
      text: 'Type text here',
      opacity: 1,
      textAlign: 'left',
    });

    const latest = (useEditorStore.getState().annotations[currentPageIndex] || []).find(
      (a) => !idBefore.has(a.id)
    );
    if (latest) {
      setEditingTextId(latest.id);
    }
    setActiveTool('annotate');
    setAnnotationSubTool('select');
  };

  return (
    <div className="p-4 space-y-4 font-sans text-xs">
      <div className="text-xs font-heading font-bold uppercase tracking-wider text-accent">
        Edit &amp; Add Text
      </div>

      <p className="text-[11px] text-paper-600 dark:text-paper-400 leading-relaxed">
        Click any existing line on the page to rewrite it in place with automatic ink matching, or drop a new free-form text box.
      </p>

      <div className="space-y-2">
        <button
          type="button"
          onClick={handleAddFloatingText}
          className="w-full py-2.5 px-3 rounded-lg bg-accent hover:bg-accent-hover text-white font-bold flex items-center justify-center gap-1.5 shadow-flat-sm"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add New Text Box</span>
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setShowTextAreas(!showTextAreas)}
            className="py-2 px-2 rounded-lg border border-paper-300 dark:border-paper-700 hover:bg-paper-100 dark:hover:bg-paper-800 font-semibold flex items-center justify-center gap-1 text-paper-800 dark:text-paper-200"
          >
            {showTextAreas ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showTextAreas ? 'Hide Outlines' : 'Show Outlines'}</span>
          </button>

          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              className="py-2 px-2 rounded-lg border border-paper-300 dark:border-paper-700 hover:bg-paper-100 dark:hover:bg-paper-800 font-semibold flex items-center justify-center gap-1 text-paper-800 dark:text-paper-200"
            >
              <Search className="w-3.5 h-3.5 text-accent" />
              <span>Find Text</span>
            </button>
          )}
        </div>
      </div>

      {/* Text edits on current page */}
      <div className="space-y-2 pt-2 border-t border-paper-200 dark:border-paper-800">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-paper-700 dark:text-paper-300">
            Edits on Page {currentPageIndex + 1}
          </span>
          <span className="text-[10px] text-paper-500 tabular-nums">{textEdits.length}</span>
        </div>

        {textEdits.length === 0 ? (
          <div className="p-3 rounded-lg bg-white dark:bg-paper-950 border border-dashed border-paper-300 dark:border-paper-700 text-[11px] text-paper-500 text-center">
            No text replacements on this page yet.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {textEdits.map((anno) => (
              <div
                key={anno.id}
                className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white dark:bg-paper-950 border border-paper-200 dark:border-paper-800"
              >
                <button
                  type="button"
                  onClick={() => setEditingTextId(anno.id)}
                  className="flex items-center gap-1.5 min-w-0 text-left flex-1 hover:text-accent"
                >
                  <Type className="w-3.5 h-3.5 shrink-0 text-accent" />
                  <span className="truncate text-[11px] font-semibold">
                    {anno.text || '(empty)'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteAnnotation(anno.id)}
                  className="p-1 rounded text-paper-400 hover:text-red-600 shrink-0"
                  title="Revert this edit"
                  aria-label="Revert text edit"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
