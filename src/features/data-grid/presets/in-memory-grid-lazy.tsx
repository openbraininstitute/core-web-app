'use client';

import { preloadable } from '@/utils/preloadable';

import type { ReactElement } from 'react';
import type { IInMemoryGridProps } from '@/features/data-grid/presets/in-memory-grid';

const lazyInMemoryGrid = preloadable(() =>
  import('@/features/data-grid/presets/in-memory-grid').then((m) => m.InMemoryGrid)
);

export const InMemoryGrid = lazyInMemoryGrid.Component as <Row>(
  props: IInMemoryGridProps<Row>
) => ReactElement;

export const preloadInMemoryGrid = lazyInMemoryGrid.preload;
