'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

type ModalProps = {
  open: boolean;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  tone?: 'primary' | 'danger';
  dismissible?: boolean;
  onClose: () => void;
};

export function Modal({
  open,
  title,
  description,
  children,
  footer,
  tone = 'primary',
  dismissible = true,
  onClose,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !dismissible) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, dismissible, onClose]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-6">
      {dismissible ? (
        <button
          type="button"
          aria-label="Close dialog"
          onClick={onClose}
          className="absolute inset-0 bg-portal-ink/55 backdrop-blur-[2px]"
        />
      ) : (
        <div className="absolute inset-0 bg-portal-ink/55 backdrop-blur-[2px]" />
      )}

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        aria-describedby={description ? 'modal-description' : undefined}
        tabIndex={-1}
        className="relative w-full max-w-[440px] overflow-hidden rounded-t-3xl border border-portal-line bg-white shadow-lift outline-none dark:bg-portal-surface sm:max-w-[500px] sm:rounded-3xl"
      >
        <header
          className={cn(
            'flex items-start gap-3 border-b px-6 py-5',
            tone === 'danger'
              ? 'border-danger-200 bg-danger-50/70 dark:border-danger-800 dark:bg-danger-950/40'
              : 'border-portal-line bg-portal-canvas/70 dark:bg-portal-input',
          )}
        >
          <div className="min-w-0">
            <h2
              id="modal-title"
              className="font-heading text-base font-bold leading-tight text-portal-ink"
            >
              {title}
            </h2>
            {description ? (
              <p id="modal-description" className="mt-1 text-xs leading-relaxed text-portal-subtext">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className={cn(
              'ml-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-portal-muted transition-colors hover:bg-white hover:text-portal-ink dark:hover:bg-portal-input',
              !dismissible && 'hidden',
            )}
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </header>

        {children ? <div className="p-6">{children}</div> : null}

        {footer ? (
          <footer className="flex flex-wrap items-center justify-end gap-2.5 border-t border-portal-line bg-portal-canvas/50 px-6 py-4 dark:bg-portal-input/40">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
