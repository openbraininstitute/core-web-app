import { getCircuits } from '@/api/entitycore/queries/model/circuit';
import { CircuitScale, CircuitScaleDictionary } from '@/api/entitycore/types/entities/circuit';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { EntityCoreFields } from '@/entity-configuration/definitions/fields-defs/enums';
import { circuitGridDefinition } from '@/features/data-grid/bindings/entitycore/schemas/circuit';
import { FilterOptionsKind } from '@/features/data-grid/core';
import { SchemaNameDict } from '@/features/scan-config/types';
import { buildCircuitSynapticPhysiologyWorkflow } from '@/features/scan-config/workflow/definitions/build-circuit-synaptic-physiology';
import { buildEmSynapseMappingWorkflow } from '@/features/scan-config/workflow/definitions/build-em-synapse-mapping';
import { buildIonChannelWorkflow } from '@/features/scan-config/workflow/definitions/build-ion-channel';
import { buildMEModelWorkflow } from '@/features/scan-config/workflow/definitions/build-memodel';
import { buildSynaptomeWorkflow } from '@/features/scan-config/workflow/definitions/build-synaptome';
import { createExtracellularRecordingArrayWorkflow } from '@/features/scan-config/workflow/definitions/create-extracellular-recording-array';
import {
  buildEmDenseMorphologyLoader,
  buildMemodelLoader,
} from '@/features/scan-config/workflow/loaders/em-dense-morphology-loader';
import { EM_DENSE_RECONSTRUCTION_DATASET_TYPE } from '@/ui/segments/workflows/browse/prerequisite/em-dataset-cards.constants';
import { EmSynapseMappingDatasetPrerequisiteCards } from '@/ui/segments/workflows/browse/prerequisite/em-synapse-mapping-dataset-cards';

import {
  buildCircuitSynapticPhysiologyConfigureBinding,
  buildEmSynapseMappingConfigureBinding,
  buildIonChannelConfigureBinding,
  buildMEModelConfigureBinding,
  buildSynaptomeConfigureBinding,
  createExtracellularRecordingArrayConfigureBinding,
} from '../scan-config-binding';
import {
  WorkflowBrowseDefaults,
  WorkflowConfigureRoutingDict,
  WorkflowStagePresets,
} from '../types';
import { simulatableCircuitFilters } from './constants';

import type { ICircuit, TCircuitScaleDictionary } from '@/api/entitycore/types/entities/circuit';
import type {
  TBrowsePrerequisite,
  TWorkflowBrowseConfig,
} from '@/ui/segments/workflows/browse/browse-config';
import type { IWorkflowDescriptor } from '../types';

const emSynapseMappingPrerequisite: TBrowsePrerequisite = {
  entityType: EM_DENSE_RECONSTRUCTION_DATASET_TYPE,
  label: 'Choose an em-dense reconstruction dataset',
  required: true,
  shareKey: EM_DENSE_RECONSTRUCTION_DATASET_TYPE,
  autoContinueOnSelect: true,
  presentation: {
    kind: 'custom',
    render: EmSynapseMappingDatasetPrerequisiteCards,
  },
};

/** The scales obi-one's synapse parameterization accepts (its SUPPORTED_CIRCUIT_SCALES). */
const SMALL_SCALE_CIRCUIT_BUILD_SCALES: readonly TCircuitScaleDictionary[] = [
  CircuitScaleDictionary.Single,
  CircuitScaleDictionary.PairNeuron,
  CircuitScaleDictionary.SmallMicrocircuit,
];

/** The scales obi-one calculates recording weights for (its SUPPORTED_CIRCUIT_SCALES). */
const EXTRACELLULAR_RECORDING_ARRAY_BUILD_SCALES: readonly TCircuitScaleDictionary[] = [
  ...SMALL_SCALE_CIRCUIT_BUILD_SCALES,
  CircuitScaleDictionary.Microcircuit,
];

/**
 * obi-one fits about 416,000 neurons in its largest machine, and about 23 million neurons ×
 * electrodes in a task's disk. It refuses larger jobs at launch.
 */
const EXTRACELLULAR_RECORDING_ARRAY_MAX_NEURONS = 400_000;

/** The circuits a build workflow's backend accepts. */
type TCircuitBuildLimits = {
  scales: readonly TCircuitScaleDictionary[];
  maxNeurons?: number;
};

