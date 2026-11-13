import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  icon: ReactNode;
  error?: string;
  hint?: string;
  trailing?: ReactNode;
};

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, icon, error, hint, trailing, className, id, ...props },
  ref,
) {
  return (
    <div>
      <label htmlFor={id} className="field-label mb-1.5 block">
        {label}
        {props.required ? <span className="ml-0.5 text-danger-500">*</span> : null}
      </label>
      <div
        className={cn(
          'flex h-12 items-center gap-2.5 rounded-xl border px-3.5 transition-all',
          error
            ? 'border-danger-300 bg-danger-50 dark:bg-danger-50'
            : 'border-portal-line bg-portal-input focus-within:border-primary-400 focus-within:bg-white focus-within:shadow-inputFocus dark:focus-within:bg-portal-surface',
        )}
      >
        <span className={cn('shrink-0', error ? 'text-danger-500' : 'text-neutral-400')}>
          {icon}
        </span>
        <input
          ref={ref}
          id={id}
          className={cn(
            'h-full w-full bg-transparent text-[13.5px] text-portal-ink outline-none placeholder:text-neutral-400 focus:outline-none focus-visible:outline-none disabled:text-neutral-500',
            className,
          )}
          {...props}
        />
        {trailing}
      </div>
      {error ? (
        <p className="mt-1.5 text-[10.5px] leading-relaxed text-danger-600" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-[10px] leading-relaxed text-neutral-400">{hint}</p>
      ) : null}
    </div>
  );
});
