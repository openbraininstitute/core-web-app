import { CircuitTargetSimulator } from '@/api/entitycore/types/entities/circuit';
import { WorkflowActivityDictValue } from '@/constants';
import {
  getWorkflowLifecycleBlockReason,
  type TLifecycleStatusCarrier,
  WORKFLOW_LIFECYCLE_BLOCKED_ROW_CLASS,
} from '@/entity-configuration/domain/workflow-lifecycle-eligibility';

import type { ICircuit, TCircuitTargetSimulator } from '@/api/entitycore/types/entities/circuit';
import type { TWorkspaceSection } from '@/constants';

/** The most neurons a circuit simulation takes, by target simulator. A simulator not listed has no limit. */
export const CircuitSimulationNeuronLimit: Readonly<
  Partial<Record<TCircuitTargetSimulator, number>>
> = {
  [CircuitTargetSimulator.Neuron.key]: 300_000,
};

/** Anything that may carry the circuit fields the simulation limit reads. */
export type TCircuitSizeCarrier = Partial<
  Pick<ICircuit, 'number_neurons' | 'has_electrical_cell_models'>
> & {
  target_simulator?: TCircuitTargetSimulator | string | null;
};

export type TWorkflowEligibilityCarrier = TLifecycleStatusCarrier & TCircuitSizeCarrier;

const formatCount = (count: number) => count.toLocaleString('en-US');

/** Circuits without a target simulator run on NEURON. */
export function getCircuitSimulationLimitBlockReason(
  entity: TCircuitSizeCarrier
): string | undefined {
  if (entity.has_electrical_cell_models !== true) return undefined;
  if (typeof entity.number_neurons !== 'number') return undefined;

  const simulator = (entity.target_simulator ??
    CircuitTargetSimulator.Neuron.key) as TCircuitTargetSimulator;
  const limit = CircuitSimulationNeuronLimit[simulator];
  if (limit === undefined || entity.number_neurons <= limit) return undefined;

  const label =
    Object.values(CircuitTargetSimulator).find(({ key }) => key === simulator)?.label ?? simulator;
  return `The current simulation limit is ${formatCount(limit)} neurons with the ${label} simulator. This circuit has ${formatCount(entity.number_neurons)}.`;
}

/** Why an entity cannot start a workflow of this activity: its lifecycle, or for Simulate, the circuit size. */
export function getWorkflowBlockReason(
  entity: TWorkflowEligibilityCarrier,
  activity: TWorkspaceSection | null | undefined
): string | undefined {
  const lifecycleReason = getWorkflowLifecycleBlockReason(entity);
  if (lifecycleReason || activity !== WorkflowActivityDictValue.simulate) return lifecycleReason;
  return getCircuitSimulationLimitBlockReason(entity);
}

export function isEntitySelectableForActivity(
  entity: TWorkflowEligibilityCarrier,
  activity: TWorkspaceSection | null | undefined
): boolean {
  return getWorkflowBlockReason(entity, activity) == null;
}

export function workflowBlockedRowClass(
  entity: TWorkflowEligibilityCarrier,
  activity: TWorkspaceSection | null | undefined
): string | undefined {
  if (isEntitySelectableForActivity(entity, activity)) return undefined;
  return WORKFLOW_LIFECYCLE_BLOCKED_ROW_CLASS;
}
