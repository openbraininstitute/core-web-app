import { useCallback, useMemo } from 'react';
import { match, P } from 'ts-pattern';

import { EntityTypeDict } from '@/api/entitycore/types';
import { useCircuitConfig } from '@/features/circuit-nodes/hooks/use-circuit-config';
import { InputPopulationsStatus } from '@/features/scan-config/constants';
import {
  inputPopulations,
  isSynapseGroupNameTaken,
  synapseGroupKeys,
} from '@/features/scan-config/helpers';
import { useGetConfig } from '@/features/scan-config/use-config-store';

import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type {
  TInputPopulationsState,
  TIsEntryNameTaken,
  TSupportedEntitiesForScanConfiguration,
} from '@/features/scan-config/types';
import type { Nullish } from '@/utils/type';

/** Populations of a synaptome input, and whether they are known yet; an ME-model has none. */
export function useInputPopulations(
  entity: TSupportedEntitiesForScanConfiguration | Nullish
): TInputPopulationsState {
  const circuit = entity?.type === EntityTypeDict.Circuit ? (entity as ICircuit) : undefined;
  const { config, isLoading, error, refetch } = useCircuitConfig(circuit);
  const populations = useMemo(() => (config ? inputPopulations(config) : undefined), [config]);

  const status = match({ circuit, populations, isLoading })
    .with(
      { circuit: P.nullish },
      { populations: P.nonNullable },
      () => InputPopulationsStatus.Ready
    )
    .with({ isLoading: true }, () => InputPopulationsStatus.Loading)
    .otherwise(() => InputPopulationsStatus.Failed);

  return { status, populations, retry: error ? () => void refetch() : undefined };
}

/** Names a new synapse group must skip: the input or another group already has their populations. */
export function useReservedSynapseGroupName(
  entity: TSupportedEntitiesForScanConfiguration | Nullish
): TIsEntryNameTaken {
  const { populations } = useInputPopulations(entity);
  const getConfig = useGetConfig();
  return useCallback(
    (name) => isSynapseGroupNameTaken(name, synapseGroupKeys(getConfig()), populations),
    [getConfig, populations]
  );
}
