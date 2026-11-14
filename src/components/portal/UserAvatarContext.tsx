'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

type UserAvatarContextValue = {
  avatarUrl: string | null;
  setAvatarUrl: (url: string | null) => void;
};

const UserAvatarContext = createContext<UserAvatarContextValue | null>(null);

export function UserAvatarProvider({
  initialUrl,
  children,
}: {
  initialUrl?: string | null;
  children: ReactNode;
}) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialUrl ?? null);
  return (
    <UserAvatarContext.Provider value={{ avatarUrl, setAvatarUrl }}>
      {children}
    </UserAvatarContext.Provider>
  );
}

export function useUserAvatar(): UserAvatarContextValue | null {
  return useContext(UserAvatarContext);
}
