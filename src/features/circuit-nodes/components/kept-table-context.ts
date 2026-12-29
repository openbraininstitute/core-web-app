/**
 * @file How the views of a circuit find the table they share.
 *
 * We build one table and move it from view to view (see `kept-table.tsx`). These two contexts tell
 * a view where that table is: one for the list of cells, one for the connectivity matrix. Both are
 * null on a page that shares no table.
 *
 * @example
 * const keeper = useContext(GridKeeperContext);
 * const hasTable = keeper?.session != null; // true once a view has shown the table
 */

'use client';

import { createContext } from 'react';

import type { TGridKeeper, TMatrixKeeper } from '@/features/circuit-nodes/types';

/** The nodes table kept by the `NodesTableKeeper` above, or null when there is none. */
export const GridKeeperContext = createContext<TGridKeeper | null>(null);
/** The connectivity matrix kept by the `TableMatrixKeeper` above, or null when there is none. */
export const MatrixKeeperContext = createContext<TMatrixKeeper | null>(null);
