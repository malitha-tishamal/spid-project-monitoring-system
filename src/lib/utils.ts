import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function initials(name: string): string {
  const parts = name
    .replace(/[^A-Za-z\s.]/g, '')
    .split(/\s+/)
    .filter(Boolean);

  const letters = parts
    .slice(0, 2)
    .map((part) => part.replace(/\./g, '')[0] ?? '')
    .join('')
    .toUpperCase();

  return letters || 'SP';
}
