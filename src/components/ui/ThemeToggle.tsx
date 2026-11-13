'use client';

import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

const STORAGE_KEY = 'spid-theme';

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
    setMounted(true);
  }, []);

  function toggle() {
    const next = !dark;
    document.documentElement.classList.toggle('dark', next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? 'dark' : 'light');
    } catch {
      // Storage may be unavailable; the class still applies for this page.
    }
    setDark(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={dark}
      className="fixed bottom-5 right-5 z-[60] flex h-12 w-12 items-center justify-center rounded-full bg-primary-600 text-white shadow-glow transition-transform hover:scale-105 hover:bg-primary-700 focus-visible:outline-offset-4 sm:bottom-6 sm:right-6"
    >
      {mounted && dark ? (
        <Sun className="h-5 w-5" strokeWidth={1.9} />
      ) : (
        <Moon className="h-5 w-5" strokeWidth={1.9} />
      )}
    </button>
  );
}
