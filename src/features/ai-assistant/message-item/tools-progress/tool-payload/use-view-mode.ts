/**
 * Global view-mode state (Display / Raw).
 * Always defaults to 'display'. No persistence.
 */
import { useCallback, useSyncExternalStore } from 'react';

export const PayloadViewMode = {
  Display: 'display',
  Raw: 'raw',
} as const;
export type TPayloadViewMode = (typeof PayloadViewMode)[keyof typeof PayloadViewMode];

let currentMode: TPayloadViewMode = PayloadViewMode.Display;
const listeners = new Set<() => void>();

function getSnapshot(): TPayloadViewMode {
  return currentMode;
}

function getServerSnapshot(): TPayloadViewMode {
  return PayloadViewMode.Display;
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function setMode(mode: TPayloadViewMode): void {
  currentMode = mode;
  for (const cb of listeners) cb();
}

export function useViewMode(): [TPayloadViewMode, (mode: TPayloadViewMode) => void] {
  const mode = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const setter = useCallback((m: TPayloadViewMode) => setMode(m), []);
  return [mode, setter];
}
