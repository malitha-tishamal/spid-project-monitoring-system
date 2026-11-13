import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Check, Clock3, MailCheck, ShieldCheck } from 'lucide-react';
import { AuthShell } from '@/components/auth/AuthShell';

export const metadata: Metadata = {
  title: 'Awaiting Approval',
};

type PendingPageProps = {
  searchParams: Promise<{ success?: string; reason?: string }>;
};

const STEPS = [
  {
    title: 'Request submitted',
    detail: 'Your departmental details are recorded against your official address.',
    state: 'done' as const,
  },
  {
    title: 'Provincial Director review',
    detail: 'The Director\u2019s Office verifies your district, role and departmental record.',
    state: 'current' as const,
  },
  {
    title: 'Account activation',
    detail: 'You will be notified when portal access is issued.',
    state: 'todo' as const,
  },
];

export default async function PendingApprovalPage({ searchParams }: PendingPageProps) {
  const params = await searchParams;
  const justSubmitted = params.success === 'registered';

  return (
    <AuthShell header="Account Status" subheader="Your access request is with the Provincial Director.">
      <div className="rise">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          <Clock3 className="h-5 w-5" strokeWidth={1.75} />
        </div>

        <p className="text-[9px] uppercase tracking-[0.16em] text-neutral-400">
          {justSubmitted ? 'Request received' : 'Account pending'}
        </p>
        <h1 className="mt-2 font-heading text-[26px] font-semibold leading-tight text-portal-ink">
          Awaiting Provincial Director approval
        </h1>
        <p className="mt-3 max-w-[460px] text-[13px] leading-relaxed text-neutral-600">
          Your account is awaiting Provincial Director approval. You will be
          able to sign in once the Director&apos;s Office activates your
          account. Pending accounts cannot access any dashboard.
        </p>

        <ol className="mt-7 space-y-0 overflow-hidden rounded-2xl border border-portal-line bg-white">
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className="flex gap-3 border-b border-portal-line p-3.5 last:border-b-0"
            >
              <span
                className={
                  step.state === 'done'
                    ? 'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-secondary-600 text-white'
                    : step.state === 'current'
                      ? 'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-primary-300 bg-primary-50 font-mono text-[9px] text-primary-700'
                      : 'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-portal-line bg-portal-input font-mono text-[9px] text-neutral-400'
                }
              >
                {step.state === 'done' ? (
                  <Check className="h-3 w-3" strokeWidth={3} />
                ) : (
                  index + 1
                )}
              </span>
              <div>
                <p className="text-[12px] font-medium text-portal-ink">{step.title}</p>
                <p className="mt-0.5 text-[10.5px] leading-relaxed text-neutral-500">
                  {step.detail}
                </p>
              </div>
              {step.state === 'current' ? (
                <span className="ml-auto self-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.08em] text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                  In review
                </span>
              ) : null}
            </li>
          ))}
        </ol>

        <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-portal-line bg-portal-input/70 p-3.5">
          <ShieldCheck className="mt-px h-4 w-4 shrink-0 text-primary-600" strokeWidth={1.8} />
          <p className="text-[10.5px] leading-relaxed text-neutral-600">
            Role and district are confirmed by the Provincial Director during approval. Requests
            are reviewed during departmental working hours.
          </p>
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-4">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 font-heading text-[12.5px] font-medium text-white shadow-glow transition-colors hover:bg-primary-700"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.9} />
            Return to Sign In
          </Link>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-neutral-500">
            <MailCheck className="h-3.5 w-3.5 text-neutral-400" strokeWidth={1.8} />
            Questions? Contact the ICT Unit, Galle.
          </span>
        </div>
      </div>
    </AuthShell>
  );
}
