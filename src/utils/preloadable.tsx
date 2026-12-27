'use client';

import dynamic from 'next/dynamic';
import { type ComponentType, useState, useSyncExternalStore } from 'react';

export function preloadable<P extends object>(load: () => Promise<ComponentType<P>>) {
  const Deferred = dynamic<P>(load, { ssr: false });
  const listeners = new Set<() => void>();
  let loaded: ComponentType<P> | undefined;

  function Preloadable(props: P) {
    const [Component] = useState(() => loaded ?? Deferred);
    return <Component {...props} />;
  }

  async function preload() {
    loaded ??= await load().catch(() => undefined);
    for (const listener of listeners) listener();
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    void preload();
    return () => {
      listeners.delete(listener);
    };
  }

  /** Loads the component and tells when it is there: then it draws at once. */
  function useIsLoaded() {
    return useSyncExternalStore(
      subscribe,
      () => loaded !== undefined,
      () => false
    );
  }

  return { Component: Preloadable, preload, useIsLoaded };
}
