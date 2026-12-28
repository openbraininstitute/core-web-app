import { useRouter } from '@bprogress/next';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import { useAppNotification } from '@/components/notification';
import { useFlags } from '@/features/feature-flags';
import { listStarts } from '@/features/region-world/helpers';
import { regionCountQuery } from '@/features/region-world/hooks/use-region-data';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import {
  buildWorkflowStartingPageUrl,
  inferWorkflowStartingPageRemoteSchemaBased,
  WORKFLOW_WITHIN_REGION_SEARCH_PARAM,
} from '@/ui/segments/workflows/config';
import { logError } from '@/utils/logger';

import type { IRegionInput, IRegionStart } from '@/features/region-world/types';

const nameOf = ({ type, filters }: IRegionInput) => JSON.stringify([type, filters ?? null]);

export function useRegionStarts({
  regionId,
  hierarchyId,
}: {
  regionId: string;
  hierarchyId: string;
}) {
  const workspace = useWorkspace();
  const flags = useFlags();
  const router = useRouter();
  const queryClient = useQueryClient();
  const notifier = useAppNotification();
  const [starting, setStarting] = useState<IRegionStart | null>(null);
  useEffect(() => () => setStarting(null), []);

  const starts = useMemo(() => listStarts(flags), [flags]);
  const inputs = useMemo(
    () => [
      ...new Map(starts.flatMap((start) => start.inputs).map((one) => [nameOf(one), one])).values(),
    ],
    [starts]
  );

  const counts = useQueries({
    queries: inputs.map((input) =>
      regionCountQuery({ ...workspace, ...input, hierarchyId, brainRegionId: regionId })
    ),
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
      const missing = one.inputs.filter((_, at) => !found[at].isError && !found[at].data);
      return {
        start: one,
        isCounting: found.some(({ isPending }) => isPending),
        isReady: missing.length === 0,
        missing,
        count: Math.min(...found.map(({ data }) => data ?? 0)),
        isStarting: starting === one,
      };
    }),
    start,
  };
}
