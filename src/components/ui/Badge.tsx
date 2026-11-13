import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const TONES = {
  primary: 'border-primary-200 bg-primary-50 text-primary-700',
  success: 'border-secondary-200 bg-secondary-50 text-secondary-700',
  info: 'border-tertiary-200 bg-tertiary-50 text-tertiary-700',
  warning: 'border-[#fde68a] bg-[#fffbeb] text-[#b45309]',
  danger: 'border-danger-200 bg-danger-50 text-danger-700',
  neutral: 'border-neutral-200 bg-neutral-100 text-neutral-600',
} as const;

export type BadgeTone = keyof typeof TONES;

type BadgeProps = {
  tone?: BadgeTone;
  children: ReactNode;
  dot?: boolean;
  className?: string;
};

export function Badge({ tone = 'neutral', children, dot = true, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap border px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.07em]',
        TONES[tone],
        className,
      )}
    >
      {dot ? <span className="h-1 w-1 rounded-full bg-current opacity-70" /> : null}
      {children}
    </span>
  );
}
