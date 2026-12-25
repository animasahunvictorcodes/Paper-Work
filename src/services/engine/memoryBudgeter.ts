/**
 * Memory Budgeter for client-side PDF operations (Round 16, A3).
 * Estimates peak RAM before starting work and warns with a lighter path if over budget.
 */

import { deviceTierService } from '../deviceTier';

export type BudgetOperation =
  | 'merge'
  | 'split'
  | 'extract'
  | 'delete'
  | 'rotate'
  | 'crop'
  | 'reorder'
  | 'flatten'
  | 'repair'
  | 'compress'
  | 'convert-image'
  | 'convert-office';

const TOOL_MEMORY_FACTORS: Record<BudgetOperation, number> = {
  merge: 2.8,
  split: 2.4,
  extract: 2.2,
  delete: 2.2,
  rotate: 2.0,
  crop: 2.0,
  reorder: 2.0,
  flatten: 3.5,
  repair: 3.0,
  compress: 3.8,
  'convert-image': 4.0,
  'convert-office': 3.2,
};

export interface MemoryBudgetEstimate {
  allowed: boolean;
  level: 'ok' | 'warn' | 'block';
  estimatedMb: number;
  limitMb: number;
  warning?: string;
  suggestedLighterPath?: string;
}

export function getDeviceMemoryBudgetMb(): number {
  const profile = deviceTierService.getProfile();
  if (profile.isLiteMode || profile.detectedTier === 'low') return 256;
  if (profile.detectedTier === 'high') return 1024;
  return 512;
}

export function estimateOperationMemory(
  operation: BudgetOperation,
  inputBytes: number
): MemoryBudgetEstimate {
  const factor = TOOL_MEMORY_FACTORS[operation] ?? 2.5;
  const estimatedMb = Math.max(1, Math.round((inputBytes * factor) / (1024 * 1024) * 10) / 10);
  const limitMb = getDeviceMemoryBudgetMb();

  if (estimatedMb > limitMb) {
    return {
      allowed: false,
      level: 'block',
      estimatedMb,
      limitMb,
      warning: `Estimated peak memory (~${estimatedMb} MB) exceeds this device's safe budget (${limitMb} MB).`,
      suggestedLighterPath: 'Process fewer files at once or split large PDFs into smaller parts first.',
    };
  }

  if (estimatedMb > limitMb * 0.7) {
    return {
      allowed: true,
      level: 'warn',
      estimatedMb,
      limitMb,
      warning: `Large job (~${estimatedMb} MB estimated RAM). Closing other tabs may help keep it fast.`,
      suggestedLighterPath: 'You can proceed, or switch to Lite Mode for lower memory usage.',
    };
  }

  return {
    allowed: true,
    level: 'ok',
    estimatedMb,
    limitMb,
  };
}
