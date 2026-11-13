'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronDown,
  Crown,
  Eye,
  EyeOff,
  HardHat,
  IdCard,
  KeyRound,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { registerAccount } from '@/lib/auth/actions';
import { ROLE_DESCRIPTION, ROLE_LABEL, type Role } from '@/lib/auth/roles';
import { messages } from '@/lib/messages';
import { DISTRICTS } from '@/lib/org';
import { cn } from '@/lib/utils';
import { registerSchema, type RegisterValues } from '@/lib/validation/auth';

const PASSWORD_RULES = [
  { label: '10+ characters', test: (value: string) => value.length >= 10 },
  { label: 'Uppercase letter', test: (value: string) => /[A-Z]/.test(value) },
  { label: 'Lowercase letter', test: (value: string) => /[a-z]/.test(value) },
  { label: 'Number', test: (value: string) => /[0-9]/.test(value) },
  { label: 'Symbol', test: (value: string) => /[^A-Za-z0-9]/.test(value) },
];

const ROLE_ICON = {
  provincial_director: Crown,
  admin: ShieldCheck,
  technical_officer: HardHat,
} as const;

const inputClass = (invalid: boolean) =>
  cn(
    'h-12 w-full rounded-xl border bg-portal-input pl-10 pr-3.5 text-[13.5px] text-portal-ink outline-none transition-all placeholder:text-neutral-400 focus:bg-white dark:focus:bg-portal-surface',
    invalid
      ? 'border-danger-300 focus:border-danger-500'
      : 'border-portal-line focus:border-primary-400 focus:shadow-inputFocus',
  );

