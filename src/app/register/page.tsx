import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/AuthShell';
import { RegisterForm } from '@/components/auth/RegisterForm';

export const metadata: Metadata = {
  title: 'Staff Registration',
};

export default function RegisterPage() {
  return (
    <AuthShell
      header="Staff Registration"
      subheader="Create an official account to manage irrigation projects and assets."
    >
      <RegisterForm />
    </AuthShell>
  );
}
