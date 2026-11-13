import { ArrowRight, Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';

type SubmitButtonProps = {
  pending: boolean;
  children: ReactNode;
};

export function SubmitButton({ pending, children }: SubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary-600 font-heading text-[13.5px] font-medium tracking-[0.01em] text-white shadow-glow transition-all hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-70"
    >
      {pending ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-label="Working" />
      ) : (
        <>
          {children}
          <ArrowRight
            className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
            strokeWidth={1.9}
          />
        </>
      )}
    </button>
  );
}
