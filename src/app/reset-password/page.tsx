import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft, FlaskConical, ShieldAlert } from 'lucide-react';
import { AuthShell } from '@/components/auth/AuthShell';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';
import { isDemoMode } from '@/lib/auth/config';
import { hasAuthSession } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Reset Password',
};

export const dynamic = 'force-dynamic';

export default async function ResetPasswordPage() {
  const authenticated = await hasAuthSession();
  const demo = isDemoMode();

  return (
    <AuthShell header="Account Recovery">
      {demo ? (
        <Notice
          icon={<FlaskConical className="h-5 w-5" strokeWidth={1.75} />}
          title="Password reset unavailable in demo"
          body="This deployment is running in local demo mode with seeded accounts. Connect Supabase Auth to enable emailed reset links and password changes."
          primaryHref="/login"
          primaryLabel="Return to Sign In"
        />
      ) : authenticated ? (
        <ResetPasswordForm />
      ) : (
        <Notice
          icon={<ShieldAlert className="h-5 w-5" strokeWidth={1.75} />}
          title="Reset link invalid or expired"
          body="This password reset session is no longer active. Request a fresh link to your official @spid.gov.lk inbox."
          primaryHref="/forgot-password"
          primaryLabel="Request New Link"
        />
      )}
    </AuthShell>
  );
}

type NoticeProps = {
  icon: ReactNode;
  title: string;
  body: string;
  primaryHref: string;
  primaryLabel: string;
};

function Notice({ icon, title, body, primaryHref, primaryLabel }: NoticeProps) {
  return (
    <div className="rise">
      <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-primary-100 bg-primary-50 text-primary-600">
        {icon}
      </div>
      <h1 className="font-heading text-[26px] font-semibold leading-tight text-portal-ink">
        {title}
      </h1>
      <p className="mt-3 max-w-[430px] text-[13px] leading-relaxed text-neutral-600">{body}</p>
      <div className="mt-7 flex flex-wrap items-center gap-4">
        <Link
          href={primaryHref}
          className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 font-heading text-[12.5px] font-medium text-white shadow-glow transition-colors hover:bg-primary-700"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.9} />
          {primaryLabel}
        </Link>
        {primaryHref !== '/login' ? (
          <Link
            href="/login"
            className="text-[11.5px] font-medium text-primary-600 hover:underline"
          >
            Back to Sign In
          </Link>
        ) : null}
      </div>
    </div>
  );
}
