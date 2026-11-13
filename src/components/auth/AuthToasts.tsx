'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { messages } from '@/lib/messages';

const REASON_MESSAGES: Record<string, string> = {
  'signed-out': messages.signedOut,
  expired: messages.sessionExpired,
  idle: messages.idleTimeout,
  pending: messages.accountPending,
};

const SUCCESS_MESSAGES: Record<string, string> = {
  'password-updated': messages.resetSuccess,
  registered: messages.registerSuccess,
  verified: messages.emailVerified,
};

const ERROR_MESSAGES: Record<string, string> = {
  blocked: messages.accountBlockedAfterAttempts,
  inactive: messages.accountInactive,
  'no-role': messages.accountNoRole,
  denied: messages.permissionDenied,
};

/**
 * Reads server redirect params, displays the matching toast once and then
 * removes the params so a refresh does not replay the notification.
 */
export function AuthToasts() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const shown = useRef<string | null>(null);

  useEffect(() => {
    const reason = searchParams.get('reason');
    const success = searchParams.get('success');
    const error = searchParams.get('error');
    const key = reason ?? success ?? error;
    if (!key) return;

    const token = `${reason ? 'reason' : success ? 'success' : 'error'}:${key}`;
    if (shown.current === token) return;
    shown.current = token;

    if (reason && REASON_MESSAGES[reason]) {
      toast.info(REASON_MESSAGES[reason]);
    } else if (success && SUCCESS_MESSAGES[success]) {
      toast.success(SUCCESS_MESSAGES[success]);
    } else if (error && ERROR_MESSAGES[error]) {
      toast.error(ERROR_MESSAGES[error], { duration: 7000 });
    } else {
      return;
    }

    const next = new URLSearchParams(searchParams.toString());
    next.delete('reason');
    next.delete('success');
    next.delete('error');
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [pathname, router, searchParams]);

  return null;
}
