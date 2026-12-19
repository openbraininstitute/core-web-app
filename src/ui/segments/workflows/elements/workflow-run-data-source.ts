import { getWorkflowRuns } from '@/api/entitycore/queries/workflow/workflow-run';
import { FACETS_ONLY_PAGE } from '@/constants';
import {
  facetExcludeParams,
  serializeQuery,
} from '@/features/data-grid/bindings/entitycore/query-serializer';
import { withWorkflowCategoryFilter } from '@/ui/segments/workflows/config';
import { withWorkflowIdSearch } from '@/ui/segments/workflows/elements/workflow-activity-search';

import type { IWorkflowRun } from '@/api/entitycore/types/entities/workflow-run';
import type { TEntitycoreParams } from '@/features/data-grid/bindings/entitycore/query-serializer';
import type { IGridDataSource, IGridQuery, IGridSchema, TFacets } from '@/features/data-grid/core';
import type { WorkspaceContext } from '@/types/common';

/** The `/entity/workflow-run` params of a grid query. */
export function serializeWorkflowRunQuery(
  query: IGridQuery,
  schema: IGridSchema<IWorkflowRun>
): TEntitycoreParams {
  return withWorkflowCategoryFilter(
    withWorkflowIdSearch(serializeQuery(query, schema, { searchMode: 'ilike' }))
  );
}

/** Rows and facets in separate requests; each facet leaves out its own pick. */
export function createWorkflowRunDataSource({
  schema,
  context,
}: {
  schema: IGridSchema<IWorkflowRun>;
  context: WorkspaceContext;
}): IGridDataSource<IWorkflowRun> {
  return {
    fetch: async (query) => {
      const res = await getWorkflowRuns({
        filters: serializeWorkflowRunQuery(query, schema),
        withFacets: false,
        context,
      });
      return { rows: res?.data ?? [], total: res?.pagination?.total_items ?? 0 };
    },
    fetchFacets: async (query): Promise<TFacets | undefined> => {
      const params = serializeWorkflowRunQuery(query, schema);
      const res = await getWorkflowRuns({
        filters: { ...params, ...facetExcludeParams(query, schema, params), ...FACETS_ONLY_PAGE },
        withFacets: true,
        context,
      });
      return res?.facets as TFacets | undefined;
    },
  };
}
