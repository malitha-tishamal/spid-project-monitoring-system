import { LockKeyhole, ShieldCheck } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

type AuthShellProps = {
  header: string;
  subheader?: string;
  children: ReactNode;
};

export function AuthShell({ header, subheader, children }: AuthShellProps) {
  return (
    <div className="auth-gradient flex min-h-screen flex-col px-4 pb-24 pt-9 sm:px-6 sm:pb-24 sm:pt-12">
      <div className="mx-auto flex w-full max-w-[600px] flex-1 flex-col items-center">
        <Link
          href="/login"
          aria-label="SPID Progress Management System"
          className="rounded-2xl focus-visible:outline-offset-4"
        >
          <span className="flex h-[74px] w-[74px] items-center justify-center rounded-2xl border border-white/80 bg-white shadow-card dark:border-portal-line">
            <Image
              src="/spid-logo.png"
              alt="Southern Provincial Irrigation Department emblem"
              width={56}
              height={56}
              priority
              className="h-14 w-14 object-contain"
            />
          </span>
        </Link>

        <p className="mt-5 text-center font-mono text-[9px] uppercase tracking-[0.22em] text-primary-700 dark:text-primary-400">
          Southern Provincial Irrigation Department
        </p>
        <h1 className="mt-2 text-center font-heading text-[26px] font-semibold leading-tight tracking-[-0.02em] text-portal-ink sm:text-[32px]">
          SPID Progress Management System
        </h1>
        <p className="mt-1.5 text-center text-[11.5px] text-neutral-500">
          Project Monitoring &amp; Digital Asset Management
        </p>

        <main className="mt-7 w-full rise rounded-3xl border border-white/80 bg-white p-6 shadow-lift dark:border-portal-line sm:p-9">
          <header className="flex items-start gap-3.5 pb-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-100 dark:text-primary-400">
              <LockKeyhole className="h-5 w-5" strokeWidth={1.9} />
            </span>
            <div className="min-w-0 pt-0.5">
              <h2 className="font-heading text-[21px] font-semibold leading-tight text-portal-ink">
                {header}
              </h2>
              {subheader ? (
                <p className="mt-1 text-[11.5px] leading-relaxed text-neutral-500">{subheader}</p>
              ) : null}
            </div>
          </header>

          <div className="border-t border-portal-line pt-6">{children}</div>
        </main>

        <footer className="mt-7 flex flex-col items-center gap-2 text-center">
          <p className="text-[10.5px] text-neutral-500">
            © 2026 Southern Provincial Irrigation Department. All rights reserved.
          </p>
          <p className="inline-flex items-center gap-1.5 rounded-full border border-portal-line bg-white/70 px-3 py-1.5 text-[9.5px] text-neutral-500 dark:bg-white/5">
            <ShieldCheck className="h-3.5 w-3.5 text-secondary-600" strokeWidth={1.9} />
            Official Government Portal · Secure Official Project Registry
          </p>
        </footer>
      </div>
    </div>
  );
}
