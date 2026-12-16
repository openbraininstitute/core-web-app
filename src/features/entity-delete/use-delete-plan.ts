import { useQuery } from '@tanstack/react-query';

import { getDeletePlan } from '@/api/entity-delete';
import { keyBuilderEntityDelete } from '@/ui/use-query-keys/entity-delete';

import type { TDeletePlanInput } from './types';

const PLAN_STALE_TIME = 30_000;

/** What deleting the entity would take, read once "More actions" opens. */
export function useDeletePlan(input: TDeletePlanInput, enabled: boolean) {
  return useQuery({
    queryKey: keyBuilderEntityDelete.plan(input),
    queryFn: ({ signal }) => getDeletePlan(input, signal),
    staleTime: PLAN_STALE_TIME,
    refetchOnWindowFocus: false,
    enabled,
  });
}
