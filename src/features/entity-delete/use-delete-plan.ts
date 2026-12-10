import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { getDeletePlan } from '@/api/entity-delete';
import { keyBuilderEntityDelete } from '@/ui/use-query-keys/entity-delete';

import type { TDeletePlanInput } from './types';

const PLAN_STALE_TIME = 30_000;

function planQuery(input: TDeletePlanInput) {
  return {
    queryKey: keyBuilderEntityDelete.plan(input),
    queryFn: ({ signal }: { signal: AbortSignal }) => getDeletePlan(input, signal),
    staleTime: PLAN_STALE_TIME,
  };
}

/** What deleting the entity would take, read once "More actions" opens. */
export function useDeletePlan(input: TDeletePlanInput, enabled: boolean) {
  return useQuery({ ...planQuery(input), enabled });
}

export function usePrefetchDeletePlan(input: TDeletePlanInput) {
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.prefetchQuery(planQuery(input));
  }, [queryClient, input]);
}
