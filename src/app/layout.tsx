import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans, JetBrains_Mono, Space_Grotesk } from 'next/font/google';
import { Suspense, type ReactNode } from 'react';
import { AuthToasts } from '@/components/auth/AuthToasts';
import { Toaster } from '@/components/ui/Toaster';
import './globals.css';

const heading = Space_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-heading',
  display: 'swap',
});

const body = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  variable: '--font-body',
  display: 'swap',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'SPIPMS | Southern Provincial Irrigation Department',
    template: '%s | SPIPMS',
  },
  description:
    'Centralized Irrigation Project Monitoring & Digital Asset Management Platform of the Southern Provincial Irrigation Department, Sri Lanka.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#003366',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable} ${mono.variable}`}>
      <body>
        {children}
        <Suspense fallback={null}>
          <AuthToasts />
        </Suspense>
        <Toaster />
      </body>
    </html>
  );
}
