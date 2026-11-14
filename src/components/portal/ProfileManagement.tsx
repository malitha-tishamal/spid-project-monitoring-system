'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  BadgeCheck,
  Building2,
  Clock,
  Eye,
  EyeOff,
  IdCard,
  KeyRound,
  Lock,
  PencilLine,
  Phone,
  ShieldCheck,
  Trash2,
  UploadCloud,
  UserRound,
} from 'lucide-react';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Avatar } from '@/components/portal/Avatar';
import { useUserAvatar } from '@/components/portal/UserAvatarContext';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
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
    updatedAt?: string | null;
  };
};

type Tab = 'details' | 'security';

const TAB_HASH: Record<Tab, string> = { details: '#profile', security: '#security' };
const HASH_TAB: Record<string, Tab> = { '#profile': 'details', '#security': 'security' };

function tabFromHash(): Tab {
  if (typeof window === 'undefined') return 'details';
  return HASH_TAB[window.location.hash] ?? 'details';
}

function formatLastUpdate(value: string | null | undefined): { label: string; title?: string } {
  if (!value) return { label: '—' };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { label: '—' };
  const label = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Colombo',
  }).format(date);
  const title = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Colombo',
  }).format(date);
  return { label, title: `${title} (SLST)` };
}

const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/gif'];
const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

