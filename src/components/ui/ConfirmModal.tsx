'use client';

import type { ReactNode } from 'react';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/lib/utils';

type ConfirmModalProps = {
  open: boolean;
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'primary' | 'danger';
  loading?: boolean;
  /** When false, Esc/backdrop cannot dismiss (e.g. while a request runs). */
  dismissible?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary',
  loading = false,
  dismissible = true,
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  return (
    <Modal
      open={open}
      title={title}
      tone={variant === 'danger' ? 'danger' : 'primary'}
      dismissible={dismissible && !loading}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="h-9 rounded-xl border border-portal-line bg-white px-4 text-[11.5px] font-semibold text-neutral-600 transition-colors hover:bg-portal-input disabled:opacity-50 dark:bg-portal-surface"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-[11.5px] font-semibold text-white transition-colors disabled:cursor-wait disabled:opacity-60',
              variant === 'danger'
                ? 'bg-danger-600 hover:bg-danger-700'
                : 'bg-primary-600 hover:bg-primary-700',
            )}
          >
            {loading ? (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            ) : null}
            {confirmLabel}
          </button>
        </>
      }
    >
      {typeof message === 'string' ? (
        <p className="text-[12px] leading-relaxed text-neutral-600 dark:text-neutral-300">
          {message}
        </p>
      ) : (
        message
      )}
    </Modal>
  );
}
