import { useQuery } from '@tanstack/react-query';
import { isEqual } from 'es-toolkit/compat';
import { atom } from 'jotai';
import { match } from 'ts-pattern';

import { getCellMorphology, getEmCellMesh, getMEModel } from '@/api/entitycore/queries';
import { downloadAsset } from '@/api/entitycore/queries/assets';
import { getElectricalCellRecording } from '@/api/entitycore/queries/experimental/electrical-cell-recording';
import { getIonChannelRecording } from '@/api/entitycore/queries/experimental/ion-channel-recording';
import { getEntity } from '@/api/entitycore/queries/general/entity';
import { getCircuit } from '@/api/entitycore/queries/model/circuit';
import { getEModel } from '@/api/entitycore/queries/model/e-model';
import { getIonChannelModel } from '@/api/entitycore/queries/model/ion-channel-model';
import { getSimulationExecutions } from '@/api/entitycore/queries/simulation/campaign/simulation-execution';
import { getSimulationResult } from '@/api/entitycore/queries/simulation/campaign/simulation-result';
import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { keyBuilder } from '@/ui/use-query-keys/data';
import { readAtomFamilyWithExpiration } from '@/util/atoms';

import type {
  ICellMorphology,
  IElectricalCellRecording,
  IIonChannelRecording,
  IMEModel,
  TEntityTypeDict,
} from '@/api/entitycore/types';
import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type { IEModel } from '@/api/entitycore/types/entities/e-model';
import type { IEMCellMesh } from '@/api/entitycore/types/entities/em-cell-mesh';
import type { IExecutionActivity } from '@/api/entitycore/types/entities/execution';
import type { IonChannelModel } from '@/api/entitycore/types/entities/ion-channel';
import type { ISimulationResult } from '@/api/entitycore/types/entities/simulation-result';
import type { WorkspaceContext } from '@/types/common';
import type { Nullish } from '@/utils/type';

const simExecBySimIdAtomFamily = readAtomFamilyWithExpiration(
  ({ simulationId, context }: { simulationId: string; context: WorkspaceContext }) =>
    atom<Promise<IExecutionActivity>>(async () => {
      const simulationExecutionFilters = { used__id: simulationId };
      const res = await getSimulationExecutions({
        filters: simulationExecutionFilters,
        context,
      });

      return res.data[0];
    }),
  {
    ttl: 120000, // 2 minutes
    areEqual: isEqual,
  }
);

export const simResultBySimIdAtomFamily = readAtomFamilyWithExpiration(
  ({
    simulationId,
    context,
    enabled = true,
  }: {
    simulationId: string;
    context: WorkspaceContext;
    enabled?: boolean;
  }) =>
    atom<Promise<ISimulationResult | null>>(async (get) => {
      if (!enabled) {
        return null;
      }

      const execution = await get(simExecBySimIdAtomFamily({ simulationId, context }));

      if (!execution?.generated?.[0]) {
        return null;
      }

      return getSimulationResult({
        id: execution.generated[0].id,
        context,
      });
    }),
  {
    ttl: 120000, // 2 minutes
    areEqual: isEqual,
  }
);

export function useModelQuery({
  id,
  context,
}: {
  id: string | Nullish;
  context: WorkspaceContext;
}) {
  const params = { id, context };
  const {
    data: entityType,
    isLoading: entityLoading,
    error: entityError,
  } = useQuery({
    // @ts-expect-error this query won't start without the id
    queryKey: keyBuilder.entity({ id, context }),
    // @ts-expect-error this query won't start without the id
    queryFn: () => getEntity(params),
    select: (r) => r.type,
    enabled: !!id,
  });

  const {
    data: entity,
    isLoading: modelLoading,
    error: modelError,
  } = useQuery<
    | ICircuit
    | IMEModel
    | IEModel
    | IonChannelModel
    | IEMCellMesh
    | ICellMorphology
    | IElectricalCellRecording
    | IIonChannelRecording,
    Error,
    | ICircuit
    | IMEModel
    | IEModel
    | IonChannelModel
    | IEMCellMesh
    | ICellMorphology
    | IElectricalCellRecording
    | IIonChannelRecording
  >({
    // @ts-expect-error this query won't start without the id
    queryKey: keyBuilder.entity({ id, context, type: entityType }),
    queryFn: () => {
      return (
        match(entityType)
          // @ts-expect-error this query won't start without the id
          .with(EntityTypeDict.Circuit, () => getCircuit(params))
          // @ts-expect-error this query won't start without the id
          .with(EntityTypeDict.Memodel, () => getMEModel(params))
          // @ts-expect-error this query won't start without the id
          .with(EntityTypeDict.Emodel, () => getEModel(params))
          // @ts-expect-error this query won't start without the id
          .with(EntityTypeDict.IonChannelModel, () => getIonChannelModel(params))
          // @ts-expect-error this query won't start without the id
          .with(EntityTypeDict.EMCellMesh, () => getEmCellMesh(params))
          // @ts-expect-error this query won't start without the id
          .with(EntityTypeDict.CellMorphology, () => getCellMorphology(params))
          // @ts-expect-error this query won't start without the id
          .with(EntityTypeDict.ElectricalCellRecording, () => getElectricalCellRecording(params))
          // @ts-expect-error this query won't start without the id
          .with(EntityTypeDict.IonChannelRecording, () => getIonChannelRecording(params))
          .otherwise((entityType) => {
            throw new Error(`Unsupported model entity type ${entityType}`);
          })
      );
    },
    enabled: !!entityType && !!id,
    refetchOnWindowFocus: false,
  });

  const isLoading = entityLoading || modelLoading;
  const error = entityError || modelError;

  return { entity, entityType, isLoading, error };
}

export const jsonFileAtomFamily = readAtomFamilyWithExpiration(
  ({
    id,
    entityId,
    entityType,
    assetPath,
    context,
  }: {
    id: string;
    entityId: string;
    entityType: TEntityTypeDict;
    assetPath?: string;
    context: WorkspaceContext;
  }) =>
    atom<Promise<any>>(async () => {
      const res = await downloadAsset({
        ctx: context,
        entityId,
        id,
        entityType,
        assetPath,
        asRawResponse: true,
      });

      return res.json();
    }),
  {
    ttl: 120000, // 2 minutes
    areEqual: isEqual,
  }
);
