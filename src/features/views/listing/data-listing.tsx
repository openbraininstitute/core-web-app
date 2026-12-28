/**
 * @file A list on the Data pages, like the list of morphologies.
 *
 * It is made to open fast: the server draws its toolbar and sends its first rows with the page.
 *
 * For a list inside another page, like a picker in a form, use `BrowseEntityScope` from
 * `browse-entity.tsx`. That one loads after the page.
 *
 * @example
 * <DataListing {...DATA_LISTING_PROPS} dataType={ExtendedEntitiesTypeDict.CellMorphology} />
 */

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
