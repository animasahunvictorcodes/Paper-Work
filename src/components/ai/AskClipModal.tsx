import React, { useState, useEffect, useRef } from 'react';
import { useEditorStore } from '../../store/editorStore';
import { askClipAI, AskClipMessage, CitationReference } from '../../services/askClipAI';
import { Mascot } from '../brand/Mascot';
import {
  Sparkles,
  Send,
  X,
  FileText,
  DollarSign,
  Calendar,
  ShieldAlert,
  CornerDownRight,
  ShieldCheck,
  Bot,
  RotateCcw,
} from 'lucide-react';

interface AskClipModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJumpToCitation?: (citation: CitationReference) => void;
}

export const AskClipModal: React.FC<AskClipModalProps> = ({
  isOpen,
  onClose,
  onJumpToCitation,
}) => {
  const { pages, sourceDocs, setCurrentPageIndex, fileName } = useEditorStore();

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<AskClipMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `Ask a question or enter keywords for **${fileName || 'this document'}** to find matching passages and page links.\n\nRuns **100% on your device**. Nothing leaves your browser.`,
      timestamp: Date.now(),
    },
  ]);
  const [isThinking, setIsThinking] = useState(false);
  const [builtInEngineStatus, setBuiltInEngineStatus] = useState<string>('On-Device Document Finder');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      askClipAI.checkBuiltInAIAvailability().then((status) => {
        if (status === 'readily') {
          setBuiltInEngineStatus('Browser On-Device Model Ready');
        } else {
          setBuiltInEngineStatus('100% On-Device Document Search');
        }
      });
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  if (!isOpen) return null;

  const handleSend = async (questionText?: string) => {
    const q = (questionText || input).trim();
    if (!q || isThinking) return;

    const userMsg: AskClipMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      content: q,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsThinking(true);

    try {
      const response = await askClipAI.askQuestion(q, pages, sourceDocs);
      setMessages((prev) => [...prev, response]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          content: 'Oops! I had trouble reading that section. Please try rephrasing your question.',
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleCitationClick = (citation: CitationReference) => {
    setCurrentPageIndex(citation.pageIndex);
    if (onJumpToCitation) {
      onJumpToCitation(citation);
    }
    // Highlight beacon
    window.dispatchEvent(
      new CustomEvent('highlight-citation', {
        detail: citation,
      })
    );
  };

  const quickPrompts = [
    { label: 'Summarize document', icon: <FileText className="w-3.5 h-3.5 text-blue-500" /> },
    { label: 'Find amounts & fees', icon: <DollarSign className="w-3.5 h-3.5 text-emerald-500" /> },
    { label: 'Key dates & deadlines', icon: <Calendar className="w-3.5 h-3.5 text-amber-500" /> },
    { label: 'Termination & renewal', icon: <ShieldAlert className="w-3.5 h-3.5 text-paper-500 dark:text-paper-400" /> },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Clip Document Finder"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in"
    >
      <div className="w-full max-w-lg bg-paper-50 dark:bg-paper-900 border border-paper-300 dark:border-paper-700 rounded-2xl shadow-2xl flex flex-col h-[85dvh] max-h-[680px] overflow-hidden font-sans">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-paper-200 dark:border-paper-800 bg-paper-100/80 dark:bg-paper-850/80 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <Mascot size={38} state={isThinking ? 'thinking' : 'happy'} prop="none" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 font-bold text-sm text-paper-900 dark:text-paper-100">
                <span>Find in Document</span>
                <span className="px-1.5 py-0.5 text-[10px] font-sans font-semibold bg-paper-200 dark:bg-paper-800 text-paper-700 dark:text-paper-300 rounded-full border border-paper-300 dark:border-paper-700">
                  Local
                </span>
              </div>
              <div className="flex items-center gap-1 text-[11px] text-paper-500 font-sans">
                <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span>{builtInEngineStatus}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-paper-500 hover:text-paper-900 dark:hover:text-paper-100 hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors"
            aria-label="Close document finder"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Suggestion Chips */}
        <div className="px-3 py-2 bg-paper-100/50 dark:bg-paper-850/50 border-b border-paper-200 dark:border-paper-800 overflow-x-auto no-scrollbar flex items-center gap-1.5 shrink-0">
          {quickPrompts.map((qp) => (
            <button
              key={qp.label}
              type="button"
              onClick={() => handleSend(qp.label)}
              className="px-2.5 py-1 rounded-full bg-paper-200/80 dark:bg-paper-800/80 hover:bg-paper-300 dark:hover:bg-paper-700 text-paper-800 dark:text-paper-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors shrink-0 border border-paper-300/60 dark:border-paper-700/60"
            >
              {qp.icon}
              <span>{qp.label}</span>
            </button>
          ))}
        </div>

        {/* Chat Stream Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((m) => {
            const isUser = m.role === 'user';
            return (
              <div
                key={m.id}
                className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="shrink-0 mt-0.5">
                    <div className="w-7 h-7 rounded-full bg-accent/15 border border-accent/30 flex items-center justify-center text-accent">
                      <Bot className="w-4 h-4" />
                    </div>
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs font-sans leading-relaxed shadow-xs ${
                    isUser
                      ? 'bg-accent text-accent-contrast rounded-tr-xs font-medium'
                      : 'bg-white dark:bg-paper-950 text-paper-900 dark:text-paper-100 border border-paper-200 dark:border-paper-800 rounded-tl-xs space-y-2'
                  }`}
                >
                  <div className="whitespace-pre-line">{m.content}</div>

                  {/* Clickable Citations */}
                  {m.citations && m.citations.length > 0 && (
                    <div className="pt-2 border-t border-paper-200/80 dark:border-paper-800/80 space-y-1">
                      <span className="text-[10px] uppercase font-sans font-bold text-paper-500 tracking-wider">
                        Document Citations:
                      </span>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {m.citations.map((c, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleCitationClick(c)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-paper-100 dark:bg-paper-800 hover:bg-accent/15 text-accent font-sans text-[11px] font-bold border border-paper-300 dark:border-paper-700 transition-colors"
                            title={`Jump to Page ${c.pageIndex + 1}`}
                          >
                            <CornerDownRight className="w-3 h-3" />
                            <span>Page {c.pageIndex + 1}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {isThinking && (
            <div className="flex gap-2.5 justify-start animate-pulse">
              <div className="w-7 h-7 rounded-full bg-accent/15 flex items-center justify-center text-accent">
                <Sparkles className="w-3.5 h-3.5 animate-spin" />
              </div>
              <div className="bg-white dark:bg-paper-950 border border-paper-200 dark:border-paper-800 rounded-2xl px-3.5 py-2 text-xs text-paper-500 font-sans flex items-center gap-1.5">
                <span>Clip is searching document…</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-3 border-t border-paper-200 dark:border-paper-800 bg-paper-100/90 dark:bg-paper-850/90 shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Search keywords or phrases in this PDF…"
              disabled={isThinking}
              className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 text-xs font-sans placeholder:text-paper-400 focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <button
              type="submit"
              disabled={!input.trim() || isThinking}
              className="min-h-[44px] min-w-[44px] px-3.5 bg-paper-900 dark:bg-paper-100 text-white dark:text-paper-900 rounded-xl font-bold flex items-center justify-center shadow-flat-sm hover:opacity-90 disabled:opacity-40 transition-all shrink-0"
              aria-label="Search document"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
          <div className="flex items-center justify-between pt-1.5 px-1 text-[10px] font-sans text-paper-400 dark:text-paper-500">
            <span>Zero server latency • 100% private</span>
            <button
              type="button"
              onClick={() => {
                setMessages([
                  {
                    id: 'reset',
                    role: 'assistant',
                    content: 'Search log cleared. Enter keywords or pick a preset above.',
                    timestamp: Date.now(),
                  },
                ]);
              }}
              className="hover:underline flex items-center gap-0.5"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
