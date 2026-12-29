import { find, set } from 'es-toolkit/compat';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { EntityCoreConfiguration } from '@/entity-configuration/domain';
import {
  type IEntityViewerFeatures,
  type IEntityViewerResolveContext,
  resolveEntityViewerConfig,
} from '@/entity-configuration/domain/viewer-config';

import type { TEntityTypeDict } from '@/api/entitycore/types';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { EntityCoreIdentifiable } from '@/api/entitycore/types/shared/global';
import type { EntityCoreTypeConfig } from '@/entity-configuration/domain/types';

export const circuitTypes: TExtendedEntitiesTypeDict[] = [
  'circuit',
  'small_micro_circuit',
  'paired_neuron_circuit',
  'micro_circuit',
  'whole_brain',
];

/** `circuitTypes` and the single-neuron circuit */
export const allCircuitTypes: TExtendedEntitiesTypeDict[] = [
  ...circuitTypes,
  ExtendedEntitiesTypeDict.SingleNeuronCircuit,
];

export const getEntityByExtendedType = ({ type }: { type?: TExtendedEntitiesTypeDict }) =>
  find(EntityCoreConfiguration, { extendedType: type });

export type TEntityByExtendedTypeConfig = ReturnType<typeof getEntityByExtendedType>;

/**
 * Resolves an entitycore `task_result_type` (e.g. `efeature_extraction__result`) to the
 * frontend view that lists it. Reuses the `task_result_type` filter each task-result domain
 * config already declares under `api.config.extraQueryKeyBuilder`, so no separate mapping table
 * is maintained. Used by the `task_result_selector` UI element to browse/resolve the specific
 * result kind the schema field asks for.
 */
export const getExtendedTypeByTaskResultType = (
  taskResultType: string
): TExtendedEntitiesTypeDict | undefined =>
  find(
    EntityCoreConfiguration,
    (entity) => entity.api?.config?.extraQueryKeyBuilder?.task_result_type === taskResultType
  )?.extendedType;

/**
 * Resolve viewer features for an extended entity type from its domain config.
 *
 * Falls back to defaults when the type is unknown or omits `viewer`.
 */
export function resolveViewerFeaturesForEntityType(
  type: TExtendedEntitiesTypeDict | undefined,
  ctx: IEntityViewerResolveContext = {}
): IEntityViewerFeatures {
  const entity = type ? getEntityByExtendedType({ type }) : undefined;
  return resolveEntityViewerConfig(entity?.viewer, ctx);
}

// TODO: fix type to be a list of available types in entitycore
export const getEntityByCoreType = ({ type }: { type?: TEntityTypeDict }) =>
  find(EntityCoreConfiguration, { type });

export const applyEntityExpansions = async <
  T extends EntityCoreIdentifiable,
  K extends Record<string, any>,
>(
  entity: EntityCoreTypeConfig<T>,
  source: T,
  ...other: any
): Promise<K> => {
  const data = {} as K;
  if (entity.api.expand) {
    const promises = Object.entries(entity.api.expand).map(([k, fn]) => {
      return fn(source, ...other).then((result) => ({ key: k, result }));
    });

    const results = await Promise.all(promises);
    results.forEach(({ key, result }) => {
      set(data, key, result);
    });
  }
  return data;
};
