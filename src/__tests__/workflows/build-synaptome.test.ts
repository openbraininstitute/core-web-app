import { describe, expect, it } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { SchemaNameDict } from '@/features/scan-config/types';
import { buildSynaptomeWorkflow } from '@/features/scan-config/workflow/definitions/build-synaptome';
import { WorkflowSeed } from '@/features/scan-config/workflow/seeding/workflow-seed';
import { WorkflowSessionSelectionMode } from '@/features/scan-config/workflow/workflow-session-selection';
import { BuildWorkflows } from '@/ui/segments/workflows/config/activities/build';
import { getTargetType } from '@/ui/segments/workflows/config/helpers';
import {
  buildGeneratedApiUrl,
  memodelCircuitSimulationConfigureBinding,
  resolveBrowseTypeForFromIdType,
  resolveScanConfigFromIdType,
  ScanConfigFromIdType,
} from '@/ui/segments/workflows/config/scan-config-binding';
import { findScanConfigRegistryByDefinition } from '@/ui/segments/workflows/config/scan-config-registry';

import type { ConfigSchema } from '@/features/scan-config/types';

const descriptor = BuildWorkflows.find(
  (workflow) => workflow.targetType === ExtendedEntitiesTypeDict.BuildSynaptomeCampaign
);

// biome-ignore lint/style/noNonNullAssertion: the workflow is registered
const binding = findScanConfigRegistryByDefinition(buildSynaptomeWorkflow)!.configureBinding;

const INPUT_ID = '0198f7f5-3bd0-7a2a-9c6f-1f6f2b1c9a11';

/** trimmed copy of `MEModelSynapticModelPlacementScanConfig` (obi-one), initialize only */
const buildSynaptomeSchema = {
  title: 'MEModelSynapticModelPlacementScanConfig',
  properties: {
    type: { const: 'MEModelSynapticModelPlacementScanConfig', default: '' },
    initialize: {
      ui_element: 'block_single',
      title: 'Postsynaptic neuron',
      properties: {
        me_model: {
          ui_element: 'model_identifier',
          title: 'Postsynaptic ME-model or synaptome',
          anyOf: [
            { properties: { type: { const: ScanConfigFromIdType.MEModelFromID } } },
            {
              properties: {
                type: { const: ScanConfigFromIdType.MEModelWithSynapsesCircuitFromID },
              },
            },
          ],
        },
      },
    },
  },
} as unknown as ConfigSchema;

function seedFrom(
  type:
    | typeof ExtendedEntitiesTypeDict.Memodel
    | typeof ExtendedEntitiesTypeDict.SingleNeuronCircuit
) {
  return new WorkflowSeed().applyTo({
    config: { type: 'MEModelSynapticModelPlacementScanConfig', initialize: { me_model: null } },
    schema: buildSynaptomeSchema,
    sessionSelection: {
      mode: WorkflowSessionSelectionMode.Single,
      item: { type, id: INPUT_ID },
    },
    resolveFromIdType: (browseType) => resolveScanConfigFromIdType(binding, browseType),
  });
}

describe('build synaptome workflow registration', () => {
  it('is registered under the build activity', () => {
    expect(descriptor).toBeDefined();
    expect(descriptor?.sourceType).toBe(ExtendedEntitiesTypeDict.Memodel);
    expect(descriptor?.disabled).toBe(false);
  });

  it('is not gated behind a feature flag', () => {
    expect(descriptor?.requiredFeatures ?? []).toEqual([]);
  });

  it('binds the obi-one MEModelSynapticModelPlacementScanConfig schema and generate endpoint', () => {
    const registry = findScanConfigRegistryByDefinition(buildSynaptomeWorkflow);

    expect(registry?.schemaName).toBe(SchemaNameDict.BuildSynaptomeScanConfig);
    expect(buildGeneratedApiUrl(registry?.configureBinding.generatedApiPath ?? '')).toContain(
      '/generated/me-model-synaptic-model-placement-scan-config-generate-grid'
    );
  });

  it("is the build an ME-model's Build action resolves to", () => {
    const registry = findScanConfigRegistryByDefinition(buildSynaptomeWorkflow);

    expect(registry?.targetType).toBe(ExtendedEntitiesTypeDict.BuildSynaptomeCampaign);
    // the single neuron build picks its inputs in the editor, so no other build takes an ME-model
    expect(getTargetType({ activity: 'build', sourceType: ExtendedEntitiesTypeDict.Memodel })).toBe(
      ExtendedEntitiesTypeDict.BuildSynaptomeCampaign
    );
  });

  it('writes the browsed ME-model into initialize as an MEModelFromID', () => {
    const registry = findScanConfigRegistryByDefinition(buildSynaptomeWorkflow);
    // biome-ignore lint/style/noNonNullAssertion: asserted by the previous expectations
    const binding = registry!.configureBinding;

    expect(resolveScanConfigFromIdType(binding, ExtendedEntitiesTypeDict.Memodel)).toBe(
      ScanConfigFromIdType.MEModelFromID
    );
  });
});

describe('build synaptome from a synaptome', () => {
  it('lists ME-models first and simulatable synaptomes second', () => {
    expect(descriptor?.configurationInputs).toEqual([
      { type: ExtendedEntitiesTypeDict.Memodel, label: 'ME-model' },
      {
        type: ExtendedEntitiesTypeDict.SingleNeuronCircuit,
        label: 'Synaptome',
        filters: { has_electrical_cell_models: true },
      },
    ]);
  });

  it('writes a browsed synaptome into initialize as an MEModelWithSynapsesCircuitFromID', () => {
    expect(resolveScanConfigFromIdType(binding, ExtendedEntitiesTypeDict.SingleNeuronCircuit)).toBe(
      ScanConfigFromIdType.MEModelWithSynapsesCircuitFromID
    );
    expect(seedFrom(ExtendedEntitiesTypeDict.SingleNeuronCircuit).initialize).toEqual({
      me_model: { type: ScanConfigFromIdType.MEModelWithSynapsesCircuitFromID, id_str: INPUT_ID },
    });
  });

  it('still writes a browsed ME-model as an MEModelFromID', () => {
    expect(seedFrom(ExtendedEntitiesTypeDict.Memodel).initialize).toEqual({
      me_model: { type: ScanConfigFromIdType.MEModelFromID, id_str: INPUT_ID },
    });
  });

  it('reads the input type back from the config, for the viewer', () => {
    expect(
      resolveBrowseTypeForFromIdType(binding, ScanConfigFromIdType.MEModelWithSynapsesCircuitFromID)
    ).toBe(ExtendedEntitiesTypeDict.SingleNeuronCircuit);
    expect(resolveBrowseTypeForFromIdType(binding, ScanConfigFromIdType.MEModelFromID)).toBe(
      ExtendedEntitiesTypeDict.Memodel
    );
  });

  it('leaves the type of a single-input workflow to its binding', () => {
    expect(
      resolveBrowseTypeForFromIdType(
        memodelCircuitSimulationConfigureBinding(),
        ScanConfigFromIdType.MEModelFromID
      )
    ).toBeUndefined();
  });
});
