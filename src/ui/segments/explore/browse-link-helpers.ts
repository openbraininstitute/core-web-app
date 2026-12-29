import { kebabCase } from 'es-toolkit/compat';

import { BrainRegionDirection } from '@/api/entitycore/types/shared/request';
import { config } from '@/config';
import { savedListingParams } from '@/features/data-grid/saved-listing-filters';
import { keyBuilder } from '@/ui/use-query-keys/data';
import { getWorkspaceScopeFilters } from '@/utils/workspace-scope';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { EntityCoreResponse } from '@/api/entitycore/types/shared/response';
import type { TWorkspaceScope } from '@/constants';
import type { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import type { TSavedListingFilters } from '@/features/data-grid/saved-listing-filters';
import type { IListingVariant } from '@/features/views/listing/variants/types';
import type { WorkspaceContext } from '@/types/common';

export function buildDataUrl({
  virtualLabId,
  projectId,
  extendedType,
  variant,
}: WorkspaceContext & {
  extendedType: TExtendedEntitiesTypeDict;
  variant?: IListingVariant;
}) {
  const base = `${config.ROOT_ROUTE}/${virtualLabId}/${projectId}/data/browse/entity/${kebabCase(extendedType)}`;
  return variant ? `${base}/${variant.slug}` : base;
}

export function buildEntityCountQuery({
  virtualLabId,
  projectId,
  hierarchyId,
  brainRegionId,
  scope,
  extendedType,
  applyBrainRegionFilter,
  variant,
  savedFilters,
}: WorkspaceContext & {
  hierarchyId: string;
  brainRegionId: string;
  scope: TWorkspaceScope;
  extendedType: TExtendedEntitiesTypeDict;
  applyBrainRegionFilter: boolean;
  variant?: IListingVariant;
  savedFilters?: TSavedListingFilters | null;
}) {
  const brainRegionQuery =
    applyBrainRegionFilter && brainRegionId
      ? {
          within_brain_region_brain_region_id: brainRegionId,
          within_brain_region_direction: BrainRegionDirection.ASCENDANTS_AND_DESCENDANTS,
        }
      : {};
  const query = {
    withFacets: false,
    context: {
      virtualLabId,
      projectId,
    },
    filters: {
      page: 1,
      page_size: 0,
      ...brainRegionQuery,
      // a sub-item counts only its own slice
      ...variant?.params,
      ...getWorkspaceScopeFilters(scope, { virtualLabId, projectId }),
    },
  };

  const queryKey = keyBuilder.dataCountPerEntity({
    virtualLabId,
    projectId,
    extendedEntityType: extendedType,
    brainRegionId,
    hierarchyId,
    scope,
    variantSlug: variant?.slug,
    savedFilters,
  });

  return { query, queryKey };
}

export async function resolveEntityCount({
  query: baseQuery,
  entity,
  extendedType,
  savedFilters,
  variant,
}: {
  query: ReturnType<typeof buildEntityCountQuery>['query'];
  entity: ReturnType<typeof getEntityByExtendedType>;
  extendedType: TExtendedEntitiesTypeDict;
  savedFilters?: TSavedListingFilters | null;
  variant?: IListingVariant;
}) {
  if (!entity) return undefined;
  const saved = await savedListingParams(
    extendedType,
    savedFilters,
    variant,
    baseQuery.context.projectId
  );
  // the pinned params win over the user's, as in the grid's request
  const query = { ...baseQuery, filters: { ...saved, ...baseQuery.filters } };
  if (entity.api.query.count) return entity.api.query.count(query);
  const response = await entity.api.query.list?.(query);
  return (response as EntityCoreResponse<unknown> | undefined)?.pagination?.total_items;
}
