'use client';

import { useEffect, useState } from 'react';
import { initials } from '@/lib/utils';
import { cn } from '@/lib/utils';

type AvatarProps = {
  name: string;
  url?: string | null;
  size?: number;
  className?: string;
};

export function Avatar({ name, url, size = 36, className }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  const style = { width: size, height: size, minWidth: size, minHeight: size };

  if (url && !failed) {
    return (
      <span
        className={cn(
          'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-portal-line relative bg-portal-canvas',
          className,
        )}
        style={style}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={name}
          className="h-full w-full object-cover rounded-full"
          onError={() => setFailed(true)}
        />
      </span>
    );
  }
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-tertiary-500 font-mono font-semibold text-white select-none',
        className,
      )}
      style={{ ...style, fontSize: Math.max(9, size * 0.32) }}
    >
      {initials(name)}
    </span>
  );
}