export function ProfileManagement({ user }: ProfileManagementProps) {
  const [tab, setTab] = useState<Tab>('details');
  const [lastUpdate, setLastUpdate] = useState<string | null | undefined>(user.updatedAt);

  // Sync the active tab with the URL hash (#profile / #security) — no reload.
  useEffect(() => {
    setTab(tabFromHash());
    const onHashChange = () => setTab(tabFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  function selectTab(next: Tab) {
    setTab(next);
    const hash = TAB_HASH[next];
    if (window.location.hash !== hash) {
      window.history.replaceState(null, '', hash);
    }
  }

  function onTabKeyDown(event: React.KeyboardEvent, index: number) {
    const order: Tab[] = ['details', 'security'];
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % order.length;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + order.length) % order.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = order.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    selectTab(order[nextIndex]);
    document.getElementById(`profile-tab-${order[nextIndex]}`)?.focus();
  }

  const tabs: { key: Tab; label: string; icon: 'details' | 'security' }[] = [
    { key: 'details', label: 'Profile & Staff Details', icon: 'details' },
    { key: 'security', label: 'Security & Password', icon: 'security' },
  ];

  return (
    <div className="space-y-6">
      {/* Header bar with title, subtitle & session ID */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-portal-ink sm:text-[28px]">
            Profile Management
          </h1>
          <p className="mt-1 text-xs text-portal-subtext sm:text-[13px]">
            Manage your official Southern Provincial Irrigation Department staff credentials, contact info, and department allocation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 shadow-xs dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            SESSION ID: SPID-SES-{user.id.slice(0, 4).toUpperCase()}
          </span>
        </div>
      </div>

      {/* Tabs — both panels stay mounted; switching only toggles visibility. */}
      <div className="flex flex-wrap gap-2.5" role="tablist" aria-label="Profile sections">
        {tabs.map((item, index) => (
          <TabButton
            key={item.key}
            id={`profile-tab-${item.key}`}
            active={tab === item.key}
            onClick={() => selectTab(item.key)}
            onKeyDown={(event) => onTabKeyDown(event, index)}
            icon={item.icon}
          >
            {item.label}
          </TabButton>
        ))}
      </div>

      <div role="tabpanel" id="profile-panel-details" aria-labelledby="profile-tab-details" hidden={tab !== 'details'}>
        <DetailsTab user={user} lastUpdate={lastUpdate} onUpdated={setLastUpdate} />
      </div>
      <div role="tabpanel" id="profile-panel-security" aria-labelledby="profile-tab-security" hidden={tab !== 'security'}>
        <SecurityTab onUpdated={setLastUpdate} />
      </div>
    </div>
  );
}

function TabButton({
  id,
  active,
  onClick,
  onKeyDown,
  icon,
  children,
}: {
  id: string;
  active: boolean;
  onClick: () => void;
  onKeyDown: (event: React.KeyboardEvent) => void;
  icon: 'details' | 'security';
  children: React.ReactNode;
}) {
  const Icon = icon === 'details' ? UserRound : KeyRound;
  return (
    <button
      type="button"
      id={id}
      role="tab"
      aria-selected={active}
      aria-controls={`profile-panel-${icon === 'details' ? 'details' : 'security'}`}
      tabIndex={active ? 0 : -1}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className={cn(
        'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all',
        active
          ? 'bg-primary-600 text-white shadow-glow'
          : 'border border-portal-line bg-white text-portal-subtext hover:bg-neutral-100 hover:text-portal-ink dark:bg-portal-surface',
      )}
    >
      <Icon className="h-4 w-4" strokeWidth={2} />
      <span>{children}</span>
      {active ? (
        <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase tracking-wider text-white">
          PRIMARY
        </span>
      ) : null}
    </button>
  );
}

function DetailsTab({
  user,
  lastUpdate,
  onUpdated,
}: ProfileManagementProps & {
  lastUpdate?: string | null;
  onUpdated: (value: string | null | undefined) => void;
}) {
  const sharedAvatar = useUserAvatar();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    sharedAvatar?.avatarUrl ?? user.avatarUrl ?? null,
  );
  const fileRef = useRef<HTMLInputElement>(null);
  const [avatarBusy, startAvatarTransition] = useTransition();
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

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
  const lastUpdateLabel = formatLastUpdate(lastUpdate);

  function applyAvatar(url: string | null, updatedAt?: string | null) {
    const busted = url ? `${url}${url.includes('?') ? '&' : '?'}v=${Date.now()}` : null;
    setAvatarUrl(busted);
    sharedAvatar?.setAvatarUrl(busted);
    if (updatedAt !== undefined) onUpdated(updatedAt);
  }

  function onSubmit(values: OwnProfileValues) {
    startTransition(async () => {
      const result = await updateOwnProfile(values);
      if (result.error) {
        toast.error(result.error, { duration: 7000 });
        return;
      }
      if (result.updatedAt !== undefined) onUpdated(result.updatedAt);
      toast.success('Profile details saved.');
    });
  }

  function onAvatarPicked(file: File | undefined) {
    setAvatarError(null);
    if (!file) return;
    if (!AVATAR_TYPES.includes(file.type)) {
      setAvatarError('Use a JPG, PNG or GIF image.');
      return;
    }
    if (file.size > AVATAR_MAX_BYTES) {
      setAvatarError('Use an image of 2 MB or smaller.');
      return;
    }
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setUploadOpen(true);
  }

  function cancelUpload() {
    setUploadOpen(false);
    setPendingFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
  }

  function confirmUpload() {
    if (!pendingFile) return;
    const formData = new FormData();
    formData.set('avatar', pendingFile);
    startAvatarTransition(async () => {
      const result = await uploadAvatar(formData);
      if (result.error || !result.avatarUrl) {
        toast.error(result.error ?? 'Upload failed.', { duration: 7000 });
        cancelUpload();
        return;
      }
      applyAvatar(result.avatarUrl, result.updatedAt);
      cancelUpload();
      toast.success('Profile picture updated');
    });
  }

  function confirmRemove() {
    startAvatarTransition(async () => {
      const result = await removeAvatar();
      if (result.error) {
        toast.error(result.error, { duration: 7000 });
        setRemoveOpen(false);
        return;
      }
      applyAvatar(null, result.updatedAt);
      setRemoveOpen(false);
      toast.success('Profile picture removed.');
    });
  }

  const lockedClass =
    'mt-1.5 flex h-12 items-center gap-2.5 rounded-xl border border-portal-line bg-portal-input px-3.5';

  const fileSize = pendingFile ? `${(pendingFile.size / 1024).toFixed(0)} KB` : '';

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      {/* Left Card: Avatar & Quick Info */}
      <section className="card-modern h-fit p-6 text-center">
        <div className="flex justify-center">
          <div className="relative">
            <Avatar name={user.fullName} url={avatarUrl} size={112} />
            <span className="absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white shadow-sm dark:border-portal-surface">
              <BadgeCheck className="h-3.5 w-3.5" strokeWidth={2.4} />
            </span>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/gif"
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
            className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 text-xs font-bold text-white shadow-glow transition-all hover:bg-primary-700 disabled:cursor-wait disabled:opacity-60"
          >
            {avatarBusy ? (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            ) : (
              <UploadCloud className="h-4 w-4" strokeWidth={2} />
            )}
            Upload New Avatar
          </button>
          {avatarUrl ? (
            <button
              type="button"
              onClick={() => setRemoveOpen(true)}
              disabled={avatarBusy}
              aria-label="Remove avatar"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-danger-200 bg-danger-50 text-danger-600 transition-colors hover:bg-danger-100 disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" strokeWidth={2} />
            </button>
          ) : null}
        </div>

        {avatarError ? (
          <p className="mt-2 text-[10px] font-semibold text-danger-600" role="alert">
            {avatarError}
          </p>
        ) : (
          <p className="mt-2 text-[10px] text-portal-muted">
            JPG, PNG or GIF. Max size 2MB.
          </p>
        )}

        <div className="mt-5 border-t border-portal-line pt-4">
          <p className="font-heading text-base font-bold text-portal-ink">{user.fullName}</p>
          <div className="mt-1.5 flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-200 bg-primary-50 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:border-primary-800 dark:bg-primary-950/40 dark:text-primary-300">
              <ShieldCheck className="h-3 w-3" strokeWidth={2} />
              {ROLE_LABEL[user.role]}
            </span>
          </div>
        </div>

        {/* Two info rows */}
        <div className="mt-5 space-y-2 border-t border-portal-line pt-4 text-left">
          <div className="flex items-center justify-between rounded-xl border border-portal-line bg-portal-canvas/60 px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-portal-subtext">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50">
                ✓
              </span>
              Account Status
            </span>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
              Active &amp; Verified
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-portal-line bg-portal-canvas/60 px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-portal-subtext">
              <Clock className="h-3.5 w-3.5 text-portal-muted" />
              Last Update
            </span>
            <span
              className="font-mono text-[10px] font-bold text-portal-ink"
              title={lastUpdateLabel.title}
            >
              {lastUpdateLabel.label}
            </span>
          </div>
        </div>
      </section>

      {/* Right Card: Staff Registration & Details Form */}
      <section className="card-modern p-6 sm:p-8">
        <div>
          <h2 className="font-heading text-lg font-bold text-portal-ink">
            Staff Registration &amp; Profile Details
          </h2>
          <p className="mt-1 text-xs text-portal-subtext">
            Authorized Only • Manage irrigation archives and dossiers credentials.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-portal-ink">
                <span>User Role *</span>
                <span className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-portal-muted">
                  <Lock className="h-3 w-3" /> Locked
                </span>
              </div>
              <div className="flex h-12 items-center justify-between rounded-xl border border-portal-line bg-portal-input px-3.5 text-xs text-portal-ink">
                <span className="font-semibold">{ROLE_LABEL[user.role]} (System SuperAdmin)</span>
                <Lock className="h-3.5 w-3.5 text-portal-muted" />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-portal-ink">
                <span>Official / Work Email *</span>
                <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Contact email
                </span>
              </div>
              <div className="flex h-12 items-center justify-between rounded-xl border border-portal-line bg-portal-input px-3.5 text-xs text-portal-ink">
                <span className="truncate font-semibold">{user.email}</span>
                <Lock className="h-3.5 w-3.5 text-portal-muted" />
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-portal-ink">
              <label htmlFor="pf-name">
                Full Legal Name<span className="ml-0.5 text-danger-500">*</span>
              </label>
              <span className="text-[10px] text-portal-muted">
                Must match National Identity Card
              </span>
            </div>
            <div
              className={cn(
                'flex h-12 items-center justify-between rounded-xl border px-3.5 transition-all',
                errors.fullName
                  ? 'border-danger-300 bg-danger-50'
                  : 'border-portal-line bg-portal-input focus-within:border-primary-500 focus-within:bg-white focus-within:shadow-inputFocus',
              )}
            >
              <input
                id="pf-name"
                autoComplete="name"
                className="h-full w-full bg-transparent text-xs font-semibold text-portal-ink outline-none"
                {...register('fullName')}
              />
              <PencilLine className="h-4 w-4 shrink-0 text-portal-muted" strokeWidth={1.8} />
            </div>
            {errors.fullName ? (
              <p className="mt-1.5 text-[10.5px] text-danger-600" role="alert">
                {errors.fullName.message}
              </p>
            ) : null}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {user.role === 'provincial_director' ? (
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-portal-ink">
                  <span>Section / Department *</span>
                  <span className="text-[10px] font-semibold text-portal-muted">SPID Operational Unit</span>
                </div>
                <div className="flex h-12 items-center justify-between rounded-xl border border-portal-line bg-portal-input px-3.5 text-xs font-semibold text-portal-ink">
                  <span>Information Technology &amp; Engineering</span>
                  <Lock className="h-3.5 w-3.5 text-portal-muted" />
                </div>
              </div>
            ) : (
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-portal-ink">
                  <label htmlFor="pf-district">
                    Section / Department<span className="ml-0.5 text-danger-500">*</span>
                  </label>
                  <span className="text-[10px] font-semibold text-portal-muted">SPID Operational Unit</span>
                </div>
                <div
                  className={cn(
                    'flex h-12 items-center rounded-xl border px-3.5 transition-all',
                    errors.district
                      ? 'border-danger-300 bg-danger-50'
                      : 'border-portal-line bg-portal-input focus-within:border-primary-500 focus-within:bg-white focus-within:shadow-inputFocus',
                  )}
                >
                  <select
                    id="pf-district"
                    className="h-full w-full bg-transparent text-xs font-semibold text-portal-ink outline-none"
                    {...register('district')}
                  >
                    {DISTRICTS.map((district) => (
                      <option key={district} value={district}>
                        {district} Section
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
              <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-portal-ink">
                <label htmlFor="pf-phone">
                  Mobile Phone Number<span className="ml-0.5 text-danger-500">*</span>
                </label>
              </div>
              <div
                className={cn(
                  'flex h-12 items-center gap-2.5 rounded-xl border px-3.5 transition-all',
                  errors.phone
                    ? 'border-danger-300 bg-danger-50'
                    : 'border-portal-line bg-portal-input focus-within:border-primary-500 focus-within:bg-white focus-within:shadow-inputFocus',
                )}
              >
                <span className="rounded-md border border-portal-line bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-portal-subtext dark:bg-portal-surface">
                  LK +94
                </span>
                <input
                  id="pf-phone"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="e.g. 771234567"
                  className="h-full w-full bg-transparent text-xs font-semibold text-portal-ink outline-none placeholder:text-portal-muted"
                  {...register('phone', {
                    onChange: (event) => {
                      const digits = event.target.value.replace(/\D/g, '').slice(0, 9);
                      setValue('phone', digits, { shouldValidate: Boolean(errors.phone) });
                    },
                  })}
                />
                <Phone className="h-4 w-4 shrink-0 text-portal-muted" strokeWidth={1.8} />
              </div>
              {errors.phone ? (
                <p className="mt-1.5 text-[10.5px] text-danger-600" role="alert">
                  {errors.phone.message}
                </p>
              ) : (
                <p className="mt-1 text-[10px] text-portal-muted">
                  9 digits without leading 0 (SMS notifications &amp; dispatch).
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-portal-line pt-6">
            <p className="text-[11px] font-medium text-portal-muted">
              Field inputs marked with (*) are mandatory
            </p>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setValue('fullName', user.fullName);
                  setValue('phone', user.phone ?? '');
                }}
                className="rounded-xl bg-danger-500 px-5 py-2.5 text-xs font-bold text-white shadow-logout transition-all hover:bg-danger-600 active:scale-[0.98]"
              >
                Discard Changes
              </button>
              <button
                type="submit"
                disabled={pending}
                className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-6 py-2.5 text-xs font-bold text-white shadow-glow transition-all hover:bg-primary-700 active:scale-[0.98] disabled:cursor-wait disabled:opacity-60"
              >
                {pending ? (
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                ) : (
                  <BadgeCheck className="h-4 w-4" strokeWidth={2.2} />
                )}
                Save Profile Changes
              </button>
            </div>
          </div>
        </form>
      </section>

      <ConfirmModal
        open={uploadOpen}
        title="Update profile picture?"
        variant="primary"
        confirmLabel="Confirm & Upload"
        loading={avatarBusy}
        dismissible={!avatarBusy}
        onClose={cancelUpload}
        onConfirm={confirmUpload}
        message={
          <div className="flex items-center gap-4">
            <div className="flex shrink-0 items-center gap-2">
              <div className="text-center">
                <Avatar name={user.fullName} url={avatarUrl} size={64} />
                <p className="mt-1 text-[8.5px] font-bold uppercase tracking-wider text-portal-muted">
                  Current
                </p>
              </div>
              <span className="text-portal-muted">→</span>
              <div className="text-center">
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt="Selected avatar preview"
                    className="h-16 w-16 rounded-full border border-portal-line object-cover"
                  />
                ) : (
                  <Avatar name={user.fullName} url={null} size={64} />
                )}
                <p className="mt-1 text-[8.5px] font-bold uppercase tracking-wider text-primary-600">
                  New
                </p>
              </div>
            </div>
            <div className="min-w-0">
              <p className="truncate text-[12px] font-semibold text-portal-ink">
                {pendingFile?.name}
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-portal-muted">{fileSize}</p>
              <p className="mt-2 text-[10.5px] leading-relaxed text-neutral-500">
                This replaces your current profile picture across the portal.
              </p>
            </div>
          </div>
        }
      />

      <ConfirmModal
        open={removeOpen}
        title="Remove profile picture?"
        message="Your initials will be shown instead. You can upload a new picture at any time."
        confirmLabel="Yes, Remove"
        variant="danger"
        loading={avatarBusy}
        dismissible={!avatarBusy}
        onClose={() => setRemoveOpen(false)}
        onConfirm={confirmRemove}
      />
    </div>
  );
}

function SecurityTab({ onUpdated }: { onUpdated: (value: string | null | undefined) => void }) {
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
      if (result.updatedAt !== undefined) onUpdated(result.updatedAt);
      toast.success('Password updated. Use the new password at your next sign-in.');
      reset();
    });
  }

  return (
    <section className="card-modern p-6 sm:p-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-bold text-portal-ink">
            Change Account Password
          </h2>
          <p className="mt-1 max-w-[520px] text-xs leading-relaxed text-portal-subtext">
            Ensure your password uses at least 10 characters with numbers, special characters and
            mixed casing for government archival compliance.
          </p>
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 dark:bg-primary-950/40 dark:text-primary-300">
          <KeyRound className="h-5 w-5" strokeWidth={2} />
        </div>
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

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-portal-line pt-6">
          <p className="text-[11px] font-medium text-portal-muted">
            Password changes are logged in the SPID security audit trail.
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="h-10 rounded-xl border border-portal-line bg-white px-4 text-xs font-semibold text-portal-subtext transition-colors hover:bg-neutral-100 dark:bg-portal-surface"
            >
              Clear Fields
            </button>
            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary-600 px-5 text-xs font-bold text-white shadow-glow transition-all hover:bg-primary-700 active:scale-[0.98] disabled:cursor-wait disabled:opacity-60"
            >
              {pending ? (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              ) : (
                <ShieldCheck className="h-4 w-4" strokeWidth={2} />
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
