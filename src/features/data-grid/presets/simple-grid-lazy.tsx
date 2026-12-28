'use client';

import { preloadable } from '@/utils/preloadable';

import type { ReactElement } from 'react';
import type { ISimpleGridProps } from '@/features/data-grid/presets/simple-grid';

const lazySimpleGrid = preloadable(() =>
  import('@/features/data-grid/presets/simple-grid').then((m) => m.SimpleGrid)
);

/**
 * `SimpleGrid` in a file of its own: a page loads AG Grid when it draws the grid, not at its start.
 */
export const SimpleGrid = lazySimpleGrid.Component as <Row>(
  props: ISimpleGridProps<Row>
) => ReactElement;
