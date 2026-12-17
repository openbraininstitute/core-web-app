'use client';

import { type SessionContextValue, SessionProvider, useSession } from 'next-auth/react';
import { createContext, type ReactNode, use, useContext } from 'react';

import { isServer } from '@/config';

import type { SessionOrNull } from '@/hooks/session';

const SessionPromise = createContext<Promise<SessionOrNull> | null>(null);

/**
 * next-auth's provider fed by the session the layout streams: in the browser hydration waits here
 * once, so next-auth starts with it and never fetches `/api/auth/session` on load.
 */
export function AuthSessionProvider({
  session,
  children,
}: {
  session: Promise<SessionOrNull>;
  children: ReactNode;
}) {
  return (
    <SessionPromise value={session}>
      <SessionProvider session={isServer ? undefined : use(session)} refetchInterval={2 * 60}>
        {children}
      </SessionProvider>
    </SessionPromise>
  );
}

/** next-auth's `useSession`; on the server it waits for the streamed session, so only its caller leaves the static shell. */
export function useAuthSession(): SessionContextValue {
  const live = useSession();
  const promise = useContext(SessionPromise);
  if (!isServer || !promise) return live;
  const data = use(promise);
  return data
    ? { data, status: 'authenticated', update: live.update }
    : { data, status: 'unauthenticated', update: live.update };
}
