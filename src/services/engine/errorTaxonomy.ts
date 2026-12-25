/**
 * Error Taxonomy for local PDF operations (Round 16, A8).
 * Every error provides a clear category, what happened, why, and what to do next.
 */

export type ErrorCategory = 'user_input' | 'file_problem' | 'device_limit' | 'app_bug';

export interface PdfOperationErrorDetails {
  category: ErrorCategory;
  code: string;
  whatHappened: string;
  why: string;
  whatToDo: string;
  recoveryLabel?: string;
}

export class PdfOperationError extends Error {
  public readonly category: ErrorCategory;
  public readonly code: string;
  public readonly whatHappened: string;
  public readonly why: string;
  public readonly whatToDo: string;
  public readonly recoveryLabel?: string;

  constructor(details: PdfOperationErrorDetails) {
    super(details.whatHappened);
    this.name = 'PdfOperationError';
    this.category = details.category;
    this.code = details.code;
    this.whatHappened = details.whatHappened;
    this.why = details.why;
    this.whatToDo = details.whatToDo;
    this.recoveryLabel = details.recoveryLabel;
  }
}

export function classifyPdfError(err: unknown): PdfOperationError {
  if (err instanceof PdfOperationError) return err;

  const rawMsg = err instanceof Error ? err.message : String(err);
  const lower = rawMsg.toLowerCase();

  if (lower.includes('cancel')) {
    return new PdfOperationError({
      category: 'user_input',
      code: 'CANCELLED',
      whatHappened: 'Operation cancelled.',
      why: 'You stopped the task before it finished.',
      whatToDo: 'Adjust your options or click Process to run it again.',
      recoveryLabel: 'Try again',
    });
  }

  if (lower.includes('password') || lower.includes('encrypted')) {
    return new PdfOperationError({
      category: 'file_problem',
      code: 'ENCRYPTED_FILE',
      whatHappened: 'This PDF is password-protected.',
      why: 'Encrypted files cannot be merged or modified until unlocked with the open password.',
      whatToDo: 'Use Unlock PDF first with a password you own or are authorized to use.',
      recoveryLabel: 'Unlock PDF',
    });
  }

  if (
    lower.includes('memory') ||
    lower.includes('allocation') ||
    lower.includes('out of memory')
  ) {
    return new PdfOperationError({
      category: 'device_limit',
      code: 'MEMORY_LIMIT',
      whatHappened: 'Your device ran low on memory for this operation.',
      why: 'Processing large documents entirely on-device holds pages in browser RAM.',
      whatToDo: 'Try fewer files at once, split the PDF into smaller parts, or switch to Lite Mode.',
      recoveryLabel: 'Retry lighter',
    });
  }

  if (
    lower.includes('header') ||
    lower.includes('xref') ||
    lower.includes('failed to parse') ||
    lower.includes('corrupt') ||
    lower.includes('no pdf') ||
    lower.includes('truncated')
  ) {
    return new PdfOperationError({
      category: 'file_problem',
      code: 'CORRUPT_PDF',
      whatHappened: 'Could not read this PDF file.',
      why: 'The file appears damaged, truncated, or is not a valid PDF document.',
      whatToDo: 'Try another copy of the file, or open Repair PDF to attempt recovery.',
      recoveryLabel: 'Try Repair',
    });
  }

  return new PdfOperationError({
    category: 'app_bug',
    code: 'UNEXPECTED',
    whatHappened: 'Something went wrong while processing your file.',
    why: rawMsg || 'An unexpected error occurred in the local PDF engine.',
    whatToDo: 'Your original file was not modified. Try again or open the file in the full editor.',
    recoveryLabel: 'Try again',
  });
}
