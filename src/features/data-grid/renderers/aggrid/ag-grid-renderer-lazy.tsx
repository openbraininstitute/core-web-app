/**
 * @file AG Grid, the table behind all our lists, in a file of its own.
 *
 * AG Grid is big. If it sits in the page's first code, everything waits for it. Here the browser
 * loads it next to the page, so the page shows up first and the table follows.
 *
 * In a page, import `AgGridRenderer` from this file, not from `ag-grid-renderer.tsx`. Otherwise AG
 * Grid is back in the first load.
 *
 * @example
 * <AgGridRenderer {...gridProps} />
 */

'use client';

import dynamic from 'next/dynamic';

import type { ReactElement } from 'react';
import type { IGridRendererProps } from '@/features/data-grid/react';

const LazyAgGridRenderer = dynamic(() =>
  import('@/features/data-grid/renderers/aggrid/ag-grid-renderer').then((m) => m.AgGridRenderer)
) as <Row>(props: IGridRendererProps<Row>) => ReactElement;

/**
 * `AgGridRenderer` with AG Grid in a file of its own, so the page's first code stays small. It
 * draws on the server too, so the HTML tells the browser to load that file as the page opens.
 */
export function AgGridRenderer<Row>(props: IGridRendererProps<Row>) {
  return <LazyAgGridRenderer {...props} />;
}
