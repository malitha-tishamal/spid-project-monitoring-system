'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  BadgeCheck,
  Building2,
  Eye,
  EyeOff,
  IdCard,
  KeyRound,
  Lock,
  Phone,
  ShieldCheck,
  Trash2,
  UploadCloud,
  UserRound,
} from 'lucide-react';
import { useRef, useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Avatar } from '@/components/portal/Avatar';
import {
  changeOwnPassword,
  removeAvatar,
  updateOwnProfile,
  uploadAvatar,
} from '@/lib/auth/actions';
import { ROLE_LABEL, type Role } from '@/lib/auth/roles';
import { DISTRICTS, type District } from '@/lib/org';
import { cn } from '@/lib/utils';
import {
  changePasswordSchema,
  ownProfileSchema,
  type ChangePasswordValues,
  type OwnProfileValues,
} from '@/lib/validation/auth';

type ProfileManagementProps = {
  user: {
    id: string;
    email: string;
    fullName: string;
    role: Role;
    district: string;
    phone?: string;
    avatarUrl?: string | null;
  };
};

type Tab = 'details' | 'security';

export function ProfileManagement({ user }: ProfileManagementProps) {
  const [tab, setTab] = useState<Tab>('details');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <TabButton active={tab === 'details'} onClick={() => setTab('details')} icon="details">
          Profile &amp; Staff Details
        </TabButton>
        <TabButton active={tab === 'security'} onClick={() => setTab('security')} icon="security">
          Security &amp; Password
        </TabButton>
      </div>

      {tab === 'details' ? <DetailsTab user={user} /> : <SecurityTab />}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: 'details' | 'security';
  children: React.ReactNode;
}) {
  const Icon = icon === 'details' ? UserRound : KeyRound;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-[11.5px] font-medium transition-all',
        active
          ? 'border-primary-600 bg-primary-600 text-white shadow-glow'
          : 'border-portal-line bg-white text-neutral-600 hover:border-primary-300 hover:text-primary-700',
      )}
    >
      <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
      {children}
      {active ? (
        <span className="rounded-full bg-white/25 px-1.5 text-[8px] font-semibold uppercase tracking-[0.08em]">
          Active
        </span>
      ) : null}
    </button>
  );
}

