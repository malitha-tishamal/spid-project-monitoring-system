import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/AuthShell';
import { ForgotPasswordForm } from '@/components/auth/ForgotPasswordForm';

export const metadata: Metadata = {
  title: 'Account Recovery',
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell header="Account Recovery">
      <ForgotPasswordForm />
    </AuthShell>
  );
}
