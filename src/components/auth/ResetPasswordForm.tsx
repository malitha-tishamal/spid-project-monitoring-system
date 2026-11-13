'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Check, Circle, Eye, EyeOff, KeyRound } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { updatePassword } from '@/lib/auth/actions';
import { messages } from '@/lib/messages';
import { cn } from '@/lib/utils';
import { resetPasswordSchema, type ResetPasswordValues } from '@/lib/validation/auth';
import { Field } from './Field';
import { SubmitButton } from './SubmitButton';

const RULES = [
  { label: 'At least 10 characters', test: (value: string) => value.length >= 10 },
  { label: 'One uppercase letter', test: (value: string) => /[A-Z]/.test(value) },
  { label: 'One lowercase letter', test: (value: string) => /[a-z]/.test(value) },
  { label: 'One number', test: (value: string) => /[0-9]/.test(value) },
  { label: 'One symbol', test: (value: string) => /[^A-Za-z0-9]/.test(value) },
];

export function ResetPasswordForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirm: '' },
  });

  const password = watch('password') ?? '';

  const onSubmit = (values: ResetPasswordValues) => {
    setServerError(null);
    startTransition(async () => {
      const result = await updatePassword(values);
      if (result?.error) {
        setServerError(result.error);
        return;
      }
      toast.success(messages.resetSuccess);
      router.push(result?.redirectTo ?? '/login?success=password-updated');
    });
  };

  return (
    <div className="rise">
      <h1 className="font-heading text-[26px] font-semibold leading-tight text-portal-ink">
        Set New Password
      </h1>
      <p className="mt-2.5 max-w-[430px] text-[13px] leading-relaxed text-neutral-600">
        Choose a strong password for your official SPIPMS account. For security you
        will be signed out and asked to sign in again.
      </p>

      {serverError ? (
        <div
          role="alert"
          aria-live="polite"
          className="mt-5 flex items-start gap-2.5 border-l-2 border-danger-600 bg-danger-50 px-3 py-2.5 text-[11.5px] leading-relaxed text-danger-700"
        >
          <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          <span>{serverError}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-7 space-y-5">
        <Field
          id="password"
          label="New Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Enter a new password"
          icon={<KeyRound className="h-4 w-4" strokeWidth={1.75} />}
          error={errors.password?.message}
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="shrink-0 p-0.5 text-neutral-400 transition-colors hover:text-primary-600"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <Eye className="h-4 w-4" strokeWidth={1.75} />
              )}
            </button>
          }
          {...register('password')}
        />

        <ul className="grid gap-1.5 border border-portal-line bg-white px-3.5 py-3 sm:grid-cols-2">
          {RULES.map((rule) => {
            const passed = rule.test(password);
            return (
              <li
                key={rule.label}
                className={cn(
                  'flex items-center gap-2 font-mono text-[9.5px] tracking-[0.04em]',
                  passed ? 'text-secondary-700' : 'text-neutral-400',
                )}
              >
                {passed ? (
                  <Check className="h-3 w-3 shrink-0" strokeWidth={2.5} />
                ) : (
                  <Circle className="h-3 w-3 shrink-0" strokeWidth={2} />
                )}
                {rule.label}
              </li>
            );
          })}
        </ul>

        <Field
          id="confirm"
          label="Confirm New Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Repeat the new password"
          icon={<KeyRound className="h-4 w-4" strokeWidth={1.75} />}
          error={errors.confirm?.message}
          {...register('confirm')}
        />

        <div className="pt-2">
          <SubmitButton pending={pending}>Update Password</SubmitButton>
        </div>
      </form>

      <Link
        href="/login"
        className="mt-6 inline-block border-t border-portal-line pt-4 text-[11.5px] font-medium text-tertiary-600 hover:underline"
      >
        Back to Sign In
      </Link>
    </div>
  );
}
