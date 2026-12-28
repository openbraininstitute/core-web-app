import { getWorkflowRuns } from '@/api/entitycore/queries/workflow/workflow-run';
import { createEntitycorePagedDataSource } from '@/features/data-grid/bindings/entitycore/data-source.paged';
import { serializeQuery } from '@/features/data-grid/bindings/entitycore/query-serializer';
import { withWorkflowCategoryFilter } from '@/ui/segments/workflows/config';
import { withWorkflowIdSearch } from '@/ui/segments/workflows/elements/workflow-activity-search';

import type { IWorkflowRun } from '@/api/entitycore/types/entities/workflow-run';
import type { TEntitycoreParams } from '@/features/data-grid/bindings/entitycore/query-serializer';
import type { IGridDataSource, IGridQuery, IGridSchema } from '@/features/data-grid/core';
import type { WorkspaceContext } from '@/types/common';

const withWorkflowRunScope = (params: TEntitycoreParams): TEntitycoreParams =>
  withWorkflowCategoryFilter(withWorkflowIdSearch(params));

/** The `/entity/workflow-run` params of a grid query. */
export function serializeWorkflowRunQuery(
  query: IGridQuery,
  schema: IGridSchema<IWorkflowRun>
): TEntitycoreParams {
  return withWorkflowRunScope(serializeQuery(query, schema, { searchMode: 'ilike' }));
}

/** Rows and facets in separate requests; each facet leaves out its own pick. */
export function createWorkflowRunDataSource({
  schema,
  context,
}: {
  schema: IGridSchema<IWorkflowRun>;
  context: WorkspaceContext;
}): IGridDataSource<IWorkflowRun> {
  return createEntitycorePagedDataSource({
    schema,
    context,
    listQueryFn: getWorkflowRuns,
    searchMode: 'ilike',
    transformParams: withWorkflowRunScope,
  });
}
