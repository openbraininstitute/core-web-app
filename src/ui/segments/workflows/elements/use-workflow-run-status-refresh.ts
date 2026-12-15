import { useQuery, useQueryClient } from '@tanstack/react-query';

import { getWorkflowRuns } from '@/api/entitycore/queries/workflow/workflow-run';
import { ActivityStatus } from '@/api/entitycore/types/shared/activity';
import { TASK_STATUS_POLL_INTERVAL_MS } from '@/features/task-runner/constants';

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

/** The page with the fresh counts of the runs in `fresh`; the other rows are kept as they are. */
export function withFreshStatusCounts(
  page: unknown,
  fresh: ReadonlyMap<string, IWorkflowRun['execution_status_counts']>
): unknown {
  if (!isRowsPage(page)) return page;
  if (!page.rows.some((row) => fresh.has(row.id))) return page;
  return {
    ...page,
    rows: page.rows.map((row) => {
      const counts = fresh.get(row.id);
      return counts ? { ...row, execution_status_counts: counts } : row;
    }),
  };
}

/**
 * Refreshes the status counts of the listed runs that are pending or running, with one
 * `id__in` request every {@link TASK_STATUS_POLL_INTERVAL_MS}, and writes them into the
 * cached pages under `queryKey`. Nothing is requested while no listed run is active.
 */
export function useWorkflowRunStatusRefresh({
  queryKey,
  context,
}: {
  queryKey: ReadonlyArray<unknown>;
  context: WorkspaceContext;
}) {
  const queryClient = useQueryClient();

  useQuery({
    queryKey: ['workflow-run-status-refresh', ...queryKey],
    queryFn: async () => {
      // only the pages on screen: cached pages of other filters are kept for a while
      const pages = queryClient
        .getQueriesData({ queryKey, type: 'active' })
        .map(([, data]) => data);
      const ids = activeWorkflowRunIds(pages);
      if (ids.length === 0) return 0;

      const res = await getWorkflowRuns({
        filters: { id__in: ids, page_size: ids.length },
        context,
      });
      const fresh = new Map((res?.data ?? []).map((row) => [row.id, row.execution_status_counts]));
      queryClient.setQueriesData({ queryKey }, (page: unknown) =>
        withFreshStatusCounts(page, fresh)
      );
      return ids.length;
    },
    refetchInterval: TASK_STATUS_POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
