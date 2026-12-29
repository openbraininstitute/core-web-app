import { kebabCase, snakeCase } from 'es-toolkit/compat';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { config } from '@/config';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { WorkspaceContext } from '@/types/common';

export function resolveExploreDetailsPageUrl({
  ctx,
  entityId,
  dataType,
}: {
  ctx: Partial<WorkspaceContext>;
  entityId: string;
  dataType: TExtendedEntitiesTypeDict;
}) {
  return `${config.ROOT_ROUTE}/${ctx.virtualLabId}/${ctx.projectId}/data/view/${kebabCase(dataType)}/${entityId}`;
}

export function resolveExtendedTypeFromPathParamUrl({ pathParam }: { pathParam: string }) {
  return {
    type: snakeCase(pathParam) as TExtendedEntitiesTypeDict,
  };
}

export function makePathParamUrlFromExtendedType({
  extendedType,
}: {
  extendedType: TExtendedEntitiesTypeDict;
}) {
  return {
    pathParam: kebabCase(extendedType),
  };
}

const BASE_ENTITY_TYPE_FALLBACK: Partial<
  Record<TExtendedEntitiesTypeDict, TExtendedEntitiesTypeDict>
> = {
  [ExtendedEntitiesTypeDict.UniversalCellMorphology]: ExtendedEntitiesTypeDict.CellMorphology,
  [ExtendedEntitiesTypeDict.SmallMicrocircuit]: ExtendedEntitiesTypeDict.Circuit,
  [ExtendedEntitiesTypeDict.Microcircuit]: ExtendedEntitiesTypeDict.Circuit,
  [ExtendedEntitiesTypeDict.PairedNeuronCircuit]: ExtendedEntitiesTypeDict.Circuit,
  [ExtendedEntitiesTypeDict.WholeBrain]: ExtendedEntitiesTypeDict.Circuit,
  [ExtendedEntitiesTypeDict.BrainRegion]: ExtendedEntitiesTypeDict.Circuit,
  [ExtendedEntitiesTypeDict.IonChannelModelingCampaign]: ExtendedEntitiesTypeDict.IonChannelModel,
  [ExtendedEntitiesTypeDict.IonChannelBuildCampaign]: ExtendedEntitiesTypeDict.IonChannelModel,
  [ExtendedEntitiesTypeDict.MEModelBuildCampaign]: ExtendedEntitiesTypeDict.Memodel,
  [ExtendedEntitiesTypeDict.EmSynapseMappingCampaign]: ExtendedEntitiesTypeDict.Circuit,
  [ExtendedEntitiesTypeDict.CircuitSynapticPhysiologyCampaign]: ExtendedEntitiesTypeDict.Circuit,
};

/** The type whose listing an entity of `extendedType` belongs to (e.g. a whole brain → circuit). */
export function resolveBaseEntityType(extendedType: TExtendedEntitiesTypeDict) {
  return BASE_ENTITY_TYPE_FALLBACK[extendedType] ?? extendedType;
}

export function resolveConcreteEntityPathParam(extendedType?: TExtendedEntitiesTypeDict) {
  if (!extendedType) return '';
  return kebabCase(resolveBaseEntityType(extendedType));
}
