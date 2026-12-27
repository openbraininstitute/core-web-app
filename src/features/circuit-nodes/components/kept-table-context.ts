'use client';

import { createContext } from 'react';

import type { ComponentProps } from 'react';
import type { NodesGrid } from '@/features/circuit-nodes/components/nodes-grid';
import type { TKeptMatrixProps } from '@/features/circuit-nodes/connectivity/table-matrix';

/** A view's grid: everything but the columns on show, which the grid keeps across views. */
export type TKeptGridProps = Omit<
  ComponentProps<typeof NodesGrid>,
  'visibleColumns' | 'onVisibleColumnsChange'
>;

export type TGridKeeper = {
  /** The box the kept grid is drawn in, moved into whichever view gives it room. */
  node: HTMLDivElement;
  /** The nodes session the kept grid reads, once a view has shown one. */
  session: string | null;
  show: (session: string, props: TKeptGridProps) => void;
};

export type TMatrixKeeper = {
  /** The box the kept matrix is drawn in, moved into whichever view gives it room. */
  node: HTMLDivElement;
  /** The nodes session the kept matrix is over, while it is up. */
  session: string | null;
  show: (session: string, props: TKeptMatrixProps) => void;
  drop: () => void;
};

export const GridKeeperContext = createContext<TGridKeeper | null>(null);
export const MatrixKeeperContext = createContext<TMatrixKeeper | null>(null);
