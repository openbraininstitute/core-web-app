import { useCallback, useMemo } from 'react';

import { EntityTypeDict } from '@/api/entitycore/types';
import { useCircuitConfig } from '@/features/circuit-nodes/hooks/use-circuit-config';
import { inputPopulations, isSynapseGroupNameReserved } from '@/features/scan-config/helpers';

import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type {
  TInputPopulations,
  TSupportedEntitiesForScanConfiguration,
} from '@/features/scan-config/types';
import type { Nullish } from '@/utils/type';

/** Populations of a synaptome input; `undefined` for an ME-model or while the circuit config loads. */
export function useInputPopulations(
  entity: TSupportedEntitiesForScanConfiguration | Nullish
): TInputPopulations | undefined {
  const circuit = entity?.type === EntityTypeDict.Circuit ? (entity as ICircuit) : undefined;
  const { config } = useCircuitConfig(circuit);
  return useMemo(() => (config ? inputPopulations(config) : undefined), [config]);
}

/** Names a new synapse group must skip because their populations already exist in the input. */
export function useReservedSynapseGroupName(
  entity: TSupportedEntitiesForScanConfiguration | Nullish
): ((name: string) => boolean) | undefined {
  const populations = useInputPopulations(entity);
  const isReserved = useCallback(
    (name: string) => !!populations && isSynapseGroupNameReserved(name, populations),
    [populations]
  );
  return populations ? isReserved : undefined;
}
