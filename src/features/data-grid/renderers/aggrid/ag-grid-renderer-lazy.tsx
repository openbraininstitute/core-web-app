'use client';

import dynamic from 'next/dynamic';

import type { ReactElement } from 'react';
import type { IGridRendererProps } from '@/features/data-grid/react';

const LazyAgGridRenderer = dynamic(() =>
  import('@/features/data-grid/renderers/aggrid/ag-grid-renderer').then((m) => m.AgGridRenderer)
) as <Row>(props: IGridRendererProps<Row>) => ReactElement;

export function AgGridRenderer<Row>(props: IGridRendererProps<Row>) {
  return <LazyAgGridRenderer {...props} />;
}
