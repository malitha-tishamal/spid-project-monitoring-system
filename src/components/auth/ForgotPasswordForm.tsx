'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowLeft, IdCard, MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { requestPasswordReset } from '@/lib/auth/actions';
import {
  forgotPasswordSchema,
  type ForgotPasswordValues,
} from '@/lib/validation/auth';
import { Field } from './Field';
import { SubmitButton } from './SubmitButton';

export function ForgotPasswordForm() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = (values: ForgotPasswordValues) => {
    setServerError(null);
    startTransition(async () => {
      const result = await requestPasswordReset(values);
      if (result?.error) {
        setServerError(result.error);
        return;
      }
      setSent(true);
    });
  };

  if (sent) {
    return (
      <div className="rise">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-secondary-200 bg-secondary-50 text-secondary-600">
          <MailCheck className="h-5 w-5" strokeWidth={1.75} />
        </div>
        <h1 className="font-heading text-[26px] font-semibold leading-tight text-portal-ink">
          Reset link dispatched
        </h1>
        <p className="mt-3 max-w-[420px] text-[13px] leading-relaxed text-neutral-600">
          If{' '}
          <span className="font-mono text-[11.5px] text-portal-ink">
            {getValues('email')}
          </span>{' '}
          is registered in the departmental directory, a secure reset link will
          arrive shortly. The link expires after 30 minutes.
        </p>
        <div className="mt-6 rounded-xl border border-portal-line bg-portal-input px-4 py-3 text-[11.5px] leading-relaxed text-neutral-500">
          No email after 10 minutes? Contact the ICT Unit, Southern Provincial
          Irrigation Department.
        </div>
        <div className="mt-7 flex flex-wrap items-center gap-4">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 font-heading text-[12.5px] font-medium text-white shadow-glow transition-colors hover:bg-primary-700"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.9} />
            Return to Sign In
          </Link>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="text-[11.5px] font-medium text-primary-600 hover:underline"
          >
            Use a different email
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rise">
      <h1 className="font-heading text-[26px] font-semibold leading-tight text-portal-ink">
        Reset Portal Access
      </h1>
      <p className="mt-2.5 max-w-[430px] text-[13px] leading-relaxed text-neutral-600">
        Enter your official email address. A secure password reset link will be
        sent to your departmental inbox.
      </p>

      {serverError ? (
        <div
          role="alert"
          aria-live="polite"
          className="mt-5 flex items-start gap-2.5 rounded-xl bg-danger-50 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-danger-700"
        >
          <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          <span>{serverError}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-7 space-y-5">
        <Field
          id="email"
          label="Official Email"
          type="email"
          inputMode="email"
          autoComplete="username"
          spellCheck={false}
          placeholder="name@example.com"
          icon={<IdCard className="h-4 w-4" strokeWidth={1.75} />}
          error={errors.email?.message}
          {...register('email')}
        />
        <div className="pt-2">
          <SubmitButton pending={pending}>Send Reset Link</SubmitButton>
        </div>
      </form>

      <Link
        href="/login"
        className="mt-6 inline-flex items-center gap-1.5 border-t border-portal-line pt-4 text-[11.5px] font-medium text-primary-600 hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} />
        Back to Sign In
      </Link>
    </div>
  );
}
