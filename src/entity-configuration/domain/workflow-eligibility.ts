import { CircuitTargetSimulator } from '@/api/entitycore/types/entities/circuit';
import { WorkflowActivityDictValue } from '@/constants';
import {
  getWorkflowLifecycleBlockReason,
  type TLifecycleStatusCarrier,
  WORKFLOW_LIFECYCLE_BLOCKED_ROW_CLASS,
} from '@/entity-configuration/domain/workflow-lifecycle-eligibility';
import { formatNumber } from '@/utils/format';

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

/** Only Simulate has a size limit; circuits without a target simulator run on NEURON. */
export function getWorkflowLimitBlockReason(
  entity: TCircuitSizeCarrier,
  activity: TWorkspaceSection | null | undefined
): string | undefined {
  if (activity !== WorkflowActivityDictValue.simulate) return undefined;
  if (entity.has_electrical_cell_models !== true) return undefined;
  if (typeof entity.number_neurons !== 'number') return undefined;

  const simulator = (entity.target_simulator ??
    CircuitTargetSimulator.Neuron.key) as TCircuitTargetSimulator;
  const limit = CircuitSimulationNeuronLimit[simulator];
  if (limit === undefined || entity.number_neurons <= limit) return undefined;

  return `The current simulation limit is ${formatNumber(limit)} neurons with the ${simulator} simulator. This circuit has ${formatNumber(entity.number_neurons)}.`;
}

/** Why an entity cannot start a workflow of this activity: its lifecycle, or for Simulate, the circuit size. */
export function getWorkflowBlockReason(
  entity: TWorkflowEligibilityCarrier,
  activity: TWorkspaceSection | null | undefined
): string | undefined {
  return getWorkflowLifecycleBlockReason(entity) ?? getWorkflowLimitBlockReason(entity, activity);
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
