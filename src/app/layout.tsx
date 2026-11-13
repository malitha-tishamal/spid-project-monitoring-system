import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans, JetBrains_Mono, Space_Grotesk } from 'next/font/google';
import { Suspense, type ReactNode } from 'react';
import { AuthToasts } from '@/components/auth/AuthToasts';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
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
    default: 'SPID Progress Management System',
    template: '%s | SPID Progress Management System',
  },
  description:
    'Centralized irrigation project monitoring and digital asset management platform of the Southern Provincial Irrigation Department, Sri Lanka.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f7fd' },
    { media: '(prefers-color-scheme: dark)', color: '#070b16' },
  ],
};

const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('spid-theme');if(t==='dark'){document.documentElement.classList.add('dark');}}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${heading.variable} ${body.variable} ${mono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {children}
        <Suspense fallback={null}>
          <AuthToasts />
        </Suspense>
        <Toaster />
        <ThemeToggle />
      </body>
    </html>
  );
}
