/**
 * @file A small table for a short list inside a page. Loaded only when it is shown.
 *
 * The real table is in `simple-grid.tsx` and it needs AG Grid, which is big. Import the table from
 * here, and your page opens without waiting for it.
 *
 * @example
 * <SimpleGrid columns={columns} rows={jobs} getRowId={(row) => row.id} />
 */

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
