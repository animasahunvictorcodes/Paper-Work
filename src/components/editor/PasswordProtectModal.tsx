import React, { useState } from 'react';
import { Sheet, Dialog, Stack, Row, Banner, Chip } from '../ui';
import {
  passwordProtectService,
  PasswordProtectOptions,
  DocumentPermissions,
} from '../../services/passwordProtectService';
import { Lock, Shield, Eye, EyeOff } from 'lucide-react';

interface PasswordProtectModalProps {
  isOpen: boolean;
  onClose: () => void;
  isMobile: boolean;
  activePdfBytes: Uint8Array | null;
  activeFileName?: string;
  onApplyProtection: (encryptedBytes: Uint8Array, message: string) => void;
  onNotify?: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

export const PasswordProtectModal: React.FC<PasswordProtectModalProps> = ({
  isOpen,
  onClose,
  isMobile,
  activePdfBytes,
  activeFileName = 'Document.pdf',
  onApplyProtection,
  onNotify,
}) => {
  const [userPassword, setUserPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [enablePermissions, setEnablePermissions] = useState(false);
  const [ownerPassword, setOwnerPassword] = useState('');

  const [permissions, setPermissions] = useState<DocumentPermissions>({
    allowPrinting: 'high',
    allowCopying: false,
    allowModifying: false,
    allowAnnotating: true,
    allowAccessibility: true,
  });

  const [isEncrypting, setIsEncrypting] = useState(false);

  const strength = passwordProtectService.evaluatePasswordStrength(userPassword);
  const passwordsMatch = userPassword === confirmPassword;
  const canSubmit = userPassword.length >= 4 && passwordsMatch;

  const handleApply = async () => {
    if (!activePdfBytes) return;
    if (!canSubmit) {
      if (!passwordsMatch) onNotify?.('Passwords do not match', 'warning');
      else onNotify?.('Password must be at least 4 characters long', 'warning');
      return;
    }

    setIsEncrypting(true);
    try {
      const options: PasswordProtectOptions = {
        userPassword,
        ownerPassword: enablePermissions && ownerPassword ? ownerPassword : userPassword,
        permissions,
      };

      const encryptedBytes = await passwordProtectService.encryptPdf(activePdfBytes, options);

      // Trigger direct download of encrypted file
      const blob = new Blob([new Uint8Array(encryptedBytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const baseName = activeFileName.replace(/\.pdf$/i, '');
      a.download = `${baseName}-protected.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      onApplyProtection(
        encryptedBytes,
        `Document encrypted with password. Saved as ${baseName}-protected.pdf`
      );
      onNotify?.('Document password protection applied successfully', 'success');
      onClose();
    } catch (err: any) {
      onNotify?.(`Encryption failed: ${err.message || 'Unknown error'}`, 'error');
    } finally {
      setIsEncrypting(false);
    }
  };

  const strengthColor =
    strength.score >= 3
      ? 'bg-emerald-500'
      : strength.score === 2
      ? 'bg-amber-500'
      : 'bg-rose-500';

  const content = (
    <Stack gap="4" className="p-4 overflow-y-auto max-h-[82dvh] text-paper-800 dark:text-paper-100">
      <Banner variant="info">
        <Row gap="2" align="center">
          <Lock className="w-4 h-4 text-emerald-600" />
          <span className="text-xs font-semibold">Standard PDF Encryption</span>
        </Row>
        <p className="text-xs text-paper-600 dark:text-paper-300 mt-0.5">
          Encrypted documents will prompt for this password when opened in Adobe Acrobat Reader, Apple Preview, Google Chrome, and mobile PDF readers.
        </p>
      </Banner>

      {/* Password Inputs */}
      <Stack gap="3">
        <div>
          <label className="text-xs font-semibold text-paper-600 dark:text-paper-300 block mb-1">
            Document Open Password
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={userPassword}
              onChange={(e) => setUserPassword(e.target.value)}
              className="w-full text-xs px-3 py-2 pr-10 rounded-lg border border-paper-300 dark:border-paper-600 bg-white dark:bg-paper-900"
              placeholder="Enter strong password..."
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-2.5 top-1/2 -tranpaper-y-1/2 text-paper-400 hover:text-paper-600 dark:hover:text-paper-200"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Strength Meter */}
        {userPassword && (
          <div className="space-y-1">
            <Row justify="between" align="center" className="text-[11px]">
              <span className="text-paper-500">Strength: <strong>{strength.label}</strong></span>
              <span className="text-paper-400">{strength.feedback}</span>
            </Row>
            <div className="w-full h-1.5 bg-paper-200 dark:bg-paper-700 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${strengthColor}`}
                style={{ width: `${Math.min(100, (strength.score + 1) * 20)}%` }}
              />
            </div>
          </div>
        )}

        <div>
          <label className="text-xs font-semibold text-paper-600 dark:text-paper-300 block mb-1">
            Confirm Password
          </label>
          <input
            type={showPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={`w-full text-xs px-3 py-2 rounded-lg border bg-white dark:bg-paper-900 ${
              confirmPassword && !passwordsMatch
                ? 'border-rose-500 focus:ring-rose-500'
                : 'border-paper-300 dark:border-paper-600'
            }`}
            placeholder="Re-enter password to verify..."
          />
          {confirmPassword && !passwordsMatch && (
            <span className="text-[11px] text-rose-500 mt-0.5 block font-medium">
              Passwords do not match.
            </span>
          )}
        </div>
      </Stack>

      {/* Permissions Accordion */}
      <div className="border border-paper-200 dark:border-paper-800 rounded-xl p-3 bg-paper-50 dark:bg-paper-900/60">
        <label className="flex items-center justify-between cursor-pointer select-none">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-600" />
            <span className="text-xs font-bold">Restrict Editing & Copying Permissions</span>
          </div>
          <input
            type="checkbox"
            checked={enablePermissions}
            onChange={(e) => setEnablePermissions(e.target.checked)}
            className="rounded accent-red-600"
          />
        </label>

        {enablePermissions && (
          <Stack gap="3" className="mt-3 pt-3 border-t border-paper-200 dark:border-paper-800">
            <div>
              <label className="text-[11px] font-semibold text-paper-600 dark:text-paper-300 block mb-1">
                Owner/Permissions Password (Optional separate password)
              </label>
              <input
                type="password"
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                placeholder="Leave blank to use document open password"
                className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-paper-300 dark:border-paper-600 bg-white dark:bg-paper-900"
              />
            </div>

            <div className="space-y-2 pt-1 text-xs">
              <label className="flex items-center justify-between">
                <span>Allow High-Resolution Printing</span>
                <input
                  type="checkbox"
                  checked={permissions.allowPrinting === 'high'}
                  onChange={(e) =>
                    setPermissions({
                      ...permissions,
                      allowPrinting: e.target.checked ? 'high' : 'none',
                    })
                  }
                  className="rounded accent-red-600"
                />
              </label>

              <label className="flex items-center justify-between">
                <span>Allow Copying Text & Graphics</span>
                <input
                  type="checkbox"
                  checked={permissions.allowCopying}
                  onChange={(e) =>
                    setPermissions({ ...permissions, allowCopying: e.target.checked })
                  }
                  className="rounded accent-red-600"
                />
              </label>

              <label className="flex items-center justify-between">
                <span>Allow Annotations & Form Filling</span>
                <input
                  type="checkbox"
                  checked={permissions.allowAnnotating}
                  onChange={(e) =>
                    setPermissions({ ...permissions, allowAnnotating: e.target.checked })
                  }
                  className="rounded accent-red-600"
                />
              </label>

              <label className="flex items-center justify-between">
                <span>Allow Screen Readers (Accessibility)</span>
                <input
                  type="checkbox"
                  checked={permissions.allowAccessibility}
                  onChange={(e) =>
                    setPermissions({ ...permissions, allowAccessibility: e.target.checked })
                  }
                  className="rounded accent-red-600"
                />
              </label>
            </div>
          </Stack>
        )}
      </div>

      {/* Honest Warning Callout */}
      <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl text-xs text-amber-900 dark:text-amber-200">
        <p className="font-semibold mb-0.5">Notice on Lost Passwords</p>
        <p className="opacity-90 leading-relaxed">
          Because encryption runs 100% locally on your device without server keys, there is no master backdoor. If you lose or forget this password, the file cannot be recovered.
        </p>
      </div>

      {/* Action Footer */}
      <Row justify="between" align="center" className="pt-2 border-t border-paper-200 dark:border-paper-800">
        <button
          type="button"
          className="px-4 py-2 rounded-xl border border-paper-300 dark:border-paper-600 font-semibold text-xs hover:bg-paper-100 dark:hover:bg-paper-800 min-h-[44px]"
          onClick={onClose}
        >
          <span>Cancel</span>
        </button>

        <button
          type="button"
          className="px-4 py-2 rounded-xl bg-red-600 text-white font-semibold text-xs hover:bg-red-700 flex items-center gap-2 shadow-sm min-h-[44px] disabled:opacity-50"
          onClick={handleApply}
          disabled={!canSubmit || isEncrypting}
        >
          <Lock className="w-4 h-4" />
          <span>{isEncrypting ? 'Encrypting...' : 'Protect Document'}</span>
        </button>
      </Row>
    </Stack>
  );

  if (isMobile) {
    return (
      <Sheet isOpen={isOpen} onClose={onClose} title="Password Protect">
        {content}
      </Sheet>
    );
  }

  return (
    <Dialog isOpen={isOpen} onClose={onClose} title="Password Protect & Permissions" maxWidth="max-w-xl">
      {content}
    </Dialog>
  );
};
