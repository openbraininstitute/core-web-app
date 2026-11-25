'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { MORPHOLOGY_LOCATIONS_CONFIG_KEY } from '@/features/scan-config/components/model-preview/morphology-locations-block';

import type { LocationFocus } from '@/features/circuit-viewer/morphologies/types';

/**
 * Which blocks the viewer has framed already. A block is settled (`true`) once it was there when the viewer opened or
 * has been framed once, and waiting (`false`) from the moment it is added until it first has markers to frame.
 */
export type AutoFrameState = ReadonlyMap<string, boolean>;

/** The state for a viewer that opens with `entries`: all settled, so a saved config is not framed on opening. */
export function initialAutoFrame(entries: readonly string[]): AutoFrameState {
  return new Map(entries.map((entry) => [entry, true]));
}

/**
 * The state after the blocks became `entries`, and the blocks to frame now: those added since the viewer opened that
 * are in `located`, the blocks with markers drawn (a hidden block has none). Each is framed once, whatever happens to
 * it later. A block that is removed as another is added in the same step is a rename, and keeps its state. Returns
 * `state` itself when nothing changed.
 */
export function stepAutoFrame(
  state: AutoFrameState,
  entries: readonly string[],
  located: ReadonlySet<string>
): { state: AutoFrameState; frame: string[] } {
  const present = new Set(entries);
  const removed = [...state.keys()].filter((entry) => !present.has(entry));
  const added = entries.filter((entry) => !state.has(entry));
  const next = new Map<string, boolean>();
  for (const entry of entries) next.set(entry, state.get(entry) ?? false);
  if (removed.length === 1 && added.length === 1)
    next.set(added[0], state.get(removed[0]) ?? false);
  const frame: string[] = [];
  for (const [entry, settled] of next) {
    if (settled || !located.has(entry)) continue;
    frame.push(entry);
    next.set(entry, true);
  }
  const same = next.size === state.size && [...next].every(([entry, v]) => state.get(entry) === v);
  return { state: same ? state : next, frame };
}

/** The indices of the markers that belong to any of `entries`. */
export function indicesOfEntries(
  markerEntries: readonly string[],
  entries: ReadonlySet<string>
): number[] {
  return markerEntries.flatMap((entry, index) => (entries.has(entry) ? [index] : []));
}

/**
 * The request that frames markers in the view (`ViewLocations.focus`), made for a block by `focusEntry` (the legend's
 * button) and, once, for each block added while the viewer is open, as soon as it has markers drawn.
 *
 * `entries` are all the blocks of the config and `markerEntries` the block of each marker, hidden blocks having none.
 */
export function useLocationFocus(
  entries: readonly string[],
  markerEntries: readonly string[],
  form: {
    /** Opens a block in the configuration form; absent where the viewer has no such form. */
    onOpenBlock?: (rootElement: string, entry: string) => void;
    /** The morphology-locations block the form has open, if any. */
    openEntry?: string;
  } = {}
): {
  focus: LocationFocus | undefined;
  focusEntry: (entry: string) => void;
  /** The legend's button: opens the block in the form unless it is open already, then frames it. */
  showEntry: (entry: string) => void;
  /** The blocks with markers in the view. */
  located: ReadonlySet<string>;
} {
  const [focus, setFocus] = useState<LocationFocus>();
  const state = useRef<AutoFrameState | null>(null);
  if (state.current === null) state.current = initialAutoFrame(entries);
  const located = useMemo(() => new Set(markerEntries), [markerEntries]);
  useEffect(() => {
    if (state.current === null) return;
    const step = stepAutoFrame(state.current, entries, located);
    state.current = step.state;
    if (step.frame.length > 0) {
      setFocus({ indices: indicesOfEntries(markerEntries, new Set(step.frame)) });
    }
  }, [entries, located, markerEntries]);
  const focusEntry = useCallback(
    (entry: string) => setFocus({ indices: indicesOfEntries(markerEntries, new Set([entry])) }),
    [markerEntries]
  );
  const { onOpenBlock, openEntry } = form;
  const showEntry = useCallback(
    (entry: string) => {
      if (onOpenBlock && entry !== openEntry) onOpenBlock(MORPHOLOGY_LOCATIONS_CONFIG_KEY, entry);
      focusEntry(entry);
    },
    [onOpenBlock, openEntry, focusEntry]
  );
  return { focus, focusEntry, showEntry, located };
}
