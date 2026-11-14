'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  Building2,
  Dices,
  Eye,
  EyeOff,
  IdCard,
  KeyRound,
  MapPin,
  Phone,
  UserPlus,
} from 'lucide-react';
import { useEffect, useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Field } from '@/components/auth/Field';
import { Modal } from '@/components/ui/Modal';
import { provisionAccount } from '@/lib/auth/actions';
import { ROLE_LABEL, type Role } from '@/lib/auth/roles';
import { DISTRICTS, type District } from '@/lib/org';
import { cn } from '@/lib/utils';
import { provisionSchema, type ProvisionValues } from '@/lib/validation/auth';

type ProvisionAccountModalProps = {
  open: boolean;
  scope: Role;
  /** District administrators can only add administrators for their own district. */
  fixedDistrict?: District;
  onClose: () => void;
};

function generatePassword(): string {
  const letters = 'abcdefghjkmnpqrstuvwxyz';
  const capitals = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  const digits = '23456789';
  const symbols = '@#%&*!?=+';
  const pick = (pool: string) => pool[Math.floor(Math.random() * pool.length)];
  const rest = Array.from({ length: 8 }, () =>
    pick(letters + capitals + digits + symbols),
  );
  const chars = [pick(capitals), pick(letters), pick(digits), pick(symbols), ...rest];
  return chars
    .map((char) => ({ char, sort: Math.random() }))
    .sort((a, b) => a.sort - b.sort)
    .map((item) => item.char)
    .join('');
}

