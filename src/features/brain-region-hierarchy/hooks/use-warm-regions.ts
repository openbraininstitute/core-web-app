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
