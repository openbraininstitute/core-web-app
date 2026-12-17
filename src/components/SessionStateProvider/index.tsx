'use client';

import { type ReactNode, Suspense } from 'react';

import useSessionState from '@/hooks/session';

function SessionState() {
  useSessionState();
  return null;
}

/** Keeps the session state in sync; a leaf in its own boundary, so its `usePathname()` does not hold the page out of the static shell. */
export default function SessionStateProvider({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <SessionState />
      </Suspense>
      {children}
    </>
  );
}
