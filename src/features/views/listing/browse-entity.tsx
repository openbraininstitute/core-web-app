'use client';

import dynamic from 'next/dynamic';

import { ScopedListing } from '@/features/views/listing/scoped-listing';

import type { BrowseEntityScopeProps } from './types';

const BrowseEntityGrid = dynamic(
  async () => {
    const [{ BrowseEntityGrid }] = await Promise.all([
      import('@/features/data-grid/host/browse-entity-grid'),
      import('@/features/data-grid/renderers/aggrid/ag-grid-renderer'),
    ]);
    return BrowseEntityGrid;
  },
  { ssr: false }
);

export type { BrowseEntityScopeProps };

/** An entity listing whose grid loads after the page it stands on. */
export function BrowseEntityScope(props: BrowseEntityScopeProps) {
  return <ScopedListing {...props} Grid={BrowseEntityGrid} />;
}
