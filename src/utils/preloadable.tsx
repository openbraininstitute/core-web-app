/**
 * @file Takes a heavy component out of the page, and loads it when you say so.
 *
 * Think of a dialog that most people never open. Its code should not slow down the page. With this
 * helper the code stays in its own file, and you pick the moment to load it: for example when the
 * mouse is on the button. Then the dialog opens at once, with no spinner.
 *
 * Next.js has `dynamic` for this too, but `dynamic` starts to load only when the component is
 * drawn, so the user waits a bit.
 *
 * @example
 * const dialog = preloadable(() => import('./dialog').then((m) => m.Dialog));
 *
 * <button type="button" onPointerEnter={dialog.preload} onClick={open}>Open</button>
 * {isOpen && <dialog.Component onClose={close} />}
 */

'use client';

import dynamic from 'next/dynamic';
import { type ComponentType, useState, useSyncExternalStore } from 'react';

/**
 * Puts a component in a file of its own that a page can load before it draws the component.
 *
 * - `Component` draws in the browser only and loads its file on first use. After `preload` it draws
 *   at once, with no loading state.
 * - `preload` loads the file ahead: on hover, on focus or after mount. It never rejects: after a
 *   failed load, the next call or the component itself tries again.
 * - `useIsLoaded` starts the load and turns true once the file is in, for a page that shows a
 *   placeholder of its own until then.
 *
 * @param load - imports the component. Keep the `import()` inside, or it is not split.
 */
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

  function useIsLoaded() {
    return useSyncExternalStore(
      subscribe,
      () => loaded !== undefined,
      () => false
    );
  }

  return { Component: Preloadable, preload, useIsLoaded };
}
