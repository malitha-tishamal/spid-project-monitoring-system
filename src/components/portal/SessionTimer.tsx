'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Clock3, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '@/components/ui/Modal';
import { expireSession, reauthenticate, signOut } from '@/lib/auth/actions';
import { messages } from '@/lib/messages';

const SESSION_SECONDS = 60 * 60;
const WARNING_SECONDS = 5 * 60;

function clock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

type SessionTimerProps = {
  expiresAt: number;
};

export function SessionTimer({ expiresAt }: SessionTimerProps) {
  const router = useRouter();
  const [activeExpiry, setActiveExpiry] = useState(expiresAt);
  const [now, setNow] = useState<number | null>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const expiredRef = useRef(false);

  useEffect(() => {
    setActiveExpiry(expiresAt);
    expiredRef.current = false;
  }, [expiresAt]);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const remaining =
    now === null ? null : Math.max(0, Math.floor((activeExpiry - now) / 1000));
  const warning = remaining !== null && remaining > 0 && remaining <= WARNING_SECONDS;

  useEffect(() => {
    if (remaining === null || remaining > 0 || expiredRef.current || pending) return;
    expiredRef.current = true;
    void expireSession('expired');
  }, [remaining, pending]);

  function extend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await reauthenticate({ password });
      if (result.error) {
        if (result.error === messages.sessionExpired) {
          setError(result.error);
          await expireSession('expired');
          return;
        }
        setError(result.error);
        toast.error(result.error, { duration: 7000 });
        return;
      }
      setPassword('');
      setActiveExpiry(Date.now() + SESSION_SECONDS * 1000);
      setNow(Date.now());
      expiredRef.current = false;
      toast.success(messages.sessionExtended);
      router.refresh();
    });
  }

  return (
    <Modal
      open={warning}
      title="Session expiring"
      description="For security, portal sessions end after one hour. Re-enter your password to keep working."
      dismissible={false}
      onClose={() => undefined}
      footer={
        <>
          <button
            type="button"
            onClick={() => void signOut()}
            className="h-8 rounded-lg border border-danger-200 bg-white px-3 text-[11px] text-danger-700 transition-colors hover:border-danger-400 hover:bg-danger-50"
          >
            Sign out now
          </button>
          <button
            type="submit"
            form="reauth-form"
            disabled={pending || password.length === 0}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary-700 px-3 text-[11px] font-medium text-white transition-colors hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? (
              <span className="h-3 w-3 animate-spin rounded-full border border-white/40 border-t-white" />
            ) : null}
            Extend session
          </button>
        </>
      }
    >
      <div className="space-y-3.5">
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 dark:border-amber-500/30 dark:bg-amber-500/10">
          <Clock3 className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" strokeWidth={1.9} />
          <div className="min-w-0">
            <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-amber-700 dark:text-amber-400">
              Time remaining
            </p>
            <p className="mt-0.5 font-mono text-[22px] leading-none text-portal-ink">
              {clock(remaining ?? 0)}
            </p>
          </div>
          <p className="ml-auto max-w-[170px] text-right text-[9.5px] leading-snug text-neutral-500">
            Unsaved work will be lost when the session ends.
          </p>
        </div>

        <form id="reauth-form" onSubmit={extend} className="space-y-2">
          <label className="block">
            <span className="field-label">Official password</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              autoFocus
              className="mt-1.5 h-9 w-full rounded-lg border border-portal-line bg-portal-input px-2.5 text-[11.5px] text-portal-ink outline-none transition-colors focus:border-primary-400 focus:bg-white dark:focus:bg-portal-surface"
              placeholder="Re-enter your password"
            />
          </label>

          {error ? (
            <p
              role="alert"
              className="flex items-start gap-1.5 rounded-lg border border-danger-200 bg-danger-50 px-2.5 py-2 text-[10px] leading-snug text-danger-700"
            >
              <ShieldAlert className="mt-px h-3 w-3 shrink-0" strokeWidth={2} />
              {error}
            </p>
          ) : null}
        </form>
      </div>
    </Modal>
  );
}
