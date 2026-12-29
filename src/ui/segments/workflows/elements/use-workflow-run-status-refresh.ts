import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isEqual } from 'es-toolkit';

import { getWorkflowRuns } from '@/api/entitycore/queries/workflow/workflow-run';
import { ActivityStatus } from '@/api/entitycore/types/shared/activity';
import { TASK_STATUS_POLL_INTERVAL_MS } from '@/features/task-runner/constants';
import { keyBuilder } from '@/ui/use-query-keys/workspace';

import type { IWorkflowRun } from '@/api/entitycore/types/entities/workflow-run';
import type { IGridPage } from '@/features/data-grid/core';
import type { WorkspaceContext } from '@/types/common';

const ACTIVE_STATUSES: ReadonlyArray<string> = [ActivityStatus.PENDING, ActivityStatus.RUNNING];

const isRowsPage = (data: unknown): data is IGridPage<IWorkflowRun> =>
  typeof data === 'object' && data !== null && Array.isArray((data as { rows?: unknown }).rows);

/** Whether a run still has children pending or running. */
export const isActiveWorkflowRun = (row: IWorkflowRun): boolean =>
  Object.entries(row.execution_status_counts ?? {}).some(
    ([status, count]) => ACTIVE_STATUSES.includes(status) && (count ?? 0) > 0
  );

/** The ids of the active runs in the cached pages. */
export function activeWorkflowRunIds(pages: ReadonlyArray<unknown>): string[] {
  const ids = new Set<string>();
  for (const page of pages) {
    if (!isRowsPage(page)) continue;
    for (const row of page.rows) if (isActiveWorkflowRun(row)) ids.add(row.id);
  }
  return Array.from(ids);
}

/** The page with the fresh counts of the runs in `fresh`, or the same page when none changed. */
export function withFreshStatusCounts(
  page: unknown,
  fresh: ReadonlyMap<string, IWorkflowRun['execution_status_counts']>
): unknown {
  if (!isRowsPage(page)) return page;
  const changed = page.rows.some(
    (row) => fresh.has(row.id) && !isEqual(fresh.get(row.id), row.execution_status_counts)
  );
  if (!changed) return page;
  return {
    ...page,
    rows: page.rows.map((row) => {
      const counts = fresh.get(row.id);
      return counts ? { ...row, execution_status_counts: counts } : row;
    }),
  };
}

/** Refreshes the counts of the pending or running runs on screen, in one `id__in` request. */
export function useWorkflowRunStatusRefresh({
  queryKey,
  context,
}: {
  queryKey: ReadonlyArray<unknown>;
  context: WorkspaceContext;
}) {
  const queryClient = useQueryClient();

  useQuery({
    queryKey: keyBuilder.workflowRunStatusRefresh(queryKey),
    queryFn: async () => {
      const pages = queryClient
        .getQueriesData({ queryKey, type: 'active' })
        .map(([, data]) => data);
      const ids = activeWorkflowRunIds(pages);
      if (ids.length === 0) return 0;

      const startedAt = Date.now();
      const res = await getWorkflowRuns({
        filters: { id__in: ids, page_size: ids.length },
        context,
      });
      const fresh = new Map((res?.data ?? []).map((row) => [row.id, row.execution_status_counts]));
      for (const query of queryClient.getQueryCache().findAll({ queryKey, type: 'active' })) {
        if (query.state.dataUpdatedAt > startedAt) continue;
        const next = withFreshStatusCounts(query.state.data, fresh);
        if (next !== query.state.data) queryClient.setQueryData(query.queryKey, next);
      }
      return ids.length;
    },
    refetchInterval: TASK_STATUS_POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
