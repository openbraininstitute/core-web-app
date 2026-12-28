'use client';

import { createContext } from 'react';

import type { TGridKeeper, TMatrixKeeper } from '@/features/circuit-nodes/types';

/** The nodes table kept by the `NodesTableKeeper` above, or null when there is none. */
export const GridKeeperContext = createContext<TGridKeeper | null>(null);
/** The connectivity matrix kept by the `TableMatrixKeeper` above, or null when there is none. */
export const MatrixKeeperContext = createContext<TMatrixKeeper | null>(null);
