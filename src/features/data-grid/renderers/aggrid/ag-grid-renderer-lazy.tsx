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
