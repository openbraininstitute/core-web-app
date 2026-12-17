'use client';

import { createContext, use, useContext } from 'react';

import { isServer } from '@/config';

import type { FeatureFlags } from './flags';

type TFlagsSource = FeatureFlags | Promise<FeatureFlags>;

const FlagsContext = createContext<TFlagsSource | null>(null);

/** A promise of flags keeps the server render from waiting: only the components that read a flag wait; in the browser hydration waits here once. */
export function FlagsProvider({
  children,
  flags,
}: {
  children: React.ReactNode;
  flags: TFlagsSource;
}) {
  if (!isServer && flags instanceof Promise) use(flags);
  return <FlagsContext value={flags}>{children}</FlagsContext>;
}

function useFlagsSource(): TFlagsSource {
  const flags = useContext(FlagsContext);
  if (!flags) throw new Error('useFlags must be used within FlagsProvider');
  return flags;
}

export function useFlags(): FeatureFlags {
  const flags = useFlagsSource();
  return flags instanceof Promise ? use(flags) : flags;
}

export function useFlag<K extends keyof FeatureFlags>(key: K): FeatureFlags[K] {
  return useFlags()[key];
}

/** For a flag that changes behaviour but not the server markup: `undefined` on the server, so the caller does not wait. */
export function useClientFlag<K extends keyof FeatureFlags>(key: K): FeatureFlags[K] | undefined {
  const flags = useFlagsSource();
  if (isServer) return undefined;
  return (flags instanceof Promise ? use(flags) : flags)[key];
}
