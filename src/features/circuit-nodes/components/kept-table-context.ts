'use client';

import { createContext } from 'react';

import type { TGridKeeper, TMatrixKeeper } from '@/features/circuit-nodes/types';

export const GridKeeperContext = createContext<TGridKeeper | null>(null);
export const MatrixKeeperContext = createContext<TMatrixKeeper | null>(null);