/** The circuit grid, with its Scale filter offering only `scales`. */
function scaleRestrictedCircuitGridDefinition(
  scales: readonly TCircuitScaleDictionary[]
): typeof circuitGridDefinition {
  return {
    ...circuitGridDefinition,
    schema: {
      ...circuitGridDefinition.schema,
      columns: circuitGridDefinition.schema.columns.map((column) =>
        column.id === EntityCoreFields.CircuitScale && column.filter
          ? {
              ...column,
              filter: {
                ...column.filter,
                options: {
                  kind: FilterOptionsKind.Static,
                  items: Object.values(CircuitScale)
                    .filter(({ key }) => scales.includes(key))
                    .map(({ key, label }) => ({ id: key, label })),
                },
              },
            }
          : column
      ),
    },
  };
}

/**
 * The table's filters, kept within the circuits the workflow accepts. Undefined when the user's
 * Scale filter keeps none of its scales: entitycore reads an empty `scale__in` as no filter.
 */
function restrictCircuitFilters(
  filters: Record<string, unknown>,
  { scales, maxNeurons }: TCircuitBuildLimits
): Record<string, unknown> | undefined {
  const requested = filters.scale__in;
  const scaleIn =
    Array.isArray(requested) && requested.length > 0
      ? scales.filter((scale) => requested.includes(scale))
      : [...scales];
  if (scaleIn.length === 0) return undefined;

  const restricted: Record<string, unknown> = { ...filters, scale__in: scaleIn };
  if (maxNeurons !== undefined) {
    const requestedMax = Number(filters.number_neurons__lte);
    restricted.number_neurons__lte =
      filters.number_neurons__lte != null && Number.isFinite(requestedMax)
        ? Math.min(requestedMax, maxNeurons)
        : maxNeurons;
  }
  return restricted;
}

/** Circuit browsing limited to the circuits a build workflow accepts. */
function circuitBuildBrowseConfig(limits: TCircuitBuildLimits) {
  let gridDefinition: typeof circuitGridDefinition | null = null;
  return {
    [ExtendedEntitiesTypeDict.Circuit]: {
      /** Built on demand: this module and the circuit grid schema import each other. */
      get gridDefinitionOverride() {
        gridDefinition ??= scaleRestrictedCircuitGridDefinition(limits.scales);
        return gridDefinition;
      },
      loader: {
        kind: 'custom' as const,
        build:
          () =>
          async ({ filters, withFacets, context }) => {
            const restricted = restrictCircuitFilters(filters, limits);
            if (!restricted) return undefined;
            return getCircuits({ context, withFacets, filters: restricted });
          },
        facets: {
          build:
            () =>
            async ({ filters, context }) => {
              const restricted = restrictCircuitFilters(filters, limits);
              if (!restricted) return undefined;
              const response = await getCircuits({
                context,
                withFacets: true,
                filters: restricted,
              });
              return response?.facets;
            },
        },
      },
    },
  } satisfies TWorkflowBrowseConfig;
}

/** The same limits as {@link circuitBuildBrowseConfig}, for one circuit. */
function acceptsCircuit({ scales, maxNeurons }: TCircuitBuildLimits) {
  return (entity: object) => {
    const circuit = entity as Pick<ICircuit, 'scale' | 'number_neurons'>;
    return (
      scales.includes(circuit.scale) &&
      (maxNeurons === undefined || circuit.number_neurons <= maxNeurons)
    );
  };
}

const smallScaleCircuitLimits: TCircuitBuildLimits = { scales: SMALL_SCALE_CIRCUIT_BUILD_SCALES };

const extracellularRecordingArrayLimits: TCircuitBuildLimits = {
  scales: EXTRACELLULAR_RECORDING_ARRAY_BUILD_SCALES,
  maxNeurons: EXTRACELLULAR_RECORDING_ARRAY_MAX_NEURONS,
};

const smallScaleCircuitBrowseConfig = circuitBuildBrowseConfig(smallScaleCircuitLimits);

const extracellularRecordingArrayBrowseConfig = circuitBuildBrowseConfig(
  extracellularRecordingArrayLimits
);

