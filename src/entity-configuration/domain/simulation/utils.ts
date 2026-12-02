import { get, set } from 'es-toolkit/compat';

import { getSimulations } from '@/api/entitycore/queries/simulation/campaign/simulation';
import { getSimulationExecutions } from '@/api/entitycore/queries/simulation/campaign/simulation-execution';
import {
  CircuitScaleDictionary,
  CircuitTargetSimulator,
  type TCircuitScaleDictionary,
  type TCircuitTargetSimulator,
} from '@/api/entitycore/types/entities/circuit';
import { EntityTypeDict, type TEntityTypeDict } from '@/api/entitycore/types/entity-type';
import { AssetLabel } from '@/api/entitycore/types/shared/global';
import { ObiOneTaskTypeDict, type TObiOneTaskType } from '@/api/one/types/task';

import type { ISimulation } from '@/api/entitycore/types/entities/simulation';
import type { WorkspaceContext } from '@/types/common';

export type TSimulationLaunchTarget = {
  taskType: TObiOneTaskType;
  requiresOfflineTokenConsent: boolean;
};

// Small scales run as machine jobs, which don't need an offline token.
const SMALL_CIRCUIT_TARGET: TSimulationLaunchTarget = {
  taskType: ObiOneTaskTypeDict.CircuitSimulation,
  requiresOfflineTokenConsent: false,
};

const LARGE_CIRCUIT_TARGET: TSimulationLaunchTarget = {
  taskType: ObiOneTaskTypeDict.CircuitSimulation,
  requiresOfflineTokenConsent: true,
};

const SCALE_TARGETS: Record<TCircuitScaleDictionary, TSimulationLaunchTarget> = {
  [CircuitScaleDictionary.Single]: {
    taskType: ObiOneTaskTypeDict.SingleNeuronSynaptomeSimulationExecution,
    requiresOfflineTokenConsent: false,
  },
  [CircuitScaleDictionary.PairNeuron]: SMALL_CIRCUIT_TARGET,
  [CircuitScaleDictionary.SmallMicrocircuit]: SMALL_CIRCUIT_TARGET,
  [CircuitScaleDictionary.Microcircuit]: LARGE_CIRCUIT_TARGET,
  [CircuitScaleDictionary.Region]: LARGE_CIRCUIT_TARGET,
  [CircuitScaleDictionary.System]: LARGE_CIRCUIT_TARGET,
  [CircuitScaleDictionary.WholeBrain]: LARGE_CIRCUIT_TARGET,
};

// Not `circuit_simulation`: it loads `simulation.entity_id` as a Circuit.
const ENTITY_TYPE_TARGETS: Partial<Record<TEntityTypeDict, TSimulationLaunchTarget>> = {
  [EntityTypeDict.Memodel]: {
    taskType: ObiOneTaskTypeDict.SingleNeuronSimulationExecution,
    requiresOfflineTokenConsent: false,
  },
  [EntityTypeDict.IonChannelModel]: {
    taskType: ObiOneTaskTypeDict.IonChannelModelSimulationExecution,
    requiresOfflineTokenConsent: false,
  },
};

// obi-one routes `circuit_simulation` to the LearningEngine and NEST tasks from the simulation config.
const SIMULATOR_TARGETS: Partial<Record<TCircuitTargetSimulator, TSimulationLaunchTarget>> = {
  [CircuitTargetSimulator.Brian2.key]: {
    taskType: ObiOneTaskTypeDict.CircuitSimulationBrian2,
    requiresOfflineTokenConsent: true,
  },
  [CircuitTargetSimulator.LearningEngine.key]: LARGE_CIRCUIT_TARGET,
  // NEST runs as `circuit_simulation_nest_machine` at every scale; machine jobs need no offline token.
  [CircuitTargetSimulator.Nest.key]: {
    taskType: ObiOneTaskTypeDict.CircuitSimulation,
    requiresOfflineTokenConsent: false,
  },
};

export function resolveSimulationLaunchTarget({
  entityType,
  scale,
  targetSimulator,
}: {
  entityType: TEntityTypeDict | null;
  scale: TCircuitScaleDictionary | null;
  targetSimulator: TCircuitTargetSimulator | null;
}): TSimulationLaunchTarget | null {
  const entityTarget = entityType ? ENTITY_TYPE_TARGETS[entityType] : undefined;
  const simulatorTarget = targetSimulator ? SIMULATOR_TARGETS[targetSimulator] : undefined;
  const scaleTarget = scale ? SCALE_TARGETS[scale] : undefined;

  return entityTarget ?? simulatorTarget ?? scaleTarget ?? null;
}

// TODO Remove this after the data is migrated
export function migrateConfig(config: any) {
  if (get(config, 'form.type') === 'SimulationsForm') {
    set(config, 'form.type', 'CircuitSimulationScanConfig');
    set(config, 'form.initialize.type', 'CircuitSimulationScanConfig.Initialize');
  }
}

export function hasSimConfigAsset(simulation: ISimulation) {
  return simulation.assets.some((asset) => asset.label === AssetLabel.sonata_simulation_config);
}

export async function getExtendedSimMap(simIds: string[], context: WorkspaceContext | undefined) {
  const chunkSize = 30;

  const promises: ReturnType<typeof getSimulations>[] = [];

  for (let i = 0; i < simIds.length; i += chunkSize) {
    const chunk = simIds.slice(i, i + chunkSize);

    promises.push(
      getSimulations({
        context,
        withFacets: false,
        filters: { id__in: [...chunk] },
      })
    );
  }

  const simulationResponses = await Promise.all(promises);
  const simulations = simulationResponses.flatMap((r) => r.data);

  return new Map(simulations.map((sim) => [sim.id, sim]));
}

export async function resolveExecutions({
  context,
  allSimIds,
}: {
  context: WorkspaceContext | undefined;
  allSimIds: string[];
}) {
  const chunkSize = 30;

  const promises: ReturnType<typeof getSimulationExecutions>[] = [];

  for (let i = 0; i < allSimIds.length; i += chunkSize) {
    const chunk = allSimIds.slice(i, i + chunkSize);

    promises.push(
      getSimulationExecutions({
        context,
        withFacets: false,
        filters: { used__id__in: [...chunk] },
      })
    );
  }

  const executionsResponses = await Promise.all(promises);

  return executionsResponses.flatMap((r) => r.data);
}
