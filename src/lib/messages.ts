/**
 * Central catalogue for every user-facing authentication message. Keeping
 * the copy here lets Sinhala and Tamil translations be added without touching
 * the actions or components.
 */
export const messages = {
  loginSuccess: (name: string) => `Welcome back, ${name}.`,
  invalidCredentials: 'Incorrect email or password.',
  attemptsRemaining: (attempts: number) =>
    `Incorrect email or password. ${attempts} ${
      attempts === 1 ? 'attempt' : 'attempts'
    } remaining before the account is blocked.`,
  accountBlocked:
    'This account has been blocked. Contact the Provincial Director\u2019s Office.',
  accountBlockedAfterAttempts:
    'This account has been blocked. Contact the Provincial Director\u2019s Office.',
  accountPending:
    'Your account is awaiting approval by the Provincial Director\u2019s Office.',
  accountInactive:
    'This account is no longer active. Contact the Provincial Director\u2019s Office.',
  accountNoRole:
    'No portal role is assigned to this account. Contact the Provincial Director\u2019s Office.',
  sessionExpired: 'Your session expired. Please sign in again.',
  idleTimeout: 'You were signed out due to inactivity.',
  sessionWarning: 'Your session expires in 5 minutes.',
  sessionExtended: 'Session extended for another hour.',
  signOutEverywhere: 'Signed out of every device.',
  signedOut: 'You have been signed out.',
  registerSuccess:
    "Request submitted. You'll get access once the Provincial Director approves it.",
  registeredExists: 'This email is already registered.',
  registeredApprovalNote:
    'Every request is reviewed by the Provincial Director before first sign-in.',
  emailVerificationSent: 'Verification email sent. Check your official inbox.',
  emailVerified: 'Email verified. Your request is with the Provincial Director.',
  resetSent: 'If this email is registered, a reset link has been sent.',
  resetSuccess: 'Password updated. Please sign in.',
  resetInvalid: 'This reset link is invalid or has expired.',
  permissionDenied: "You don't have permission to access that page.",
  networkError: 'Something went wrong. Please try again.',
  userApproved: 'User approved.',
  userRejected: 'User rejected.',
  userUnblocked: 'User unblocked.',
  roleUpdated: 'Role updated.',
  userDeactivated: 'User deactivated.',
  userReactivated: 'Account reactivated.',
  resetEmailSent: 'Reset email sent.',
  actionFailed: 'Action failed. Please try again.',
  accountCreated: 'User account created.',
  validationFailed: 'Check the highlighted fields and try again.',
} as const;

export type MessageKey = keyof typeof messages;
