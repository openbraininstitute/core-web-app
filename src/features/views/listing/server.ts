import 'server-only';

import { getFirstSelection } from '@/features/brain-region-hierarchy/server';
import { firstRowsQuery } from '@/features/data-grid/bindings/entitycore/first-rows';
import { getQueryClient } from '@/query-provider/server';

import type { SearchParams } from 'nuqs/server';
import type { IDataListing } from '@/features/data-grid/bindings/entitycore/first-rows';

/** Asks for the rows that the Data listing at this address shows first. */
export async function prefetchFirstRows(
  listing: IDataListing,
  searchParams: Promise<SearchParams>
) {
  const [queryClient, selection] = await Promise.all([
    getQueryClient(),
    getFirstSelection(searchParams),
  ]);
  const query = selection && firstRowsQuery(listing, selection);
  if (query) await queryClient.prefetchQuery(query);
}
