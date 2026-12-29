import { notFound } from 'next/navigation';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import SimulationResults from '@/components/simulate/SimulationDetails/recording-tab';
import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import {
  singleNeuronSimulationApiQueryExpand,
  singleNeuronSynaptomeSimulationApiQueryExpand,
} from '@/entity-configuration/domain/simulation';

import type {
  ISingleNeuronSimulation,
  ISingleNeuronSynaptomeSimulation,
} from '@/api/entitycore/types';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { EntityTypeValue } from '@/entity-configuration/domain';
import type { AwaitedType, WorkspaceContext } from '@/types/common';

export default async function Results({
  entity,
  extendedType,
  context,
}: {
  entity: EntityTypeValue;
  extendedType: TExtendedEntitiesTypeDict;
  context: WorkspaceContext;
}) {
  const entityType = getEntityByExtendedType({ type: extendedType });
  if (!entityType) notFound();

  if (extendedType === ExtendedEntitiesTypeDict.SingleNeuronSimulation) {
    let config: AwaitedType<ReturnType<typeof singleNeuronSimulationApiQueryExpand.config>>;
    try {
      config = await singleNeuronSimulationApiQueryExpand.config(
        entity as ISingleNeuronSimulation,
        context
      );

      if (!config) notFound();
    } catch {
      notFound();
    }

    return <SimulationResults recordings={config.simulation} />;
  }

  if (extendedType === ExtendedEntitiesTypeDict.SingleNeuronSynaptomeSimulation) {
    let config: AwaitedType<
      ReturnType<typeof singleNeuronSynaptomeSimulationApiQueryExpand.config>
    >;

    try {
      config = await singleNeuronSynaptomeSimulationApiQueryExpand.config(
        entity as ISingleNeuronSynaptomeSimulation,
        context
      );

      if (!config) notFound();
    } catch {
      notFound();
    }
    return <SimulationResults recordings={config.simulation} />;
  }

  notFound();
}
