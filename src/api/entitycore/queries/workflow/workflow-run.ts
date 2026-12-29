import { entityCoreApi, getEntityCoreContext } from '@/api/entitycore/utils';
import { compactRecord } from '@/utils/dictionary';

import type {
  IWorkflowRun,
  IWorkflowRunFilter,
} from '@/api/entitycore/types/entities/workflow-run';
import type { EntityCoreResponse } from '@/api/entitycore/types/shared/response';
import type { WorkspaceContext } from '@/types/common';

const baseUri = '/entity/workflow-run';

/** Lists the task config campaigns and the simulation campaigns in one paginated call. */
export async function getWorkflowRuns({
  withFacets,
  filters,
  context,
}: {
  withFacets?: boolean;
  filters?: IWorkflowRunFilter | Record<string, unknown>;
  context?: WorkspaceContext | null;
}) {
  const api = await entityCoreApi();
  return await api.get<EntityCoreResponse<IWorkflowRun>>(baseUri, {
    queryParams: compactRecord({
      ...filters,
      with_facets: withFacets,
    }),
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      ...getEntityCoreContext(context).headers,
    },
  });
}
