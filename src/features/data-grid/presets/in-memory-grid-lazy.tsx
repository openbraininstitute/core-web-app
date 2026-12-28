'use client';

import { preloadable } from '@/utils/preloadable';

import type { ReactElement } from 'react';
import type { IInMemoryGridProps } from '@/features/data-grid/presets/in-memory-grid';

const lazyInMemoryGrid = preloadable(() =>
  import('@/features/data-grid/presets/in-memory-grid').then((m) => m.InMemoryGrid)
);

/**
 * `InMemoryGrid` in a file of its own: a page loads AG Grid when it draws the grid, not at its
 * start.
 */
export const InMemoryGrid = lazyInMemoryGrid.Component as <Row>(
  props: IInMemoryGridProps<Row>
) => ReactElement;
