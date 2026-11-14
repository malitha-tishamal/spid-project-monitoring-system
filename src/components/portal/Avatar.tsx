'use client';

import Image from 'next/image';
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
  const style = { width: size, height: size };

  if (url && !failed) {
    return (
      <span
        className={cn(
          'relative shrink-0 overflow-hidden rounded-full border border-portal-line',
          className,
        )}
        style={style}
      >
        <Image
          src={url}
          alt=""
          fill
          sizes={`${size}px`}
          className="object-cover"
          unoptimized
          onError={() => setFailed(true)}
        />
      </span>
    );
  }
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-tertiary-500 font-mono font-semibold text-white',
        className,
      )}
      style={{ ...style, fontSize: Math.max(9, size * 0.32) }}
    >
      {initials(name)}
    </span>
  );
}
