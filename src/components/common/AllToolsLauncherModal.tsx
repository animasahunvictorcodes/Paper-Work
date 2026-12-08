import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { toolRegistry, ToolCategory, ToolDefinition, CATEGORY_LABELS } from '../../services/toolRegistry';
import { useEditorStore, EditorTool } from '../../store/editorStore';
import { Dialog } from '../ui/Dialog';
import { Sheet } from '../ui/Sheet';
import { AppIcon, IconKey } from './iconMap';
import { Search, X, ShieldAlert, Sparkles, Camera, Cpu } from 'lucide-react';
import { useActiveShell } from '../../hooks/useActiveShell';

export interface AllToolsLauncherModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTool?: (toolId: string) => void;
}

export const AllToolsLauncherModal: React.FC<AllToolsLauncherModalProps> = ({
  isOpen,
  onClose,
  onSelectTool,
}) => {
  const activeShell = useActiveShell();
  const isMobile = activeShell === 'phone';
  const navigate = useNavigate();
  const { setActiveTool } = useEditorStore();

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ToolCategory | 'all'>('all');

  const tools = useMemo(() => {
    let list = query.trim() ? toolRegistry.searchTools(query) : toolRegistry.getAllTools();
    if (selectedCategory !== 'all') {
      list = list.filter((t) => t.category === selectedCategory);
    }
    return list;
  }, [query, selectedCategory]);

  const categories: (ToolCategory | 'all')[] = [
    'all',
    'organize',
    'edit',
    'sign',
    'secure',
    'convert',
    'scan',
  ];

  const handleLaunchTool = (tool: ToolDefinition) => {
    onClose();

    if (onSelectTool) {
      onSelectTool(tool.id);
    }

    if (tool.id === 'ask-clip') {
      window.dispatchEvent(new CustomEvent('open-ask-clip'));
      return;
    }

    if (tool.id === 'scan') {
      window.dispatchEvent(new CustomEvent('open-document-scanner'));
      return;
    }

    if (tool.id === 'smart-redact') {
      window.dispatchEvent(new CustomEvent('open-smart-redact'));
      return;
    }

    if (tool.id === 'compress') {
      window.dispatchEvent(new CustomEvent('open-target-compress'));
      return;
    }

    if (tool.id === 'clean-doc') {
      window.dispatchEvent(new CustomEvent('open-clean-doc'));
      return;
    }

    if (tool.id === 'ocr') {
      window.dispatchEvent(new CustomEvent('open-ocr'));
      return;
    }

    if (tool.id === 'compare') {
      window.dispatchEvent(new CustomEvent('open-compare'));
      return;
    }

    if (tool.id === 'make-fillable') {
      window.dispatchEvent(new CustomEvent('open-forms'));
      return;
    }

    if (tool.id === 'protect') {
      window.dispatchEvent(new CustomEvent('open-protect'));
      return;
    }

    if (tool.id === 'validate-repair' || tool.id === 'image-tools' || tool.id === 'html-to-pdf') {
      window.dispatchEvent(new CustomEvent('open-pdf-utilities', { detail: { tab: tool.id } }));
      return;
    }

    if (tool.id === 'text-tools') {
      window.dispatchEvent(new CustomEvent('open-text-tools'));
      return;
    }

    if (tool.editorToolId) {
      setActiveTool(tool.editorToolId as EditorTool);
    } else if (tool.marketingRoute) {
      navigate(tool.marketingRoute);
    }
  };

  const content = (
    <div className="flex flex-col gap-3 min-w-0 font-sans">
      {/* Search Input Bar */}
      <div className="relative shrink-0">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-paper-400 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search all 20+ PDF tools..."
          className="w-full pl-9 pr-9 py-2 bg-white dark:bg-paper-950 border border-paper-300 dark:border-paper-700 rounded-xl text-xs font-sans text-paper-900 dark:text-paper-100 placeholder:text-paper-400 focus:outline-none focus:ring-2 focus:ring-accent"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="p-1 absolute right-2.5 top-1/2 -translate-y-1/2 text-paper-400 hover:text-paper-900 dark:hover:text-paper-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Category Filter Chips (horizontal scroll) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar shrink-0" data-scroll="x">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`min-h-[32px] px-3 py-1 rounded-full text-xs font-sans font-medium whitespace-nowrap transition-all select-none border shrink-0 ${
              selectedCategory === cat
                ? 'bg-accent text-white border-accent shadow-flat-sm font-bold'
                : 'bg-paper-100 dark:bg-paper-800 text-paper-700 dark:text-paper-300 border-paper-300 dark:border-paper-700 hover:bg-paper-200'
            }`}
          >
            {cat === 'all' ? 'All Tools' : CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {/* Tools Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1 overflow-y-auto max-h-[55dvh]" data-scroll="y">
        {tools.map((tool) => (
          <button
            key={tool.id}
            type="button"
            onClick={() => handleLaunchTool(tool)}
            className="flex items-start gap-3 p-3 rounded-xl border border-paper-200 dark:border-paper-800 bg-white/70 dark:bg-paper-850/70 hover:border-accent hover:bg-paper-50 dark:hover:bg-paper-800 text-left transition-all active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-accent group"
          >
            <div className="w-9 h-9 rounded-xl bg-paper-100 dark:bg-paper-800 border border-paper-200 dark:border-paper-700 flex items-center justify-center shrink-0 group-hover:bg-accent/10 transition-colors">
              <AppIcon name={tool.icon as IconKey} className="w-5 h-5 text-accent" />
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-xs text-paper-900 dark:text-paper-100 truncate group-hover:text-accent transition-colors">
                  {tool.name}
                </span>
                {tool.requirements.camera && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-sans font-bold shrink-0">
                    Camera
                  </span>
                )}
                {tool.requirements.wasm && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-sans font-bold shrink-0">
                    WASM
                  </span>
                )}
              </div>
              <p className="text-[11px] text-paper-500 font-sans leading-snug line-clamp-2">
                {tool.description}
              </p>
            </div>
          </button>
        ))}

        {tools.length === 0 && (
          <div className="col-span-full py-8 text-center text-paper-500 font-sans text-xs">
            No tools match &quot;{query}&quot;. Try searching &quot;sign&quot;, &quot;compress&quot;, or &quot;redact&quot;.
          </div>
        )}
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <Sheet
        isOpen={isOpen}
        onClose={onClose}
        title="All PDF Tools"
        description="Every tool runs 100% on your device with zero cloud tracking"
        historyKey="allToolsSheet"
      >
        {content}
      </Sheet>
    );
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="All PDF Tools Directory"
      description="Select any document tool. Every action is processed 100% locally on your machine."
      maxWidth="max-w-3xl"
      historyKey="allToolsDialog"
    >
      {content}
    </Dialog>
  );
};
