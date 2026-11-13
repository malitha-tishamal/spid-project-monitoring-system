import { cn } from '@/lib/utils';

const TONES = {
  primary: 'bg-primary-600',
  secondary: 'bg-secondary-500',
  tertiary: 'bg-tertiary-500',
  warning: 'bg-[#d97706]',
  danger: 'bg-danger-600',
  neutral: 'bg-neutral-400',
} as const;

export type ProgressTone = keyof typeof TONES;

type ProgressBarProps = {
  value: number;
  tone?: ProgressTone;
  className?: string;
  label?: string;
};

export function ProgressBar({ value, tone = 'primary', className, label }: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, value));

  return (
    <div
      className={cn('h-1.5 w-full overflow-hidden bg-neutral-100', className)}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={cn('h-full transition-[width] duration-500', TONES[tone])}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
