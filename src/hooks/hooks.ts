'use client';

import debounce from 'es-toolkit/compat/debounce';
import { useAtomValue } from 'jotai';
import { unwrap } from 'jotai/utils';
import { usePathname } from 'next/navigation';
import { type DependencyList, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import sessionAtom from '@/state/session';
import { createLoadableAtom, LoadableState } from '@/utils/jotai-loadable';

import type { Atom } from 'jotai/vanilla';
import type { Loadable } from 'jotai/vanilla/utils/loadable';

export function usePrevious<T>(value: T) {
  // The ref object is a generic container whose current property is mutable ...
  // ... and can hold any value, similar to an instance property on a class
  const ref = useRef<T>(undefined);
  // Store current value in ref
  useEffect(() => {
    ref.current = value;
  }, [value]); // Only re-run if value changes
  // Return previous value (happens before update in useEffect above)
  return ref.current;
}

export function useLoadable<T, DT = T>(loadableAtom: Atom<Loadable<Promise<T>>>, defaultValue: DT) {
  const loadableValue = useAtomValue(loadableAtom);
  const [state, setState] = useState<T | DT>(defaultValue);

  useEffect(() => {
    if (loadableValue.state !== LoadableState.HasData || !loadableValue.data) return;

    setState(loadableValue.data);
  }, [loadableValue]);

  return state;
}

export function useSessionAtomValue() {
  return useAtomValue(sessionAtom);
}

export function useUnwrappedValue<T>(atom: Atom<T>) {
  return useAtomValue(unwrap(atom));
}

/**
  Returns the last truthy value from a Jotai atom, persisting it even when the atom's
  current value becomes falsy. Useful for maintaining the last valid state.

  @param atom - The Jotai atom to track
  @returns The last truthy value from the atom
*/
export function useLastTruthyValue<T>(atom: Atom<T>) {
  const unwrappedAtom = useMemo(() => unwrap(atom), [atom]);
  const currentValue = useAtomValue(unwrappedAtom);
  const [lastTruthyValue, setLastTruthyValue] = useState(currentValue);

  useEffect(() => {
    if (!currentValue || Object.is(currentValue, lastTruthyValue)) return;

    setLastTruthyValue(currentValue);
  }, [currentValue, lastTruthyValue]);

  return lastTruthyValue;
}

export function useLoadableValue<T>(atom: Atom<T>) {
  const loadableAtom = useMemo(() => createLoadableAtom(atom), [atom]);
  return useAtomValue(loadableAtom);
}

/**
 * Debounces a value, publishing it only once it has held still for `delayMs`.
 *
 * @param value - Value to debounce
 * @param delayMs - Quiet period before the value is published
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

export function useEnsuredPath() {
  const path = usePathname();
  if (!path) throw new Error('Invalid pathname');
  return path;
}

type Function = (...args: any) => any;
type RestParameters<T> = T extends (first: any, ...rest: infer R) => any ? R : never;
type DebounceParams = RestParameters<typeof debounce>;

/**
  Creates a debounced callback that delays invoking func until after
  wait milliseconds have elapsed since the last time the debounced function was invoked.

  The callback will be memoized so that it only changes if one of the deps has changed.

  @param func The function to debounce.
  @param deps The dependency array.
  @param wait The number of milliseconds to delay.
  @param options The options object. (See es-toolkit.debounce docs).

  @returns - The memoized, debounced version of the callback.
*/
export function useDebouncedCallback<T extends Function>(
  func: T,
  deps: DependencyList,
  ...params: DebounceParams
) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: dependency list is provided by caller
  return useCallback(debounce(func, ...params), deps);
}
