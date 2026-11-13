'use client';

import { Toaster as SonnerToaster } from 'sonner';

export function Toaster() {
  return (
    <SonnerToaster
      position="top-right"
      closeButton
      visibleToasts={4}
      duration={5000}
      toastOptions={{
        classNames: {
          toast:
            'spipms-toast !rounded-none !border !shadow-lift !font-body !text-[12px] !px-3.5 !py-3',
          success: '!border-secondary-200 !bg-secondary-50 !text-secondary-800',
          error: '!border-danger-200 !bg-danger-50 !text-danger-800',
          warning: '!border-[#fde68a] !bg-[#fffbeb] !text-[#92400e]',
          info: '!border-tertiary-200 !bg-tertiary-50 !text-tertiary-800',
          title: '!font-medium',
          description: '!text-[11px] !opacity-80',
        },
      }}
    />
  );
}
