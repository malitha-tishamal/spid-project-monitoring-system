import type { Metadata, Viewport } from 'next';
import { Suspense, type ReactNode } from 'react';
import { AuthToasts } from '@/components/auth/AuthToasts';
import { Toaster } from '@/components/ui/Toaster';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'SPID Project Monitoring & File Management System',
    template: '%s | SPID',
  },
  description:
    'Southern Provincial Irrigation Department project monitoring, archival records, and digital asset management platform.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f7fe' },
    { media: '(prefers-color-scheme: dark)', color: '#0b1437' },
  ],
};

const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('spid-theme');if(t==='dark'){document.documentElement.classList.add('dark');}}catch(e){}if(typeof window!=='undefined'){window.addEventListener('error',function(e){if(e&&!e.error&&e.target&&e.target!==window){e.stopImmediatePropagation();}},true);}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className="font-sans"
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link rel="icon" href="/favicon.ico?v=2" sizes="any" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=2" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png?v=2" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2" />
        <link rel="manifest" href="/site.webmanifest?v=2" />
      </head>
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
