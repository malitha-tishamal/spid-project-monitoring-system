import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const ACCENTS = {
  primary: { border: 'border-t-primary-600', tile: 'bg-primary-50 text-primary-600' },
  secondary: { border: 'border-t-secondary-500', tile: 'bg-secondary-50 text-secondary-600' },
  tertiary: { border: 'border-t-tertiary-500', tile: 'bg-tertiary-50 text-tertiary-600' },
  neutral: { border: 'border-t-neutral-400', tile: 'bg-neutral-100 text-neutral-600' },
  danger: { border: 'border-t-danger-600', tile: 'bg-danger-50 text-danger-600' },
} as const;

export type StatAccent = keyof typeof ACCENTS;

type StatCardProps = {
  label: string;
  value: string;
  unit?: string;
  detail: string;
  delta?: string;
  deltaTone?: 'up' | 'down' | 'flat';
  icon: ReactNode;
  accent?: StatAccent;
};

export function StatCard({
  label,
  value,
  unit,
  detail,
  delta,
  deltaTone = 'up',
  icon,
  accent = 'primary',
}: StatCardProps) {
  const tone = ACCENTS[accent];

  return (
    <article
      className={cn(
        'relative border border-t-2 border-portal-line bg-white p-4 shadow-card',
        tone.border,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="label-mono text-[9px] text-neutral-500">{label}</p>
        <span
          className={cn(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-sm',
            tone.tile,
          )}
        >
          {icon}
        </span>
      </div>

      <p className="mt-3 font-heading text-[26px] font-semibold leading-none tracking-[-0.01em] text-portal-ink sm:text-[28px]">
        {value}
        {unit ? (
          <span className="ml-1.5 text-[11px] font-medium tracking-normal text-neutral-400">
            {unit}
          </span>
        ) : null}
      </p>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-portal-line pt-2.5">
        <span className="truncate text-[10px] text-neutral-500">{detail}</span>
        {delta ? (
          <span
            className={cn(
              'shrink-0 font-mono text-[8.5px] font-medium uppercase tracking-[0.05em]',
              deltaTone === 'down'
                ? 'text-danger-600'
                : deltaTone === 'flat'
                  ? 'text-neutral-500'
                  : 'text-secondary-700',
            )}
          >
            {delta}
          </span>
        ) : null}
      </div>
    </article>
  );
}
