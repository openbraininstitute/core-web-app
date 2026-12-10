import { queryOptions } from '@tanstack/react-query';
import { isNil, isNotNil } from 'es-toolkit';
import z from 'zod';

import { getEntityByRoute } from '@/api/entitycore/queries/general/entity';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { ApiError } from '@/api/error';
import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import { DAY_MS } from '@/features/logbook/constants';
import { EntityType } from '@/features/logbook/types';
import { keyBuilderLogbook } from '@/ui/use-query-keys/logbook';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { IEntity, TEntityType } from '@/features/logbook/types';
import type { WorkspaceContext } from '@/types/common';

const EntityIdSchema = z.uuid();

const routes: Readonly<Partial<Record<TEntityType, string>>> = {
  [EntityType.Simulation]: 'simulation',
  [EntityType.SimulationResult]: 'simulation-result',
  [EntityType.BrainRegion]: 'brain-region',
};

export const routeOfType = (type: string): string | null =>
  Object.hasOwn(routes, type) ? (routes[type as TEntityType] ?? null) : null;

/**
 * Card types that used to name another entity. Cards live in the log's markdown, so an old card
 * keeps its old type: a `simulation` card saved before December 2026 holds a simulation result.
 * Such a card asks for the current meaning first, and for the old one only on a 404.
 */
const formerTypes: Readonly<Partial<Record<TEntityType, TEntityType>>> = {
  [EntityType.Simulation]: EntityType.SimulationResult,
};

const formerTypeOf = (type: string): TEntityType | null =>
  Object.hasOwn(formerTypes, type) ? (formerTypes[type as TEntityType] ?? null) : null;

/** The type a card stands for: its saved type, or the old meaning it was loaded as. */
export function cardTypeOf(type: string, entity: IEntity | undefined): string {
  const former = formerTypeOf(type);
  return isNotNil(former) && entity?.type === former ? former : type;
}

const isNotFound = (error: unknown): boolean =>
  error instanceof ApiError && error.cause?.status === 404;

/** Reads an entity by its route; a card of an old meaning gets a second try there on a 404. */
async function entityByRoute(
  type: string,
  id: string,
  project: WorkspaceContext,
  signal: AbortSignal
): Promise<IEntity> {
  const read = (route: string) =>
    getEntityByRoute<IEntity>({ route, id, context: project, signal });
  try {
    return await read(routeOfType(type) ?? '');
  } catch (error) {
    const former = formerTypeOf(type);
    const formerRoute = isNil(former) ? null : routeOfType(former);
    if (isNil(former) || isNil(formerRoute) || !isNotFound(error)) throw error;
    return { ...(await read(formerRoute)), type: former };
  }
}

const coreOfBlock: Readonly<Partial<Record<TEntityType, TExtendedEntitiesTypeDict>>> = {
  [EntityType.Circuit]: ExtendedEntitiesTypeDict.Circuit,
  [EntityType.Morphology]: ExtendedEntitiesTypeDict.CellMorphology,
  [EntityType.Emodel]: ExtendedEntitiesTypeDict.Emodel,
  [EntityType.IonChannelModel]: ExtendedEntitiesTypeDict.IonChannelModel,
  [EntityType.Trace]: ExtendedEntitiesTypeDict.ElectricalCellRecording,
};
const blockOfCore = new Map<string, TEntityType>(
  Object.entries(coreOfBlock).map(([block, core]) => [core, block as TEntityType])
);
const coreTypes = new Set<string>(Object.values(ExtendedEntitiesTypeDict));

export function coreTypeOf(type: string): TExtendedEntitiesTypeDict | null {
  if (isNotNil(routeOfType(type))) return null;
  const mapped = Object.hasOwn(coreOfBlock, type) ? coreOfBlock[type as TEntityType] : undefined;
  if (isNotNil(mapped)) return mapped;
  return coreTypes.has(type) ? (type as TExtendedEntitiesTypeDict) : null;
}

export const blockTypeOf = (coreType: TExtendedEntitiesTypeDict): string =>
  blockOfCore.get(coreType) ?? coreType;

export function entityConfigOf(type: string) {
  const coreType = coreTypeOf(type);
  return isNil(coreType) ? null : (getEntityByExtendedType({ type: coreType }) ?? null);
}

export const entityQuery = (type: string, id: string, project: WorkspaceContext) => {
  const config = entityConfigOf(type);
  const route = routeOfType(type);
  return queryOptions({
    queryKey: keyBuilderLogbook.entity(type, id),
    enabled: (isNotNil(config) || isNotNil(route)) && EntityIdSchema.safeParse(id).success,
    queryFn: async ({ signal }): Promise<IEntity> =>
      isNotNil(config)
        ? ((await config.api.query.one({ id, context: project })) as IEntity)
        : entityByRoute(type, id, project, signal),
    staleTime: DAY_MS,
    retry: false,
  });
};
