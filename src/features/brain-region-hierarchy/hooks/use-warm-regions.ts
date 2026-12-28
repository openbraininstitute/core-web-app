/**
 * @file Loads the species and brain regions before you open the Data page.
 *
 * We call it when the mouse rests on the Data tab. When you click, they are often already there.
 *
 * @example
 * const warmRegions = useWarmRegions();
 *
 * <HoverPrefetchLink href="/data" onIntent={warmRegions}>Data</HoverPrefetchLink>
 */

'use client';

import { useQueryClient } from '@tanstack/react-query';

import { regionQueries } from '@/features/brain-region-hierarchy/queries';

/** Asks for the species and regions of a data page, so that they are there when it opens. */
export function useWarmRegions() {
  const queryClient = useQueryClient();

  return () => {
    for (const query of regionQueries()) {
      void queryClient.prefetchQuery<unknown>({ ...query, staleTime: Infinity });
    }
  };
}