export function ProvisionAccountModal({
  open,
  scope,
  fixedDistrict,
  onClose,
}: ProvisionAccountModalProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    clearErrors,
    watch,
    formState: { errors },
  } = useForm<ProvisionValues>({
    resolver: zodResolver(provisionSchema),
    defaultValues: {
      fullName: '',
      role: scope,
      district: scope === 'provincial_director' ? undefined : (fixedDistrict ?? DISTRICTS[0]),
      phone: '',
      email: '',
      password: '',
      confirm: '',
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        fullName: '',
        role: scope,
        district: scope === 'provincial_director' ? undefined : (fixedDistrict ?? DISTRICTS[0]),
        phone: '',
        email: '',
        password: '',
        confirm: '',
      });
    }
  }, [open, scope, fixedDistrict, reset]);

  const districtLocked = Boolean(fixedDistrict);

  function onSubmit(values: ProvisionValues) {
    startTransition(async () => {
      const result = await provisionAccount({ ...values, role: scope });
      if (result.error) {
        toast.error(result.error, { duration: 7000 });
        return;
      }
      toast.success(`${ROLE_LABEL[scope]} account provisioned and activated.`);
      onClose();
    });
  }

  return (
    <Modal
      open={open}
      title={`Register New ${ROLE_LABEL[scope]}`}
      description="Provision a verified account with direct clearance — the official can sign in immediately, and every field is validated."
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-xl border border-portal-line bg-white px-4 text-xs font-semibold text-portal-subtext transition-colors hover:bg-neutral-100 dark:bg-portal-surface"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="provision-form"
            disabled={pending}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary-600 px-5 text-xs font-bold text-white shadow-glow transition-all hover:bg-primary-700 active:scale-[0.98] disabled:cursor-wait disabled:opacity-60"
          >
            {pending ? (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            ) : (
              <UserPlus className="h-4 w-4" strokeWidth={2} />
            )}
            Register &amp; Activate
          </button>
        </>
      }
    >
      <form id="provision-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field
          id="prov-name"
          label="Full Legal Name"
          required
          autoComplete="name"
          placeholder="e.g. Sunil Wickramasinghe"
          icon={<UserPlus className="h-4 w-4" strokeWidth={1.75} />}
          error={errors.fullName?.message}
          {...register('fullName')}
        />

        <Field
          id="prov-email"
          label="Official Work Email"
          type="email"
          required
          autoComplete="off"
          placeholder="e.g. officer@spid.gov.lk"
          icon={<IdCard className="h-4 w-4" strokeWidth={1.75} />}
          error={errors.email?.message}
          {...register('email')}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <span className="field-label mb-1.5 block">
              Portal Role<span className="ml-0.5 text-danger-500">*</span>
            </span>
            <div className="flex h-12 items-center gap-2.5 rounded-xl border border-portal-line bg-portal-input px-3.5">
              <ShieldIcon />
              <span className="text-[13.5px] font-medium text-portal-ink">
                {ROLE_LABEL[scope]}
              </span>
              <span className="ml-auto font-mono text-[7.5px] uppercase tracking-[0.1em] text-neutral-400">
                Fixed
              </span>
            </div>
          </div>

          {scope === 'provincial_director' ? (
            <div>
              <span className="field-label mb-1.5 block">Coverage</span>
              <div className="flex h-12 items-center gap-2.5 rounded-xl border border-portal-line bg-portal-input px-3.5">
                <MapPin className="h-4 w-4 text-neutral-400" strokeWidth={1.75} />
                <span className="text-[13.5px] text-portal-ink">Province-wide</span>
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor="prov-district" className="field-label mb-1.5 block">
                District Office<span className="ml-0.5 text-danger-500">*</span>
              </label>
              <div
                className={cn(
                  'flex h-12 items-center gap-2.5 rounded-xl border px-3.5',
                  errors.district
                    ? 'border-danger-300 bg-danger-50'
                    : 'border-portal-line bg-portal-input focus-within:border-primary-400 focus-within:bg-white',
                )}
              >
                <Building2 className="h-4 w-4 shrink-0 text-neutral-400" strokeWidth={1.75} />
                <select
                  id="prov-district"
                  disabled={districtLocked}
                  className="h-full w-full bg-transparent text-[13.5px] text-portal-ink outline-none disabled:text-neutral-500"
                  {...register('district')}
                >
                  {DISTRICTS.map((district) => (
                    <option key={district} value={district}>
                      {district}
                    </option>
                  ))}
                </select>
              </div>
              {errors.district ? (
                <p className="mt-1.5 text-[10.5px] text-danger-600" role="alert">
                  {errors.district.message}
                </p>
              ) : null}
              {districtLocked ? (
                <p className="mt-1.5 text-[10px] text-neutral-400">
                  District administrators can only add administrators for their own district.
                </p>
              ) : null}
            </div>
          )}
        </div>

        <Field
          id="prov-phone"
          label="Mobile Contact"
          required
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="e.g. 771234567"
          hint="Sri Lankan mobile only — 9 digits without the leading 0 (e.g. 771234567)."
          icon={<Phone className="h-4 w-4" strokeWidth={1.75} />}
          error={errors.phone?.message}
          onInput={(event) => {
            const digits = event.currentTarget.value.replace(/\D/g, '').slice(0, 9);
            setValue('phone', digits, { shouldValidate: Boolean(errors.phone) });
          }}
          {...register('phone')}
        />

        <Field
          id="prov-password"
          label="Initial Password (min. 10 characters)"
          type={showPassword ? 'text' : 'password'}
          required
          autoComplete="new-password"
          placeholder="Set secure password"
          icon={<KeyRound className="h-4 w-4" strokeWidth={1.75} />}
          error={errors.password?.message}
          trailing={
            <span className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                aria-label="Generate a secure password"
                title="Generate a secure password"
                onClick={() => {
                  const password = generatePassword();
                  setValue('password', password, { shouldValidate: true });
                  setValue('confirm', password, { shouldValidate: true });
                  clearErrors(['password', 'confirm']);
                }}
                className="p-0.5 text-neutral-400 transition-colors hover:text-primary-600"
              >
                <Dices className="h-4 w-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
                className="p-0.5 text-neutral-400 transition-colors hover:text-primary-600"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.75} />
                )}
              </button>
            </span>
          }
          {...register('password')}
        />

        <Field
          id="prov-confirm"
          label="Confirm Password"
          type={showPassword ? 'text' : 'password'}
          required
          autoComplete="new-password"
          placeholder="Repeat the password"
          icon={<KeyRound className="h-4 w-4" strokeWidth={1.75} />}
          error={errors.confirm?.message}
          {...register('confirm')}
        />

        <p className="rounded-xl border border-portal-line bg-portal-input px-3.5 py-2.5 text-[10.5px] leading-relaxed text-neutral-500">
          Passwords need 10+ characters with uppercase, lowercase, a number and a symbol. Share
          the initial password through an official channel and ask the officer to change it after
          the first sign-in.
        </p>
      </form>
    </Modal>
  );
}

function ShieldIcon() {
  return (
    <svg
      className="h-4 w-4 text-neutral-400"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
    </svg>
  );
}
