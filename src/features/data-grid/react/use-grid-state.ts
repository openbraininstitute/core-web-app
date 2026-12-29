import { useCallback, useLayoutEffect, useSyncExternalStore } from 'react';

import type { GridController, IGridState } from '@/features/data-grid/core';

/** Subscribe a React component to the headless grid store. */
export function useGridState<Row>(controller: GridController<Row>): IGridState {
  return useSyncExternalStore(
    controller.store.subscribe,
    controller.store.getSnapshot,
    controller.getServerSnapshot
  );
}

/**
 * Subscribe to ONE slice of the grid store. Unlike {@link useGridState}, a component
 * using this re-renders only when the selected value changes, so a large host can read
 * a single field without waking on every selection/expansion/layout dispatch.
 *
 * `select` must return a primitive (or a stable reference): the subscription bails out
 * on `Object.is`.
 */
export function useGridStateSlice<Row, T>(
  controller: GridController<Row>,
  select: (state: IGridState) => T
): T {
  const read = useCallback(() => select(controller.store.getSnapshot()), [controller, select]);
  const readOnServer = useCallback(
    () => select(controller.getServerSnapshot()),
    [controller, select]
  );
  return useSyncExternalStore(controller.store.subscribe, read, readOnServer);
}

/**
 * Persist the store while the host is shown. A layout effect: a page that Next.js Cache
 * Components kept hidden re-runs its passive effects children first, and `DataGrid`'s
 * picker sync must run against the store that `connect()` reloads, not the stale one.
 */
export function useConnectedController<Row>(controller: GridController<Row>): void {
  useLayoutEffect(() => controller.connect(), [controller]);
}