function RoleChoice({
  role,
  checked,
  onSelect,
}: {
  role: Role;
  checked: boolean;
  onSelect: () => void;
}) {
  const Icon = ROLE_ICON[role];
  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-3 transition-all',
        checked
          ? 'border-primary-500 bg-primary-600 text-white shadow-glow'
          : 'border-portal-line bg-portal-input text-neutral-600 hover:border-primary-300',
      )}
    >
      <input
        type="radio"
        name="role"
        value={role}
        checked={checked}
        onChange={onSelect}
        className="sr-only"
      />
      <Icon
        className={cn('mt-0.5 h-4 w-4 shrink-0', checked ? 'text-white' : 'text-primary-600')}
        strokeWidth={1.9}
      />
      <span className="min-w-0">
        <span className={cn('block text-[12px] font-semibold', checked ? 'text-white' : 'text-portal-ink')}>
          {ROLE_LABEL[role]}
        </span>
        <span
          className={cn(
            'mt-0.5 block text-[9.5px] leading-snug',
            checked ? 'text-white/75' : 'text-neutral-500',
          )}
        >
          {ROLE_DESCRIPTION[role]}
        </span>
      </span>
    </label>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      role: 'technical_officer',
      district: undefined,
      phone: '',
      email: '',
      password: '',
      confirm: '',
      terms: false,
    },
  });

  const role = watch('role');
  const district = watch('district');
  const password = watch('password') ?? '';
  const terms = watch('terms');
  const governance = role === 'provincial_director' || role === 'admin';

  function chooseGroup(group: 'governance' | 'technical_officer') {
    if (group === 'technical_officer') {
      setValue('role', 'technical_officer', { shouldValidate: true });
      return;
    }
    if (!governance) {
      setValue('role', 'provincial_director', { shouldValidate: false });
      setValue('district', undefined);
      clearErrors('district');
    }
  }

  function chooseGovernanceRole(next: Role) {
    setValue('role', next, { shouldValidate: true });
    if (next === 'provincial_director') {
      setValue('district', undefined);
      clearErrors('district');
    } else if (!district) setValue('district', DISTRICTS[0], { shouldValidate: true });
  }

  const onSubmit = (values: RegisterValues) => {
    setServerError(null);
    startTransition(async () => {
      const result = await registerAccount(values);
      if (result.error) {
        setServerError(result.error);
        toast.error(result.error, { duration: 7000 });
        return;
      }
      router.push('/pending-approval?success=registered');
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {serverError ? (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-xl border border-danger-200 bg-danger-50 px-3.5 py-3 text-[11.5px] leading-relaxed text-danger-700"
        >
          <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          <span>{serverError}</span>
        </div>
      ) : null}

      <fieldset>
        <legend className="field-label mb-2 flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-primary-600" strokeWidth={1.9} />
          User role <span className="text-danger-500">*</span>
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <label
            className={cn(
              'flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-3 transition-all',
              governance
                ? 'border-primary-500 bg-primary-600 text-white shadow-glow'
                : 'border-portal-line bg-portal-input text-neutral-600 hover:border-primary-300',
            )}
          >
            <input
              type="radio"
              name="role-group"
              checked={governance}
              onChange={() => chooseGroup('governance')}
              className="sr-only"
            />
            <Crown
              className={cn('h-4 w-4 shrink-0', governance ? 'text-white' : 'text-primary-600')}
              strokeWidth={1.9}
            />
            <span className="min-w-0">
              <span
                className={cn(
                  'block text-[12px] font-semibold',
                  governance ? 'text-white' : 'text-portal-ink',
                )}
              >
                Provincial Director / Admin
              </span>
              <span
                className={cn(
                  'block text-[9.5px]',
                  governance ? 'text-white/75' : 'text-neutral-500',
                )}
              >
                Provincial or district leadership
              </span>
            </span>
            {governance ? (
              <Check className="ml-auto h-4 w-4 shrink-0 text-white" strokeWidth={2.5} />
            ) : null}
          </label>

          <label
            className={cn(
              'flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-3 transition-all',
              !governance
                ? 'border-primary-500 bg-primary-600 text-white shadow-glow'
                : 'border-portal-line bg-portal-input text-neutral-600 hover:border-primary-300',
            )}
          >
            <input
              type="radio"
              name="role-group"
              checked={!governance}
              onChange={() => chooseGroup('technical_officer')}
              className="sr-only"
            />
            <HardHat
              className={cn('h-4 w-4 shrink-0', !governance ? 'text-white' : 'text-primary-600')}
              strokeWidth={1.9}
            />
            <span className="min-w-0">
              <span
                className={cn(
                  'block text-[12px] font-semibold',
                  !governance ? 'text-white' : 'text-portal-ink',
                )}
              >
                Technical Officer
              </span>
              <span
                className={cn(
                  'block text-[9.5px]',
                  !governance ? 'text-white/75' : 'text-neutral-500',
                )}
              >
                Field engineering and data entry
              </span>
            </span>
            {!governance ? (
              <Check className="ml-auto h-4 w-4 shrink-0 text-white" strokeWidth={2.5} />
            ) : null}
          </label>
        </div>

        {governance ? (
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {(['provincial_director', 'admin'] as Role[]).map((option) => (
              <RoleChoice
                key={option}
                role={option}
                checked={role === option}
                onSelect={() => chooseGovernanceRole(option)}
              />
            ))}
          </div>
        ) : null}

        {errors.role ? (
          <p role="alert" className="mt-1.5 text-[10.5px] text-danger-600">
            {errors.role.message}
          </p>
        ) : null}
      </fieldset>

      <div>
        <label htmlFor="fullName" className="field-label mb-1.5 block">
          Full legal name <span className="text-danger-500">*</span>
        </label>
        <div className="relative">
          <UserRound
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
            strokeWidth={1.75}
          />
          <input
            id="fullName"
            type="text"
            autoComplete="name"
            placeholder="Enter your full name"
            aria-invalid={Boolean(errors.fullName)}
            className={inputClass(Boolean(errors.fullName))}
            {...register('fullName')}
          />
        </div>
        {errors.fullName ? (
          <p role="alert" className="mt-1.5 text-[10.5px] text-danger-600">
            {errors.fullName.message}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="email" className="field-label mb-1.5 block">
          Official / work email <span className="text-danger-500">*</span>
        </label>
        <div className="relative">
          <IdCard
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
            strokeWidth={1.75}
          />
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            spellCheck={false}
            placeholder="Enter your email address"
            aria-invalid={Boolean(errors.email)}
            className={inputClass(Boolean(errors.email))}
            {...register('email')}
          />
        </div>
        {errors.email ? (
          <p role="alert" className="mt-1.5 text-[10.5px] text-danger-600">
            {errors.email.message}
          </p>
        ) : (
          <p className="mt-1.5 text-[10px] text-neutral-400">
            Use your designated @spid.gov.lk address.
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="phone" className="field-label mb-1.5 block">
            Mobile number <span className="text-danger-500">*</span>
          </label>
          <div className="flex h-12 overflow-hidden rounded-xl border border-portal-line bg-portal-input focus-within:border-primary-400 focus-within:shadow-inputFocus">
            <span className="flex shrink-0 items-center gap-1.5 border-r border-portal-line bg-neutral-100 px-3 font-mono text-[11px] font-medium text-neutral-600 dark:bg-portal-input">
              <Phone className="h-3.5 w-3.5 text-neutral-400" strokeWidth={1.8} />
              +94
            </span>
            <input
              id="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="77 123 4567"
              maxLength={11}
              aria-invalid={Boolean(errors.phone)}
              className="h-full w-full bg-transparent px-3 text-[13.5px] text-portal-ink outline-none placeholder:text-neutral-400"
              {...register('phone', {
                onChange: (event) => {
                  const digits = event.target.value.replace(/\D/g, '').slice(0, 9);
                  setValue('phone', digits, { shouldValidate: Boolean(errors.phone) });
                },
              })}
            />
          </div>
          {errors.phone ? (
            <p role="alert" className="mt-1.5 text-[10.5px] text-danger-600">
              {errors.phone.message}
            </p>
          ) : (
            <p className="mt-1.5 text-[10px] text-neutral-400">9 digits without the leading 0.</p>
          )}
        </div>

        <div>
          <label htmlFor="district" className="field-label mb-1.5 block">
            District office {role !== 'provincial_director' ? <span className="text-danger-500">*</span> : null}
          </label>
          <div className="relative">
            <MapPin
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
              strokeWidth={1.75}
            />
            <select
              id="district"
              disabled={role === 'provincial_director'}
              aria-invalid={Boolean(errors.district)}
              className={cn(
                inputClass(Boolean(errors.district)),
                'appearance-none pr-9 disabled:cursor-not-allowed disabled:opacity-60',
              )}
              {...register('district')}
            >
              <option value="">
                {role === 'provincial_director' ? 'Province-wide' : 'Select district'}
              </option>
              {DISTRICTS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
              strokeWidth={1.9}
            />
          </div>
          {errors.district ? (
            <p role="alert" className="mt-1.5 text-[10.5px] text-danger-600">
              {errors.district.message}
            </p>
          ) : (
            <p className="mt-1.5 text-[10px] text-neutral-400">
              {role === 'provincial_director' ? 'Covers all three districts.' : 'Galle, Matara or Hambantota.'}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="password" className="field-label mb-1.5 block">
            Password <span className="text-danger-500">*</span>
          </label>
          <div className="relative">
            <KeyRound
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
              strokeWidth={1.75}
            />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Create a password"
              aria-invalid={Boolean(errors.password)}
              className={cn(inputClass(Boolean(errors.password)), 'pr-10')}
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-neutral-400 hover:text-primary-600"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <Eye className="h-4 w-4" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="confirm" className="field-label mb-1.5 block">
            Confirm password <span className="text-danger-500">*</span>
          </label>
          <div className="relative">
            <KeyRound
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
              strokeWidth={1.75}
            />
            <input
              id="confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Confirm your password"
              aria-invalid={Boolean(errors.confirm)}
              className={inputClass(Boolean(errors.confirm))}
              {...register('confirm')}
            />
          </div>
          {errors.confirm ? (
            <p role="alert" className="mt-1.5 text-[10.5px] text-danger-600">
              {errors.confirm.message}
            </p>
          ) : null}
        </div>
      </div>

      {errors.password ? (
        <p role="alert" className="text-[10.5px] text-danger-600">
          {errors.password.message}
        </p>
      ) : null}

      <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-xl border border-portal-line bg-portal-input p-3 sm:grid-cols-3">
        {PASSWORD_RULES.map((rule) => {
          const passed = rule.test(password);
          return (
            <li
              key={rule.label}
              className={cn(
                'flex items-center gap-1.5 text-[10px]',
                passed ? 'text-secondary-700 dark:text-secondary-400' : 'text-neutral-400',
              )}
            >
              <span
                className={cn(
                  'flex h-3.5 w-3.5 items-center justify-center rounded-[4px] border',
                  passed
                    ? 'border-secondary-500 bg-secondary-500 text-white'
                    : 'border-neutral-300 bg-white dark:bg-portal-surface',
                )}
              >
                {passed ? <Check className="h-2 w-2" strokeWidth={3.5} /> : null}
              </span>
              {rule.label}
            </li>
          );
        })}
      </ul>

      <div>
        <label className="flex cursor-pointer select-none items-start gap-2.5">
          <input type="checkbox" className="peer sr-only" {...register('terms')} />
          <span
            aria-hidden="true"
            className={cn(
              'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-primary-400 peer-focus-visible:ring-offset-1',
              terms
                ? 'border-primary-600 bg-primary-600 text-white'
                : 'border-neutral-300 bg-white dark:bg-portal-surface',
            )}
          >
            {terms ? <Check className="h-2.5 w-2.5" strokeWidth={3.5} /> : null}
          </span>
          <span className="text-[11px] leading-relaxed text-neutral-600">
            I agree to the Department Data Protection &amp; Archival Security Protocols.
          </span>
        </label>
        {errors.terms ? (
          <p role="alert" className="mt-1.5 text-[10.5px] text-danger-600">
            {errors.terms.message}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary-600 font-heading text-[13.5px] font-medium text-white shadow-glow transition-all hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {pending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-label="Working" />
            Submitting request…
          </>
        ) : (
          <>
            Create Account
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              strokeWidth={1.9}
            />
          </>
        )}
      </button>

      <p className="border-t border-portal-line pt-5 text-center text-[11.5px] text-neutral-500">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-primary-600 hover:underline">
          Sign In
        </Link>
      </p>
      <p className="text-center text-[10px] text-neutral-400">
        {messages.registeredApprovalNote}
      </p>
    </form>
  );
}
