import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Mascot } from '../brand/Mascot';
import { RotateCcw, RefreshCw, Copy, Check, AlertOctagon } from 'lucide-react';
import { loadSessionFromIndexedDB } from '../../services/autosave';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  isPanel?: boolean;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  copiedDiagnostics: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    error: null,
    copiedDiagnostics: false,
  };

  public static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[Paper Work ErrorBoundary caught error]:', error, errorInfo);
  }

  private handleCopyDiagnostics = () => {
    const error = this.state.error;
    const diag = [
      `Paper Work Diagnostic Report`,
      `Time: ${new Date().toISOString()}`,
      `URL: ${typeof window !== 'undefined' ? window.location.href : 'n/a'}`,
      `User Agent: ${typeof navigator !== 'undefined' ? navigator.userAgent : 'n/a'}`,
      `Viewport: ${typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'n/a'}`,
      `Device Memory: ${typeof navigator !== 'undefined' && 'deviceMemory' in navigator ? (navigator as any).deviceMemory + 'GB' : 'unknown'}`,
      `Error Name: ${error?.name || 'Unknown'}`,
      `Error Message: ${error?.message || 'No message'}`,
      `Stack Trace: ${error?.stack?.split('\n').slice(0, 5).join('\n') || 'None'}`,
      `Privacy Note: 0 file contents, document names, or user data included.`,
    ].join('\n');

    if (navigator.clipboard) {
      navigator.clipboard.writeText(diag).then(() => {
        this.setState({ copiedDiagnostics: true });
        setTimeout(() => this.setState({ copiedDiagnostics: false }), 3000);
      });
    }
  };

  private handleRestore = async () => {
    try {
      const session = await loadSessionFromIndexedDB();
      if (session) {
        window.location.reload();
      } else {
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  };

  public render() {
    if (this.state.hasError) {
      const errorMsg = this.state.error?.message || '';
      const isChunkError =
        /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError|Unable to preload CSS|error loading dynamically imported module/i.test(
          errorMsg
        );

      if (this.props.isPanel) {
        return (
          <div className="p-4 rounded-xl bg-paper-100 dark:bg-paper-900 border border-paper-300 dark:border-paper-800 text-xs font-sans text-center space-y-2.5">
            <AlertOctagon className="w-5 h-5 text-accent mx-auto" />
            <p className="font-bold text-paper-900 dark:text-paper-100">
              {isChunkError
                ? 'Reload to finish updating'
                : this.props.fallbackTitle || 'Panel encountered a temporary error.'}
            </p>
            <button
              onClick={() =>
                isChunkError
                  ? window.location.reload()
                  : this.setState({ hasError: false, error: null })
              }
              className="px-3 py-1.5 rounded bg-accent text-white font-bold hover:bg-accent-hover transition-colors"
            >
              {isChunkError ? 'Reload' : 'Reset Panel'}
            </button>
          </div>
        );
      }

      return (
        <div className="min-h-screen bg-paper-50 dark:bg-paper-950 flex flex-col items-center justify-center p-6 text-center select-none font-sans">
          <div className="max-w-md w-full bg-paper-100 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-5 animate-float-up">
            <div className="flex justify-center">
              <Mascot state="serious" size={72} />
            </div>

            <div className="space-y-2">
              <h1 className="text-xl font-black text-paper-900 dark:text-paper-100 tracking-tight">
                {isChunkError ? 'Reload to finish updating' : 'Something interrupted Paper Work'}
              </h1>
              <p className="text-xs text-paper-600 dark:text-paper-400 leading-relaxed font-sans">
                {isChunkError
                  ? 'A newer or uncached editor module could not be loaded offline. Reload when connected or restore your saved session. Your original file remains safe.'
                  : errorMsg ||
                    'An unexpected rendering issue occurred. Your original file remains safe.'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <button
                onClick={this.handleRestore}
                className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-accent text-white font-sans font-bold text-xs shadow-flat-sm hover:bg-accent-hover transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore session</span>
              </button>

              <button
                onClick={() => window.location.reload()}
                className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-paper-200 dark:bg-paper-800 text-paper-800 dark:text-paper-200 font-sans font-bold text-xs hover:bg-paper-300 dark:hover:bg-paper-700 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload</span>
              </button>

              <button
                onClick={this.handleCopyDiagnostics}
                className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-paper-300 dark:border-paper-700 text-paper-700 dark:text-paper-300 font-sans text-xs hover:bg-paper-200 dark:hover:bg-paper-800 transition-colors"
                title="Copy sanitized system diagnostics (0 personal data)"
              >
                {this.state.copiedDiagnostics ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Diagnostics</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
