'use client';

import { useFirstSelection } from '@/features/brain-region-hierarchy/hooks/use-first-selection';
import { BrowseEntityGrid } from '@/features/data-grid/host/browse-entity-grid';
import { ScopedListing } from '@/features/views/listing/scoped-listing';

import type { BrowseEntityScopeProps } from './types';

/** An entity listing of the Data pages: the server draws its toolbar and sends its first rows. */
export function DataListing(props: BrowseEntityScopeProps) {
  const first = useFirstSelection();
  return (
    <ScopedListing
      {...props}
      defaultBrainRegion={first?.brainRegionId ?? undefined}
      Grid={BrowseEntityGrid}
    />
  );
}
