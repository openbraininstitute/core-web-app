'use client';

import dynamic from 'next/dynamic';
import { type ComponentType, useState } from 'react';

export function preloadable<P extends object>(load: () => Promise<ComponentType<P>>) {
  const Deferred = dynamic<P>(load, { ssr: false });
  let loaded: ComponentType<P> | undefined;

  function Preloadable(props: P) {
    const [Component] = useState(() => loaded ?? Deferred);
    return <Component {...props} />;
  }

  async function preload() {
    loaded ??= await load().catch(() => undefined);
  }

  return { Component: Preloadable, preload };
}