function DetailsTab({ user }: ProfileManagementProps) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatarUrl ?? null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [avatarBusy, startAvatarTransition] = useTransition();

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<OwnProfileValues>({
    resolver: zodResolver(ownProfileSchema),
    defaultValues: {
      fullName: user.fullName,
      phone: user.phone ?? '',
      district: (user.district || DISTRICTS[0]) as District,
    },
  });

  const [pending, startTransition] = useTransition();

  function onSubmit(values: OwnProfileValues) {
    startTransition(async () => {
      const result = await updateOwnProfile(values);
      if (result.error) {
        toast.error(result.error, { duration: 7000 });
        return;
      }
      toast.success('Profile details saved.');
    });
  }

  function onAvatarPicked(file: File | undefined) {
    if (!file) return;
    const formData = new FormData();
    formData.set('avatar', file);
    startAvatarTransition(async () => {
      const result = await uploadAvatar(formData);
      if (result.error || !result.avatarUrl) {
        toast.error(result.error ?? 'Upload failed.', { duration: 7000 });
        return;
      }
      setAvatarUrl(result.avatarUrl);
      toast.success('Avatar updated.');
    });
  }

  function onRemoveAvatar() {
    startAvatarTransition(async () => {
      const result = await removeAvatar();
      if (result.error) {
        toast.error(result.error, { duration: 7000 });
        return;
      }
      setAvatarUrl(null);
      toast.success('Avatar removed.');
    });
  }

  const lockedClass =
    'mt-1.5 flex h-12 items-center gap-2.5 rounded-xl border border-portal-line bg-portal-input px-3.5';

  return (
    <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
      <section className="h-fit rounded-2xl border border-portal-line bg-white p-6 text-center shadow-card">
        <div className="flex justify-center">
          <div className="relative">
            <Avatar name={user.fullName} url={avatarUrl} size={104} />
            {avatarUrl ? (
              <span className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white">
                <BadgeCheck className="h-3.5 w-3.5" strokeWidth={2.2} />
              </span>
            ) : null}
          </div>
        </div>

        <p className="mt-4 font-heading text-[16px] font-semibold text-portal-ink">{user.fullName}</p>
        <p className="mt-1 inline-flex items-center gap-1 rounded-full border border-primary-200 bg-primary-50 px-2.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-primary-700">
          <ShieldCheck className="h-3 w-3" strokeWidth={2} />
          {ROLE_LABEL[user.role]}
        </p>
        <p className="mt-1.5 font-mono text-[8.5px] tracking-[0.05em] text-neutral-400">
          ID: {user.id.slice(0, 8).toUpperCase()}-{user.role === 'provincial_director' ? 'PD' : user.role === 'admin' ? 'ADM' : 'TFO'}
        </p>

        <div className="mt-5 space-y-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(event) => {
              onAvatarPicked(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={avatarBusy}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary-700 text-[12px] font-semibold text-white shadow-glow transition-colors hover:bg-primary-800 disabled:cursor-wait disabled:opacity-60"
          >
            {avatarBusy ? (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border border-white/40 border-t-white" />
            ) : (
              <UploadCloud className="h-4 w-4" strokeWidth={1.9} />
            )}
            Upload New Avatar
          </button>
          {avatarUrl ? (
            <button
              type="button"
              onClick={onRemoveAvatar}
              disabled={avatarBusy}
              className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-danger-200 bg-danger-50 text-[11.5px] font-semibold text-danger-700 transition-colors hover:border-danger-300 disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.9} />
              Remove Avatar
            </button>
          ) : null}
          <p className="text-[9.5px] leading-relaxed text-neutral-400">
            JPG, PNG, WebP or GIF · max 2 MB.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-portal-line bg-white p-6 shadow-card sm:p-7">
        <h2 className="font-heading text-[15px] font-semibold text-portal-ink">
          Staff Registration &amp; Profile Details
        </h2>
        <p className="mt-1 text-[11px] leading-relaxed text-neutral-500">
          Authorised only · keep these details aligned with departmental records.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="field-label mb-1.5 flex items-center gap-1.5">
                Portal Role
                <span className="inline-flex items-center gap-1 font-mono text-[7.5px] uppercase tracking-[0.1em] text-neutral-400">
                  <Lock className="h-3 w-3" strokeWidth={2} /> Locked
                </span>
              </span>
              <div className={lockedClass}>
                <ShieldCheck className="h-4 w-4 text-neutral-400" strokeWidth={1.75} />
                <span className="text-[13.5px] text-portal-ink">{ROLE_LABEL[user.role]}</span>
              </div>
            </div>
            <div>
              <span className="field-label mb-1.5 flex items-center gap-1.5">
                Official / Work Email
                <span className="inline-flex items-center gap-1 font-mono text-[7.5px] uppercase tracking-[0.1em] text-neutral-400">
                  <Lock className="h-3 w-3" strokeWidth={2} /> Permanent
                </span>
              </span>
              <div className={lockedClass}>
                <IdCard className="h-4 w-4 text-neutral-400" strokeWidth={1.75} />
                <span className="truncate text-[13.5px] text-portal-ink">{user.email}</span>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="pf-name" className="field-label mb-1.5 block">
              Full Legal Name<span className="ml-0.5 text-danger-500">*</span>
            </label>
            <div
              className={cn(
                'flex h-12 items-center gap-2.5 rounded-xl border px-3.5 transition-all',
                errors.fullName
                  ? 'border-danger-300 bg-danger-50'
                  : 'border-portal-line bg-portal-input focus-within:border-primary-400 focus-within:bg-white focus-within:shadow-inputFocus',
              )}
            >
              <UserRound className="h-4 w-4 shrink-0 text-neutral-400" strokeWidth={1.75} />
              <input
                id="pf-name"
                autoComplete="name"
                className="h-full w-full bg-transparent text-[13.5px] text-portal-ink outline-none"
                {...register('fullName')}
              />
            </div>
            {errors.fullName ? (
              <p className="mt-1.5 text-[10.5px] text-danger-600" role="alert">
                {errors.fullName.message}
              </p>
            ) : (
              <p className="mt-1.5 text-[10px] text-neutral-400">
                Must match the National Identity Card.
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {user.role === 'provincial_director' ? (
              <div>
                <span className="field-label mb-1.5 block">Coverage</span>
                <div className={lockedClass}>
                  <Building2 className="h-4 w-4 text-neutral-400" strokeWidth={1.75} />
                  <span className="text-[13.5px] text-portal-ink">Province-wide · SPID</span>
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="pf-district" className="field-label mb-1.5 block">
                  District Office<span className="ml-0.5 text-danger-500">*</span>
                </label>
                <div
                  className={cn(
                    'flex h-12 items-center gap-2.5 rounded-xl border px-3.5 transition-all',
                    errors.district
                      ? 'border-danger-300 bg-danger-50'
                      : 'border-portal-line bg-portal-input focus-within:border-primary-400 focus-within:bg-white focus-within:shadow-inputFocus',
                  )}
                >
                  <Building2 className="h-4 w-4 shrink-0 text-neutral-400" strokeWidth={1.75} />
                  <select
                    id="pf-district"
                    className="h-full w-full bg-transparent text-[13.5px] text-portal-ink outline-none"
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
              </div>
            )}

            <div>
              <label htmlFor="pf-phone" className="field-label mb-1.5 block">
                Mobile Phone Number<span className="ml-0.5 text-danger-500">*</span>
              </label>
              <div
                className={cn(
                  'flex h-12 items-center gap-2.5 rounded-xl border px-3.5 transition-all',
                  errors.phone
                    ? 'border-danger-300 bg-danger-50'
                    : 'border-portal-line bg-portal-input focus-within:border-primary-400 focus-within:bg-white focus-within:shadow-inputFocus',
                )}
              >
                <span className="rounded-lg border border-portal-line bg-white px-2 py-1 font-mono text-[10.5px] text-neutral-500">
                  LK +94
                </span>
                <Phone className="h-4 w-4 shrink-0 text-neutral-400" strokeWidth={1.75} />
                <input
                  id="pf-phone"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="e.g. 771234567"
                  className="h-full w-full bg-transparent text-[13.5px] text-portal-ink outline-none placeholder:text-neutral-400"
                  {...register('phone', {
                    onChange: (event) => {
                      const digits = event.target.value.replace(/\D/g, '').slice(0, 9);
                      setValue('phone', digits, { shouldValidate: Boolean(errors.phone) });
                    },
                  })}
                />
              </div>
              {errors.phone ? (
                <p className="mt-1.5 text-[10.5px] text-danger-600" role="alert">
                  {errors.phone.message}
                </p>
              ) : (
                <p className="mt-1.5 text-[10px] text-neutral-400">
                  9 digits without the leading 0 (SMS notifications &amp; dispatch).
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-portal-line pt-5">
            <p className="text-[10px] text-neutral-400">Field inputs marked with (*) are mandatory.</p>
            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary-700 px-5 text-[12.5px] font-semibold text-white shadow-glow transition-colors hover:bg-primary-800 disabled:cursor-wait disabled:opacity-60"
            >
              {pending ? (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border border-white/40 border-t-white" />
              ) : null}
              Save Profile Changes
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function SecurityTab() {
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current: '', password: '', confirm: '' },
  });

  function onSubmit(values: ChangePasswordValues) {
    startTransition(async () => {
      const result = await changeOwnPassword(values);
      if (result.error) {
        toast.error(result.error, { duration: 7000 });
        return;
      }
      toast.success('Password updated. Use the new password at your next sign-in.');
      reset();
    });
  }

  return (
    <section className="rounded-2xl border border-portal-line bg-white p-6 shadow-card sm:p-7">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-[15px] font-semibold text-portal-ink">
            Change Account Password
          </h2>
          <p className="mt-1 max-w-[520px] text-[11px] leading-relaxed text-neutral-500">
            Ensure your password uses at least 10 characters with numbers, special characters and
            mixed casing for government archival compliance.
          </p>
        </div>
        <KeyRound className="h-5 w-5 shrink-0 text-primary-500" strokeWidth={1.6} />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 max-w-[560px] space-y-4">
        <PasswordField
          id="pw-current"
          label="Current Password"
          visible={showCurrent}
          onToggle={() => setShowCurrent((v) => !v)}
          placeholder="Enter current official password"
          error={errors.current?.message}
          autoComplete="current-password"
          register={register('current')}
        />
        <PasswordField
          id="pw-new"
          label="New Password"
          visible={showNext}
          onToggle={() => setShowNext((v) => !v)}
          placeholder="Enter new strong password"
          error={errors.password?.message}
          hint="10+ characters with uppercase, lowercase, a number and a symbol."
          autoComplete="new-password"
          register={register('password')}
        />
        <PasswordField
          id="pw-confirm"
          label="Confirm New Password"
          visible={showNext}
          onToggle={() => setShowNext((v) => !v)}
          placeholder="Repeat new password"
          error={errors.confirm?.message}
          autoComplete="new-password"
          register={register('confirm')}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-portal-line pt-5">
          <p className="text-[10px] text-neutral-400">
            Password changes are logged in the SPID security audit trail.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => reset()}
              className="h-10 rounded-xl border border-portal-line bg-white px-4 text-[12px] font-medium text-neutral-600 transition-colors hover:border-neutral-300"
            >
              Clear Fields
            </button>
            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary-700 px-4 text-[12px] font-semibold text-white shadow-glow transition-colors hover:bg-primary-800 disabled:cursor-wait disabled:opacity-60"
            >
              {pending ? (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border border-white/40 border-t-white" />
              ) : (
                <ShieldCheck className="h-4 w-4" strokeWidth={1.9} />
              )}
              Update Account Credentials
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}

function PasswordField({
  id,
  label,
  visible,
  onToggle,
  placeholder,
  error,
  hint,
  autoComplete,
  register,
}: {
  id: string;
  label: string;
  visible: boolean;
  onToggle: () => void;
  placeholder: string;
  error?: string;
  hint?: string;
  autoComplete: string;
  register: ReturnType<typeof useForm<ChangePasswordValues>>['register'] extends (
    ...args: never[]
  ) => infer R
    ? R
    : never;
}) {
  return (
    <div>
      <label htmlFor={id} className="field-label mb-1.5 block">
        {label}<span className="ml-0.5 text-danger-500">*</span>
      </label>
      <div
        className={cn(
          'flex h-12 items-center gap-2.5 rounded-xl border px-3.5 transition-all',
          error
            ? 'border-danger-300 bg-danger-50'
            : 'border-portal-line bg-portal-input focus-within:border-primary-400 focus-within:bg-white focus-within:shadow-inputFocus',
        )}
      >
        <KeyRound className="h-4 w-4 shrink-0 text-neutral-400" strokeWidth={1.75} />
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder={placeholder}
          className="h-full w-full bg-transparent text-[13.5px] text-portal-ink outline-none placeholder:text-neutral-400"
          {...register}
        />
        <button
          type="button"
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          onClick={onToggle}
          className="shrink-0 p-0.5 text-neutral-400 transition-colors hover:text-primary-600"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" strokeWidth={1.75} />
          ) : (
            <Eye className="h-4 w-4" strokeWidth={1.75} />
          )}
        </button>
      </div>
      {error ? (
        <p className="mt-1.5 text-[10.5px] text-danger-600" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-[10px] text-neutral-400">{hint}</p>
      ) : null}
    </div>
  );
}
