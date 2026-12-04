import React, { useState } from 'react';
import { useEditorStore } from '../../store/editorStore';
import { copy } from '../../copy';
import { Lock, AlertCircle, Key } from 'lucide-react';

interface UnlockModalProps {
  onUnlock: (password: string) => void;
}

export const UnlockModal: React.FC<UnlockModalProps> = ({ onUnlock }) => {
  const { passwordRequired, passwordError, setPasswordRequired } = useEditorStore();
  const [password, setPassword] = useState('');

  if (!passwordRequired) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password) {
      onUnlock(password);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Password Protected PDF"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setPasswordRequired(false);
      }}
      className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50"
    >
      <div className="bg-paper-50 dark:bg-paper-900 border-2 border-paper-900 dark:border-paper-700 rounded-lg p-6 max-w-sm w-full shadow-flat space-y-4">
        <div className="flex items-center gap-2.5 font-bold text-paper-900 dark:text-paper-100">
          <div className="w-8 h-8 rounded bg-accent-light dark:bg-accent/20 flex items-center justify-center text-accent">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-black">Password Protected PDF</h3>
            <p className="text-xs text-paper-500 font-normal">Decrypted locally in your browser</p>
          </div>
        </div>

        <p className="text-xs text-paper-700 dark:text-paper-300">
          {copy.unlock.prompt}
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <input
              type="password"
              placeholder={copy.unlock.placeholder}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              className="w-full px-3 py-2 text-sm rounded border border-paper-300 dark:border-paper-700 bg-white dark:bg-paper-950 text-paper-900 dark:text-paper-100 font-sans"
            />
          </div>

          {passwordError && (
            <div className="flex items-start gap-1.5 text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 p-2 rounded border border-red-200 dark:border-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{passwordError}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPasswordRequired(false)}
              className="min-h-[44px] px-3 py-2 text-xs font-sans text-paper-600 hover:text-paper-900 dark:text-paper-400 dark:hover:text-paper-100 rounded focus-visible:ring-2 focus-visible:ring-accent"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 bg-accent hover:bg-accent-hover text-white text-xs font-bold rounded shadow-flat-sm flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Key className="w-3.5 h-3.5" />
              <span>{copy.unlock.button}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
