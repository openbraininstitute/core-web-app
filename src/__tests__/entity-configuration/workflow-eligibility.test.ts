import { describe, expect, it } from 'vitest';

import { CircuitTargetSimulator } from '@/api/entitycore/types/entities/circuit';
import { EntityLifecycleStatus } from '@/api/entitycore/types/shared/global';
import { WorkflowActivityDictValue, WorkspaceSection } from '@/constants';
import {
  CircuitSimulationNeuronLimit,
  getCircuitSimulationLimitBlockReason,
  getWorkflowBlockReason,
  isEntitySelectableForActivity,
  workflowBlockedRowClass,
} from '@/entity-configuration/domain/workflow-eligibility';
import {
  getWorkflowLifecycleBlockReason,
  WORKFLOW_LIFECYCLE_BLOCKED_ROW_CLASS,
} from '@/entity-configuration/domain/workflow-lifecycle-eligibility';

const NEURON_LIMIT = CircuitSimulationNeuronLimit[CircuitTargetSimulator.Neuron.key] as number;

const biophysical = (number_neurons: number, target_simulator: string | null = 'NEURON') => ({
  has_electrical_cell_models: true,
  number_neurons,
  target_simulator,
});

describe('getCircuitSimulationLimitBlockReason', () => {
  it('limits NEURON circuits to 300,000 neurons', () => {
    expect(NEURON_LIMIT).toBe(300_000);
    expect(getCircuitSimulationLimitBlockReason(biophysical(300_000))).toBeUndefined();
    expect(getCircuitSimulationLimitBlockReason(biophysical(300_001))).toBe(
      'The current simulation limit is 300,000 neurons with the NEURON simulator. This circuit has 300,001.'
    );
  });

  it('reads a circuit without a target simulator as NEURON', () => {
    expect(getCircuitSimulationLimitBlockReason(biophysical(425_000, null))).toBe(
      'The current simulation limit is 300,000 neurons with the NEURON simulator. This circuit has 425,000.'
    );
    expect(
      getCircuitSimulationLimitBlockReason({
        has_electrical_cell_models: true,
        number_neurons: 425_000,
      })
    ).toBeDefined();
  });

  it.each([
    CircuitTargetSimulator.Brian2.key,
    CircuitTargetSimulator.Nest.key,
    CircuitTargetSimulator.LearningEngine.key,
  ])('leaves %s circuits unlimited', (simulator) => {
    expect(getCircuitSimulationLimitBlockReason(biophysical(5_000_000, simulator))).toBeUndefined();
  });

  it('leaves circuits without electrical models to the existing filters', () => {
    expect(
      getCircuitSimulationLimitBlockReason({
        has_electrical_cell_models: false,
        number_neurons: 5_000_000,
        target_simulator: null,
      })
    ).toBeUndefined();
  });

  it('allows an entity that carries no circuit size', () => {
    expect(getCircuitSimulationLimitBlockReason({})).toBeUndefined();
    expect(
      getCircuitSimulationLimitBlockReason({ has_electrical_cell_models: true })
    ).toBeUndefined();
  });
});

describe('getWorkflowBlockReason', () => {
  const overLimit = biophysical(425_000);

  it('applies the circuit limit to Simulate only', () => {
    expect(getWorkflowBlockReason(overLimit, WorkflowActivityDictValue.simulate)).toBe(
      getCircuitSimulationLimitBlockReason(overLimit)
    );
    expect(getWorkflowBlockReason(overLimit, WorkspaceSection.SimulateWorkflow)).toBeDefined();
    expect(getWorkflowBlockReason(overLimit, WorkflowActivityDictValue.build)).toBeUndefined();
    expect(getWorkflowBlockReason(overLimit, WorkflowActivityDictValue.extract)).toBeUndefined();
    expect(getWorkflowBlockReason(overLimit, WorkspaceSection.ProcessWorkflow)).toBeUndefined();
    expect(getWorkflowBlockReason(overLimit, undefined)).toBeUndefined();
  });

  it('gives the lifecycle reason first, for every activity', () => {
    const draft = { ...overLimit, lifecycle_status: EntityLifecycleStatus.Draft };
    const lifecycleReason = getWorkflowLifecycleBlockReason(draft);

    expect(getWorkflowBlockReason(draft, WorkflowActivityDictValue.simulate)).toBe(lifecycleReason);
    expect(getWorkflowBlockReason(draft, WorkflowActivityDictValue.build)).toBe(lifecycleReason);
  });

  it('greys out a blocked row and leaves an allowed one', () => {
    expect(
      isEntitySelectableForActivity(biophysical(1_000), WorkspaceSection.SimulateWorkflow)
    ).toBe(true);
    expect(isEntitySelectableForActivity(overLimit, WorkspaceSection.SimulateWorkflow)).toBe(false);
    expect(workflowBlockedRowClass(overLimit, WorkspaceSection.SimulateWorkflow)).toBe(
      WORKFLOW_LIFECYCLE_BLOCKED_ROW_CLASS
    );
    expect(workflowBlockedRowClass(overLimit, WorkspaceSection.BuildWorkflow)).toBeUndefined();
  });
});
