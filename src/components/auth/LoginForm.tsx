'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Check, Eye, EyeOff, IdCard, KeyRound } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { signIn } from '@/lib/auth/actions';
import { messages } from '@/lib/messages';
import { cn } from '@/lib/utils';
import { loginSchema, type LoginValues } from '@/lib/validation/auth';
import { Field } from './Field';
import { SubmitButton } from './SubmitButton';

const QUERY_ERRORS: Record<string, string> = {
  link: 'That sign-in link is invalid or has expired. Sign in again.',
  auth: 'Authentication failed. Sign in again.',
};

const REMEMBERED_EMAIL_KEY = 'spipms_remembered_email';

type LoginFormProps = {
  next?: string;
  errorCode?: string;
};

export function LoginForm({ next, errorCode }: LoginFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(
    errorCode ? QUERY_ERRORS[errorCode] ?? QUERY_ERRORS.auth : null,
  );
  const [showPassword, setShowPassword] = useState(false);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', rememberEmail: true, next },
  });

  const rememberEmail = watch('rememberEmail');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(REMEMBERED_EMAIL_KEY);
      if (saved) setValue('email', saved);
    } catch {
      // Storage can be unavailable in hardened browsers; ignore.
    }
  }, [setValue]);

  const onSubmit = (values: LoginValues) => {
    setServerError(null);
    startTransition(async () => {
      const result = await signIn({ ...values, next });

      if (result.error) {
        setServerError(result.error);
        toast.error(result.error, { duration: 7000 });
        return;
      }

      try {
        if (values.rememberEmail) {
          window.localStorage.setItem(REMEMBERED_EMAIL_KEY, values.email.trim());
        } else {
          window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
        }
      } catch {
        // Ignore storage failures.
      }

      if (result.name) toast.success(messages.loginSuccess(result.name));
      if (result.redirectTo) router.push(result.redirectTo);
    });
  };

  return (
    <div className="rise">
      {serverError ? (
        <div
          role="alert"
          aria-live="polite"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-danger-200 bg-danger-50 px-3.5 py-3 text-[11.5px] leading-relaxed text-danger-700"
        >
          <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          <span>{serverError}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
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

        <Field
          id="password"
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Enter your password"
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

        <div className="flex items-center justify-between gap-3 pt-1">
          <label className="flex cursor-pointer select-none items-center gap-2">
            <input type="checkbox" className="peer sr-only" {...register('rememberEmail')} />
            <span
              aria-hidden="true"
              className={cn(
                'flex h-4 w-4 items-center justify-center rounded-[5px] border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-primary-400 peer-focus-visible:ring-offset-1',
                rememberEmail
                  ? 'border-primary-600 bg-primary-600 text-white'
                  : 'border-neutral-300 bg-white',
              )}
            >
              {rememberEmail ? <Check className="h-2.5 w-2.5" strokeWidth={3.5} /> : null}
            </span>
            <span className="text-[11.5px] text-neutral-600">
              Remember official email on this device
            </span>
          </label>

          <Link
            href="/forgot-password"
            className="text-[11.5px] font-medium text-tertiary-600 hover:text-tertiary-700 hover:underline"
          >
            Forgot Password?
          </Link>
        </div>

        <div className="pt-2">
          <SubmitButton pending={pending}>Sign In</SubmitButton>
        </div>
      </form>

      <p className="mt-6 border-t border-portal-line pt-5 text-center text-[11.5px] text-neutral-500">
        New staff member?{' '}
        <Link href="/register" className="font-semibold text-primary-600 hover:underline">
          Register here
        </Link>
      </p>
      <p className="mt-2 text-center text-[10px] text-neutral-400">
        Access is issued by the Provincial Director&apos;s Office. Accounts are approved manually.
      </p>
    </div>
  );
}
