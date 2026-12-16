import { kebabCase } from 'es-toolkit/compat';

import { entityCoreApi, getEntityCoreContext } from '@/api/entitycore/utils';
import { compactRecord } from '@/utils/dictionary';

import type { EntityCountResponse, IEntity } from '@/api/entitycore/types/entities/entity';
import type {
  TEntityTypeDict,
  TEntityTypeWithBrainRegionDict,
} from '@/api/entitycore/types/entity-type';
import type { BrainRegionHierarchyFilter } from '@/api/entitycore/types/shared/request';
import type { EntityCoreResponse } from '@/api/entitycore/types/shared/response';
import type { WorkspaceContext } from '@/types/common';

const baseUri = '/entity';

/**
 * Retrieves the count of entities from the Entity Core API based on the provided context and entity types.
 *
 * @param params - The parameters for the request.
 * @param params.context - Optional workspace context for the API call.
 * @param params.types - Optional partial object specifying entity types and brain region enums to filter the count.
 * @returns A promise that resolves to an `EntityCoreResponse` containing the count of entities matching the criteria.
 */
export async function getEntitiesCount({
  context,
  types,
  brainRegion,
}: {
  context?: WorkspaceContext | null;
  types?: Array<TEntityTypeWithBrainRegionDict>;
  brainRegion: BrainRegionHierarchyFilter;
}): Promise<EntityCountResponse> {
  const api = await entityCoreApi();
  return await api.get(`${baseUri}/counts`, {
    queryParams: compactRecord({
      types,
      ...brainRegion,
    }),
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      ...getEntityCoreContext(context).headers,
    },
  });
}

/**
 * Retrieves the entity from the Entity Core API by its
 *
 * @param params.id The UUID of the entity.
 * @param params.context - Optional workspace context for the API call.
 * @returns A promise that resolves to an `EntityCoreResponse` containing the count of entities matching the criteria.
 */
export async function getEntity({
  id,
  context,
}: {
  id: string;
  context?: WorkspaceContext | null;
}): Promise<IEntity> {
  const api = await entityCoreApi();
  return await api.get(`${baseUri}/${id}`, {
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      ...getEntityCoreContext(context).headers,
    },
  });
}

/** What every entity's route takes on `PATCH`; a type that takes more widens it. */
export type EntityUpdate = { name?: string; description?: string };

/**
 * Updates an entity through its own route's `PATCH`, with only the fields given. The route is
 * the type's name in kebab case, which holds for every type a workflow listing shows (task
 * configs, simulation campaigns, the legacy single-neuron ones).
 */
export async function updateEntity<
  T extends IEntity = IEntity,
  U extends EntityUpdate = EntityUpdate,
>({
  type,
  id,
  data,
  context,
}: {
  type: TEntityTypeDict;
  id: string;
  data: U;
  context?: WorkspaceContext | null;
}): Promise<T> {
  const api = await entityCoreApi();
  return await api.patch(`/${kebabCase(type)}/${id}`, {
    body: data,
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      ...getEntityCoreContext(context).headers,
    },
  });
}

export async function getEntityByRoute<T>({
  route,
  id,
  context,
  signal,
}: {
  route: string;
  id: string;
  context?: WorkspaceContext | null;
  signal?: AbortSignal;
}): Promise<T> {
  const api = await entityCoreApi();
  return api.get<T>(`/${route}/${id}`, { headers: getEntityCoreContext(context).headers, signal });
}

export async function getEntitiesByRoute<T>({
  route,
  queryParams,
  context,
  signal,
}: {
  route: string;
  queryParams: Record<string, string | number | boolean | ReadonlyArray<string>>;
  context?: WorkspaceContext | null;
  signal?: AbortSignal;
}) {
  const api = await entityCoreApi();
  return api.get<EntityCoreResponse<T>>(`/${route}`, {
    headers: getEntityCoreContext(context).headers,
    queryParams,
    signal,
  });
}

/** Deletes an entity or an activity through its own route (`/{route}/{id}`). */
export async function deleteByRoute({
  route,
  id,
  context,
}: {
  route: string;
  id: string;
  context?: WorkspaceContext | null;
}): Promise<void> {
  const api = await entityCoreApi();
  await api.delete<void>(`/${route}/${id}`, { headers: getEntityCoreContext(context).headers });
}
