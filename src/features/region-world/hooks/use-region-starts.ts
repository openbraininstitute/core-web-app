import { useRouter } from '@bprogress/next';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { BrainRegionDirection } from '@/api/entitycore/types/shared/request';
import { useAppNotification } from '@/components/notification';
import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import { useFlags } from '@/features/feature-flags';
import { listStarts } from '@/features/region-world/helpers';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { resolveEntityCount } from '@/ui/segments/explore/browse-link';
import {
  buildWorkflowStartingPageUrl,
  inferWorkflowStartingPageRemoteSchemaBased,
  WORKFLOW_WITHIN_REGION_SEARCH_PARAM,
} from '@/ui/segments/workflows/config';
import { keyBuilderRegionWorld } from '@/ui/use-query-keys/region-world';
import { logError } from '@/utils/logger';

import type { IRegionInput, IRegionStart } from '@/features/region-world/types';

const nameOf = ({ type, filters }: IRegionInput) => JSON.stringify([type, filters ?? null]);

/** The workflows a region can start, each with how many of its inputs the region holds. */
export function useRegionStarts({ regionId }: { regionId: string }) {
  const workspace = useWorkspace();
  const flags = useFlags();
  const router = useRouter();
  const queryClient = useQueryClient();
  const notifier = useAppNotification();
  const [starting, setStarting] = useState<IRegionStart | null>(null);

  const starts = useMemo(() => listStarts(flags), [flags]);
  const inputs = useMemo(
    () => [
      ...new Map(starts.flatMap((start) => start.inputs).map((one) => [nameOf(one), one])).values(),
    ],
    [starts]
  );

  const counts = useQueries({
    queries: inputs.map(({ type, filters }) => ({
      queryKey: keyBuilderRegionWorld.inputs({ workspace, regionId, type, filters }),
      queryFn: async () =>
        (await resolveEntityCount({
          query: {
            withFacets: false,
            context: workspace,
            filters: {
              ...filters,
              page: 1,
              page_size: 0,
              within_brain_region_brain_region_id: regionId,
              within_brain_region_direction: BrainRegionDirection.ASCENDANTS_AND_DESCENDANTS,
            },
          },
          entity: getEntityByExtendedType({ type }),
          extendedType: type,
        })) ?? 0,
      staleTime: Infinity,
    })),
  });

  const countOf = (input: IRegionInput) =>
    counts[inputs.findIndex((one) => nameOf(one) === nameOf(input))];

  const start = async (chosen: IRegionStart) => {
    const { activity, workflow } = chosen;
    setStarting(chosen);
    try {
      const page = await inferWorkflowStartingPageRemoteSchemaBased({
        qc: queryClient,
        activity,
        targetType: workflow.targetType,
      });
      router.push(
        buildWorkflowStartingPageUrl({
          ...page,
          activity,
          targetType: workflow.targetType,
          workspace,
          query: { [WORKFLOW_WITHIN_REGION_SEARCH_PARAM]: 'true' },
        })
      );
    } catch (error) {
      logError('Unable to open the workflow:', error);
      notifier.error({ message: 'This workflow could not open. Try again.' });
      setStarting(null);
    }
  };

  return {
    starts: starts.map((one) => {
      const found = one.inputs.map(countOf);
      return {
        start: one,
        isCounting: found.some(({ isPending }) => isPending),
        isReady: found.every(({ data, isError }) => isError || (data ?? 0) > 0),
        count: Math.min(...found.map(({ data }) => data ?? 0)),
        isStarting: starting === one,
      };
    }),
    start,
  };
}
