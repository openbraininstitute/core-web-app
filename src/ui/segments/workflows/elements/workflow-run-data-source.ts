import { getWorkflowRuns } from '@/api/entitycore/queries/workflow/workflow-run';
import { FACETS_ONLY_PAGE } from '@/constants';
import { serializeQuery } from '@/features/data-grid/bindings/entitycore/query-serializer';
import { withWorkflowCategoryFilter } from '@/ui/segments/workflows/config';
import { WORKFLOW_RUN_TYPE_COLUMN } from '@/ui/segments/workflows/elements/workflow-activity-schema';
import { withWorkflowIdSearch } from '@/ui/segments/workflows/elements/workflow-activity-search';

import type { IWorkflowRun } from '@/api/entitycore/types/entities/workflow-run';
import type { TEntitycoreParams } from '@/features/data-grid/bindings/entitycore/query-serializer';
import type { IGridDataSource, IGridQuery, IGridSchema, TFacets } from '@/features/data-grid/core';
import type { WorkspaceContext } from '@/types/common';

/**
 * The `/entity/workflow-run` params of a grid query: a pasted UUID searches by id, and the
 * Category filter becomes the workflow types it stands for.
 */
export function serializeWorkflowRunQuery(
  query: IGridQuery,
  schema: IGridSchema<IWorkflowRun>
): TEntitycoreParams {
  return withWorkflowCategoryFilter(
    withWorkflowIdSearch(serializeQuery(query, schema, { searchMode: 'ilike' }))
  );
}

/**
 * One `/entity/workflow-run` page per request, with the facets in a request of their own,
 * and one more while a Type is picked: the Type options are counted without it.
 */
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
      const facetsOf = async (q: IGridQuery) =>
        (
          await getWorkflowRuns({
            filters: { ...serializeWorkflowRunQuery(q, schema), ...FACETS_ONLY_PAGE },
            withFacets: true,
            context,
          })
        )?.facets as TFacets | undefined;

      const { [WORKFLOW_RUN_TYPE_COLUMN]: typeFilter, ...otherFilters } = query.filters;
      if (!typeFilter) return facetsOf(query);

      // the Type options ignore the Type filter, so another type is one tick away
      const [facets, withoutType] = await Promise.all([
        facetsOf(query),
        facetsOf({ ...query, filters: otherFilters }),
      ]);
      if (!facets) return withoutType;
      return { ...facets, workflow_type: withoutType?.workflow_type ?? [] };
    },
  };
}
