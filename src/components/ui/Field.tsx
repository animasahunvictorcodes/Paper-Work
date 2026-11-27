import React, { useId } from 'react';

export interface FieldProps {
  label: string;
  error?: string | null;
  helperText?: string;
  required?: boolean;
  className?: string;
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => React.ReactNode;
}

export const Field: React.FC<FieldProps> = ({
  label,
  error,
  helperText,
  required = false,
  className = '',
  children,
}) => {
  const id = useId();
  const errorId = `${id}-error`;
  const helperId = `${id}-helper`;

  const describedBy = [error ? errorId : null, helperText ? helperId : null]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`flex flex-col gap-1.5 min-w-0 ${className}`}>
      <label htmlFor={id} className="text-xs font-sans font-bold text-paper-700 dark:text-paper-300">
        {label}
        {required && <span className="text-accent ml-1">*</span>}
      </label>
      {children({
        id,
        'aria-describedby': describedBy || undefined,
        'aria-invalid': Boolean(error),
      })}
      {error && (
        <span id={errorId} role="alert" className="text-[11px] font-sans text-red-600 dark:text-red-400">
          {error}
        </span>
      )}
      {!error && helperText && (
        <span id={helperId} className="text-[11px] font-sans text-paper-500">
          {helperText}
        </span>
      )}
    </div>
  );
};
