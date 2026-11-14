import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type PanelProps = {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
};

export function Panel({
  title,
  subtitle,
  action,
  children,
  className,
  bodyClassName,
}: PanelProps) {
  return (
    <section
      className={cn('card-modern overflow-hidden', className)}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-portal-line px-5 py-4">
        <div>
          <h2 className="font-heading text-base font-extrabold leading-tight text-slate-950 dark:text-white">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-0.5 text-xs font-semibold text-slate-700 dark:text-slate-300">{subtitle}</p>
          ) : null}
        </div>
        {action}
      </header>
      <div className={cn('p-5', bodyClassName)}>{children}</div>
    </section>
  );
}
