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
      className={cn('border border-portal-line bg-white shadow-card', className)}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-portal-line px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="font-heading text-[14px] font-semibold leading-tight text-portal-ink">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-0.5 text-[10.5px] text-neutral-500">{subtitle}</p>
          ) : null}
        </div>
        {action}
      </header>
      <div className={cn('p-4 sm:p-5', bodyClassName)}>{children}</div>
    </section>
  );
}
