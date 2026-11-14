import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const ACCENTS = {
  primary: { tile: 'bg-primary-50 text-primary-600 dark:bg-primary-950/50 dark:text-primary-300' },
  secondary: { tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300' },
  tertiary: { tile: 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-300' },
  neutral: { tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  danger: { tile: 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300' },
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
  const tone = ACCENTS[accent] ?? ACCENTS.primary;

  return (
    <article className="card-modern flex items-center gap-4 p-4 sm:p-5 hover:shadow-lift transition-all">
      <div
        className={cn(
          'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm',
          tone.tile,
        )}
      >
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
          {label}
        </p>

        <div className="mt-1 flex items-baseline gap-2">
          <p className="font-heading text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-[26px]">
            {value}
            {unit ? (
              <span className="ml-1 text-xs font-bold text-slate-600 dark:text-slate-400">
                {unit}
              </span>
            ) : null}
          </p>

          {delta ? (
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 text-[10px] font-extrabold',
                deltaTone === 'down'
                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                  : deltaTone === 'flat'
                    ? 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200',
              )}
            >
              {delta}
            </span>
          ) : null}
        </div>

        <p className="mt-1 truncate text-xs font-semibold text-slate-700 dark:text-slate-300">
          {detail}
        </p>
      </div>
    </article>
  );
}