export const BuildWorkflows: readonly IWorkflowDescriptor[] = [
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.ScanConfigInEditorSelection,
    sourceType: ExtendedEntitiesTypeDict.IonChannelRecording,
    targetType: ExtendedEntitiesTypeDict.IonChannelBuildCampaign,
    label: 'Ion channel',
    launchActionLabel: 'Build ion channel model',
    breadcrumb: {
      root: 'Ion channel build',
    },
    scanConfig: {
      definition: buildIonChannelWorkflow,
      schemaName: SchemaNameDict.IonChannelFittingScanConfig,
      configureBinding: buildIonChannelConfigureBinding(),
    },
    configurationInputs: [{ type: ExtendedEntitiesTypeDict.IonChannelRecording }],
    order: 1,
    disabled: false,
  },
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.ScanConfigInEditorSelection,
    // no input entity type: the source mirrors the target
    sourceType: ExtendedEntitiesTypeDict.MEModelBuildCampaign,
    targetType: ExtendedEntitiesTypeDict.MEModelBuildCampaign,
    label: 'Single neuron',
    launchActionLabel: 'Build ME-model',
    breadcrumb: {
      root: 'Single neuron build',
    },
    configureRouting: WorkflowConfigureRoutingDict.Standalone,
    scanConfig: {
      definition: buildMEModelWorkflow,
      schemaName: SchemaNameDict.MEModelBuildScanConfig,
      configureBinding: buildMEModelConfigureBinding(),
    },
    // the e-model/morphology is picked in the editor, listed so their detail pages can offer this build
    configurationInputs: [
      { type: ExtendedEntitiesTypeDict.Emodel },
      { type: ExtendedEntitiesTypeDict.SynthesizedCellMorphology },
    ],
    order: 2,
    disabled: false,
  },
  // OBI-One form-driven synaptome build. Runs alongside the legacy `SingleNeuronSynaptome`
  // builder: they produce different entity types, so neither replaces the other.
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.ScanConfig,
    sourceType: ExtendedEntitiesTypeDict.Memodel,
    targetType: ExtendedEntitiesTypeDict.BuildSynaptomeCampaign,
    label: 'Synaptome',
    launchActionLabel: 'Build synaptome',
    breadcrumb: {
      root: 'Synaptome build',
      steps: {
        selection: 'Select an ME-model or synaptome',
      },
    },
    scanConfig: {
      definition: buildSynaptomeWorkflow,
      schemaName: SchemaNameDict.BuildSynaptomeScanConfig,
      configureBinding: buildSynaptomeConfigureBinding(),
    },
    configurationInputs: [
      { type: ExtendedEntitiesTypeDict.Memodel, label: 'ME-model' },
      {
        type: ExtendedEntitiesTypeDict.SingleNeuronCircuit,
        label: 'Synaptome',
        filters: simulatableCircuitFilters,
      },
    ],
    requireFilters: true,
    order: 3,
    disabled: false,
  },
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.ScanConfig,
    sourceType: ExtendedEntitiesTypeDict.EmSynapseMappingCampaign,
    targetType: ExtendedEntitiesTypeDict.EmSynapseMappingCampaign,
    hasMultipleSources: true,
    label: 'Electron microscopy circuit',
    // a detail page can't launch it: the inputs are listed from an EM dataset picked on /new first
    acceptsInput: () => false,
    breadcrumb: {
      root: 'Electron microscopy circuit build',
      steps: {
        prerequisite: 'Select electron microscopy dense reconstruction dataset',
        selection: 'Select entities',
      },
    },
    scanConfig: {
      definition: buildEmSynapseMappingWorkflow,
      schemaName: SchemaNameDict.EMSynapseMappingScanConfig,
      configureBinding: buildEmSynapseMappingConfigureBinding(),
    },
    requireFilters: false,
    requireSpecies: false,
    order: 4,
    configurationInputs: [
      {
        type: ExtendedEntitiesTypeDict.UniversalCellMorphology,
        label: 'Cell morphology',
        required: true,
      },
      {
        type: ExtendedEntitiesTypeDict.Memodel,
        label: 'ME-model',
        required: true,
      },
    ],
    // both inputs are scoped to one EMDenseReconstructionDataset: the shared `shareKey`
    // means the user picks the dataset once and it applies to the cell-morphology and the
    // ME-model tables alike, each type still loads its own rows from that dataset
    browseConfig: {
      [ExtendedEntitiesTypeDict.UniversalCellMorphology]: {
        prerequisite: emSynapseMappingPrerequisite,
        loader: {
          kind: 'custom',
          build: buildEmDenseMorphologyLoader,
        },
      },
      [ExtendedEntitiesTypeDict.Memodel]: {
        prerequisite: emSynapseMappingPrerequisite,
        loader: {
          kind: 'custom',
          build: buildMemodelLoader,
        },
      },
    },
    disabled: false,
  },
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.ScanConfig,
    sourceType: ExtendedEntitiesTypeDict.Circuit,
    targetType: ExtendedEntitiesTypeDict.ExtracellularRecordingArrayCampaign,
    label: 'Extracellular recording array',
    launchActionLabel: 'Recording array',
    breadcrumb: {
      root: 'Extracellular recording array build',
      steps: {
        selection: `Select a circuit with up to ${EXTRACELLULAR_RECORDING_ARRAY_MAX_NEURONS.toLocaleString('en-US')} neurons`,
      },
    },
    scanConfig: {
      definition: createExtracellularRecordingArrayWorkflow,
      schemaName: SchemaNameDict.ExtracellularRecordingArrayScanConfig,
      configureBinding: createExtracellularRecordingArrayConfigureBinding(),
    },
    configurationInputs: [{ type: ExtendedEntitiesTypeDict.Circuit }],
    requireFilters: true,
    browseConfig: extracellularRecordingArrayBrowseConfig,
    acceptsInput: acceptsCircuit(extracellularRecordingArrayLimits),
    order: 5,
    disabled: false,
  },
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.ScanConfig,
    sourceType: ExtendedEntitiesTypeDict.Circuit,
    targetType: ExtendedEntitiesTypeDict.CircuitSynapticPhysiologyCampaign,
    label: 'Circuit synaptic physiology',
    launchActionLabel: 'Parameterize synapses',
    breadcrumb: {
      root: 'Circuit synaptic physiology build',
      steps: {
        selection: 'Select a circuit',
      },
    },
    scanConfig: {
      definition: buildCircuitSynapticPhysiologyWorkflow,
      schemaName: SchemaNameDict.SynapseParameterizationScanConfig,
      configureBinding: buildCircuitSynapticPhysiologyConfigureBinding(),
    },
    configurationInputs: [{ type: ExtendedEntitiesTypeDict.Circuit }],
    requireFilters: true,
    browseConfig: smallScaleCircuitBrowseConfig,
    acceptsInput: acceptsCircuit(smallScaleCircuitLimits),
    order: 6,
    disabled: false,
  },
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.DirectConfigure,
    sourceType: ExtendedEntitiesTypeDict.SingleNeuronSynaptome,
    targetType: ExtendedEntitiesTypeDict.SingleNeuronSynaptome,
    order: 7,
    disabled: false,
  },
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.Disabled,
    sourceType: ExtendedEntitiesTypeDict.MemodelCircuit,
    targetType: ExtendedEntitiesTypeDict.MemodelCircuit,
    order: 8,
    disabled: true,
  },
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.Disabled,
    sourceType: ExtendedEntitiesTypeDict.PairedNeuronCircuit,
    targetType: ExtendedEntitiesTypeDict.PairedNeuronCircuit,
    order: 9,
    disabled: true,
  },
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.Disabled,
    sourceType: ExtendedEntitiesTypeDict.SmallMicrocircuit,
    targetType: ExtendedEntitiesTypeDict.SmallMicrocircuit,
    order: 10,
    disabled: true,
  },
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.Disabled,
    sourceType: ExtendedEntitiesTypeDict.Microcircuit,
    targetType: ExtendedEntitiesTypeDict.Microcircuit,
    disabled: true,
  },
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.Disabled,
    sourceType: ExtendedEntitiesTypeDict.Metabolism,
    targetType: ExtendedEntitiesTypeDict.Metabolism,
    disabled: true,
  },
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.Disabled,
    sourceType: ExtendedEntitiesTypeDict.NGVUnit,
    targetType: ExtendedEntitiesTypeDict.NGVUnit,
    disabled: true,
  },
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.Disabled,
    sourceType: ExtendedEntitiesTypeDict.NGVCircuit,
    targetType: ExtendedEntitiesTypeDict.NGVCircuit,
    disabled: true,
  },
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.Disabled,
    sourceType: ExtendedEntitiesTypeDict.BrainRegion,
    targetType: ExtendedEntitiesTypeDict.BrainRegion,
    disabled: true,
  },
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.Disabled,
    sourceType: ExtendedEntitiesTypeDict.BrainSystems,
    targetType: ExtendedEntitiesTypeDict.BrainSystems,
    disabled: true,
  },
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.Disabled,
    sourceType: ExtendedEntitiesTypeDict.WholeBrain,
    targetType: ExtendedEntitiesTypeDict.WholeBrain,
    disabled: true,
  },
];

// past runs also list the ion channel campaigns built before the scan-config editor
export const BuildBrowseWorkflows: readonly IWorkflowDescriptor[] = [
  ...BuildWorkflows,
  {
    ...WorkflowBrowseDefaults,
    ...WorkflowStagePresets.DirectConfigure,
    sourceType: ExtendedEntitiesTypeDict.IonChannelModelingCampaign,
    targetType: ExtendedEntitiesTypeDict.IonChannelModelingCampaign,
    label: 'Ion channel (legacy)',
    legacy: true,
    order: 8,
    disabled: false,
  },
];
