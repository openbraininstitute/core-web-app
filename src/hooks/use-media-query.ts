import { useCallback, useSyncExternalStore } from 'react';

/** Whether `query` matches; `defaultState` on the server and during hydration, the real value after. */
export function useMediaQuery(query: string, defaultState = false) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    [query]
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => defaultState
  );
}
