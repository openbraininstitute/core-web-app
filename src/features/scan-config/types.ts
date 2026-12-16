import { z } from 'zod';

// biome-ignore lint/style/useImportType: biome hallucination
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { SectionType } from '@/features/circuit-viewer/section-type';

import type { ErrorObject } from 'ajv';
import type {
  ICellMorphology,
  ICircuit,
  IElectricalCellRecording,
  IIonChannelRecording,
  IMEModel,
  IonChannelModel,
  TEntityTypeDict,
} from '@/api/entitycore/types';
import type { IEModel } from '@/api/entitycore/types/entities/e-model';
import type { IEMCellMesh } from '@/api/entitycore/types/entities/em-cell-mesh';
import type { IEntity } from '@/api/entitycore/types/entities/entity';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { ActivityStatus } from '@/api/entitycore/types/shared/activity';
import type { AssetContentType, IAsset } from '@/api/entitycore/types/shared/global';
import type { TBlockTarget } from '@/features/scan-config/components/rewrite-block-references';
import type { Prettify } from '@/utils/type';

export type SetAtom<Args extends unknown[], Result> = (...args: Args) => Result;

type Primitive = null | boolean | number | string;
export interface ConfigObject {
  [key: string]: ConfigValue | ConfigObject;
}

export type ConfigValue = Primitive | Primitive[] | ConfigObject | ConfigValue[];
export type Config = Record<string, ConfigValue>;

export const SchemaMappingKeyDict = {
  Circuit: 'Circuit',
  IonChannelModel: 'IonChannelModel',
  ElectricalCellRecordings: 'ElectricalCellRecordings',
} as const;

export type TSchemaMappingKey = (typeof SchemaMappingKeyDict)[keyof typeof SchemaMappingKeyDict];

export const ScanConfigActivity = {
  Simulate: 'simulate',
  Extract: 'extract',
  Process: 'process',
  Build: 'build',
  Optimize: 'optimize',
  Validate: 'validate',
} as const;

export type TScanConfigActivity = (typeof ScanConfigActivity)[keyof typeof ScanConfigActivity];

export const BaseScanConfigTabs = {
  configuration: 'configuration',
} as const;

export type TSimulateScanConfigTabs = {
  id: keyof typeof SimulateScanConfigTabs;
  __activity: 'simulate';
};
export type TExtractScanConfigTabs = {
  id: keyof typeof ExtractScanConfigTabs;
  __activity: 'extract';
};
export type TBuildScanConfigTabs = {
  id: keyof typeof BuildScanConfigTabs;
  __activity: 'build';
};

export type TProcessingCampaignMeta = { scan_parameters?: Record<string, unknown> };

export const ProcessScanConfigTabs = {
  ...BaseScanConfigTabs,
  skeletonizations: 'skeletonizations',
  simplifications: 'simplifications',
} as const;

export type TProcessScanConfigTabs = {
  id: keyof typeof ProcessScanConfigTabs;
  __activity: 'process';
};

export type TOptimizeScanConfigTabs = {
  id: keyof typeof OptimizeScanConfigTabs;
  __activity: 'optimize';
};

export type TValidateScanConfigTabs = {
  id: keyof typeof ValidateScanConfigTabs;
  __activity: 'validate';
};

export type TScanConfigTabs =
  | Prettify<TSimulateScanConfigTabs>
  | Prettify<TExtractScanConfigTabs>
  | Prettify<TProcessScanConfigTabs>
  | Prettify<TBuildScanConfigTabs>
  | Prettify<TOptimizeScanConfigTabs>
  | Prettify<TValidateScanConfigTabs>;

export const SimulateScanConfigTabs = {
  ...BaseScanConfigTabs,
  simulations: 'simulations',
} as const;

export const ExtractScanConfigTabs = {
  ...BaseScanConfigTabs,
  extractions: 'extractions',
} as const;

export const BuildScanConfigTabs = {
  ...BaseScanConfigTabs,
  results: 'results',
} as const;

export const OptimizeScanConfigTabs = {
  ...BaseScanConfigTabs,
  optimizations: 'optimizations',
} as const;

export const ValidateScanConfigTabs = {
  ...BaseScanConfigTabs,
  validations: 'validations',
} as const;

export const ScanConfigTabs = {
  [ScanConfigActivity.Simulate]: SimulateScanConfigTabs,
  [ScanConfigActivity.Extract]: ExtractScanConfigTabs,
  [ScanConfigActivity.Process]: ProcessScanConfigTabs,
  [ScanConfigActivity.Build]: BuildScanConfigTabs,
  [ScanConfigActivity.Optimize]: OptimizeScanConfigTabs,
  [ScanConfigActivity.Validate]: ValidateScanConfigTabs,
} as const;

export const ScanConfigDefaultTab = {
  id: SimulateScanConfigTabs.configuration,
  __activity: ScanConfigActivity.Simulate,
} as const;

export type SimExecStatusMap = Map<string, ActivityStatus>;
export type TabType = 'configuration' | 'simulations';

export const SchemaNameDict = {
  // simulation
  CircuitSimulationScanConfig: 'CircuitSimulationScanConfig',
  Brian2CircuitSimulationScanConfig: 'Brian2CircuitSimulationScanConfig',
  LearningEngineCircuitSimulationScanConfig: 'LearningEngineCircuitSimulationScanConfig',
  NestCircuitSimulationScanConfig: 'NestCircuitSimulationScanConfig',
  MEModelSimulationScanConfig: 'MEModelSimulationScanConfig',
  MEModelWithSynapsesCircuitSimulationScanConfig: 'MEModelWithSynapsesCircuitSimulationScanConfig',
  IonChannelModelSimulationScanConfig: 'IonChannelModelSimulationScanConfig',
  // extraction
  CircuitExtractionScanConfig: 'CircuitExtractionScanConfig',
  EModelEFeatureExtractionScanConfig: 'EModelEFeatureExtractionScanConfig',
  // build
  EMSynapseMappingScanConfig: 'EMSynapseMappingScanConfig',
  ExtracellularRecordingArrayScanConfig: 'CreateExtracellularRecordingArrayScanConfig',
  BuildSynaptomeScanConfig: 'MEModelSynapticModelPlacementScanConfig',
  SynapseParameterizationScanConfig: 'SynapseParameterizationScanConfig',
  IonChannelFittingScanConfig: 'IonChannelFittingScanConfig',
  MEModelBuildScanConfig: 'MEModelBuildScanConfig',
  // processing
  SkeletonizationScanConfig: 'SkeletonizationScanConfig',
  CircuitSimplificationScanConfig: 'CircuitSimplificationScanConfig',
  // optimization
  EModelOptimizationScanConfig: 'EModelOptimizationScanConfig',
  // validation
  EModelValidationScanConfig: 'EModelValidationScanConfig',
} as const;

export type SchemaName = (typeof SchemaNameDict)[keyof typeof SchemaNameDict];

export type TRootElement = {
  description: string;
  title: string;
  group: string;
  group_order: number;
  /** when true, the root element is not rendered in the left column */
  ui_hidden?: boolean;
};

export const ScanConfigUIElementDict = {
  // blocks
  BlockUnion: 'block_union',
  BlockSingle: 'block_single',
  BlockInfo: 'block_info',
  BlockDictionary: 'block_dictionary',
  // components
  StringInput: 'string_input',
  DistanceFunctionInput: 'distance_function_input',
  DistanceFunctionInputNullable: 'distance_function_input_nullable',
  ModelIdentifier: 'model_identifier',
  FloatParameterSweep: 'float_parameter_sweep',
  IntParameterSweep: 'int_parameter_sweep',
  Reference: 'reference',
  EntityPropertyDropdown: 'entity_property_dropdown',
  NeuronIds: 'neuron_ids',
  BooleanInput: 'boolean_input',
  DiscreteProbabilities: 'discrete_probabilities',
  ionChannelVariableModificationBySectionList: 'ion_channel_variable_modification_by_section_list',
  IonChannelVariableModificationByNeuron: 'ion_channel_variable_modification_by_neuron',
  ModelSelectorSingle: 'model_selector_single',
  SelectRecordableIonChannelVariable: 'select_recordable_ion_channel_variable',
  VoltageDuration: 'voltage_duration',
  ModelIdentifierMultiple: 'model_identifier_multiple',
  ModelIdentifierGrouped: 'model_identifier_grouped',
  StringSelection: 'string_selection',
  StringSelectionEnhanced: 'string_selection_enhanced',
  StringListInput: 'string_list_input',
  StringListOptional: 'string_list_optional',
  FloatInput: 'float_input',
  Stochasticity: 'stochasticity',
  NeuronPropertyFilter: 'neuron_property_filter',
  NeuronSetCombination: 'neuron_set_combination',
  MorphologySectionTypeSelection: 'morphology_section_type_selection',
  FloatOptional: 'float_optional',
  SelectEFeaturesByProtocol: 'select_efeatures_by_protocol',
  MorphologyLocationSelection: 'morphology_location_selection',
  PerNeuronMorphologyLocationSelection: 'per_neuron_morphology_location_selection',
  TaskResultSelector: 'task_result_selector',
  EtypeSelector: 'etype_selector',
  EModelOptimisationParameters: 'emodel_optimisation_parameters',
  AxonModifier: 'axon_modifier',
  DistributionParameterList: 'distribution_parameter_list',
  Object: 'object',
  IonChannelModelProperties: 'ion_channel_model_properties',
} as const;

export type TScanConfigUIElementDict =
  (typeof ScanConfigUIElementDict)[keyof typeof ScanConfigUIElementDict];

export const NeuronalManipulationTypeDict = {
  CircuitByNeuron: 'CircuitByNeuronMechanismVariableNeuronalManipulation',
  CircuitBySectionList: 'CircuitBySectionListMechanismVariableNeuronalManipulation',
  ByNeuron: 'ByNeuronMechanismVariableNeuronalManipulation',
  BySectionList: 'BySectionListMechanismVariableNeuronalManipulation',
} as const;

export const CIRCUIT_NEURONAL_MANIPULATION_SOURCE_FIELD = 'neuron_set';

/** The root section that holds the neuron sets. */
export const NEURON_SETS_SECTION = 'neuron_sets';

/** The part of the schema that the config commands read. */
export type TConfigSchemaProperties = Pick<ConfigSchema, 'properties'>;

export type TConfigUpdate = Config | ((previous: Config) => Config);

export interface IScanConfigStore {
  getSnapshot: () => Config;
  subscribe: (listener: () => void) => () => void;
  /** An updater runs on the latest config, so updates made in a row never overwrite each other. */
  set: (update: TConfigUpdate) => void;
}

/** The schema errors of the config, or `null` when it is valid. */
export type TConfigErrors = ErrorObject[] | null;

export type TBlockState = Record<string, ConfigValue>;

/** One block of the config, as a store of its own: what the fields of that block read and write. */
export interface IBlockScope {
  getSnapshot: () => TBlockState;
  subscribe: (listener: () => void) => () => void;
  /** The updater runs on the latest block, so updates made in a row never overwrite each other. */
  update: (updater: (previous: TBlockState) => TBlockState) => void;
}

/** Sets the value of one field; `undefined` removes its key. */
export type TSetFieldValue = (next: ConfigValue | undefined) => void;

/** The name and block type of one entry of a section. */
export type TEntrySummary = { name: string; type: string | undefined };

/** The issues that fields report themselves, by path (`/section/entry/field`). */
export interface IReportedIssues {
  getSnapshot: () => ReadonlyMap<string, string>;
  subscribe: (listener: () => void) => () => void;
  /** Sets the message of a path, or removes the path when there is no message. */
  report: (path: string, message: string | undefined) => void;
}

/** One issue of the form at a field (`/section/field`, `/section/entry/field`) or at an entry. */
export type TFieldIssue = { path: string; message: string };

/** How the scanned fields of a config combine: every combination, or paired by position. */
export const ScanType = { Grid: 'grid', Coupled: 'coupled' } as const;
export type TScanType = (typeof ScanType)[keyof typeof ScanType];

/** The root field of obi-one's scan configs that holds the scan type. */
export const SCAN_TYPE_KEY = 'scan_type';

/** A field of the config that holds a list where the schema also takes one value. */
export interface IScanDimension {
  path: readonly (string | number)[];
  root: string;
  /** The dictionary entry holding it; empty for a block with a form of its own. */
  entry: string;
  /** The entry's name, or the title of the root element. */
  owner: string;
  label: string;
  values: readonly unknown[];
}

/** Every issue of the form: the schema errors, per field too, and the issues that fields report. */
export interface IScanConfigIssues {
  getErrors: () => TConfigErrors;
  getFieldIssues: () => TFieldIssue[];
  reported: IReportedIssues;
}

const CircuitNeuronalManipulationTypes: ReadonlySet<string> = new Set([
  NeuronalManipulationTypeDict.CircuitByNeuron,
  NeuronalManipulationTypeDict.CircuitBySectionList,
]);

/**
 * Whether a `neuronal_manipulations` variant `type.const` is Circuit-scoped.
 *
 * @param typeConst - Variant discriminator from the block state/schema.
 * @returns `true` for Circuit variants (neuron-set scoped); `false` for MEModel variants.
 */
export function isCircuitNeuronalManipulationType(typeConst: string | undefined): boolean {
  return typeof typeConst === 'string' && CircuitNeuronalManipulationTypes.has(typeConst);
}
export interface StringInput extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.StringInput;
}

export interface DistanceFunctionInputField extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.DistanceFunctionInput;
  /** `max_length` of the function string; sits at the schema root for the non-nullable field. */
  maxLength?: number;
}

/**
 * Nullable distance function (`str | None`): the string branch (carrying `maxLength`) comes
 * first, the null branch second. The two elements differ only in where `maxLength` lives, so the
 * frontend reads it from a fixed position without branching per field.
 */
export interface DistanceFunctionInputNullableField extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.DistanceFunctionInputNullable;
  anyOf: [{ type: 'string'; maxLength?: number }, { type: 'null' }];
}

export interface ModelIdentifier extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.ModelIdentifier;
}

/**
 * The parameter list of a custom distance-dependent distribution. One row per extra `{placeholder}`
 * in the sibling `function` field (anything other than `{value}`, `{distance}`, `{step_begin}` and
 * `{step_end}`), together with the fixed value / bounds the optimisation uses for it. The function
 * is the single source of truth: the editor reads the names from it, the user only fills in values.
 * The value is an array of `{ name, value }` where `value` is an `OptimizationValue`.
 */
export interface DistributionParameterListField extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.DistributionParameterList;
}

export interface TModelIdentifierMultiple extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.ModelIdentifierMultiple;
}

export interface TModelIdentifierGrouped extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.ModelIdentifierGrouped;
}
export interface FloatParameterSweep extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.FloatParameterSweep;
  anyOf: [
    {
      type: 'number';
      minimum?: number;
      maximum?: number;
      exclusiveMinimum?: number;
      exclusiveMaximum?: number;
    },
    {
      type: 'array';
      items: {
        type: 'number';
        minimum?: number;
        maximum?: number;
        exclusiveMinimum?: number;
        exclusiveMaximum?: number;
      };
    },
  ];
}

export interface IntParameterSweep extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.IntParameterSweep;
  anyOf: [
    {
      type: 'integer';
      minimum?: number;
      maximum?: number;
      exclusiveMinimum?: number;
      exclusiveMaximum?: number;
    },
    {
      type: 'array';
      items: {
        type: 'integer';
        minimum?: number;
        maximum?: number;
        exclusiveMinimum?: number;
        exclusiveMaximum?: number;
      };
    },
  ];
}

/**
 * A nullable float. `null` is meaningful rather than empty: it means the value is not set at
 * this level, so the one below it in the cascade applies (feature > protocol > global, and
 * finally the tool's own default).
 */
export interface FloatOptional extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.FloatOptional;
  anyOf: [
    {
      type: 'number';
      minimum?: number;
      maximum?: number;
      exclusiveMinimum?: number;
      exclusiveMaximum?: number;
    },
    { type: 'null' },
  ];
}

/** A required, non-nullable single number (`{ type: 'number' }`, no sweep, no null). */
export interface FloatInput extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.FloatInput;
  type: 'number';
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
}

/**
 * The object behind the per-protocol e-feature picker. One widget renders the whole thing, so
 * the nested fields carry no `ui_element` of their own.
 */
export interface TSelectEFeaturesByProtocol extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.SelectEFeaturesByProtocol;
  type: 'object';
  property_endpoints?: string;
}

/**
 * A fixed-shape object: a closed set of declared properties, each rendered by its own nested
 * block-element `ui_element`. Becomes a plain dict; keys are written individually.
 */
export interface ObjectElement extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.Object;
  type: 'object';
  additionalProperties: false;
  properties: Record<string, ParamSchema> & { type?: Type };
}

/** The properties an ion channel model is registered with; one widget renders the object. */
export interface TIonChannelModelProperties extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.IonChannelModelProperties;
}

export interface Reference extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.Reference;
  reference_types: Array<string>;
  /** Identifies a tag-specific default. */
  reference_tag?: string;
  anyOf?: Array<
    | {
        title?: string;
        allowed_block_types?: Array<string>;
        properties?: { type?: { const?: string } };
        [key: string]: unknown;
      }
    | { type: 'null' }
  >;
}

export interface EntityPropertyDropdown extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.EntityPropertyDropdown;
  entity_type: string;
  property: string;
  property_filter_key?: string;
}
export interface ModelSelectorSingle extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.ModelSelectorSingle;
  model_selector_entity_type: TEntityTypeDict;
  model_selector_property_filter: Record<string, any>;
  properties: {
    id_str: {
      type: string;
      title: string;
      description: string;
    };
    type: {
      type: string;
      const: 'IonChannelModelFromID';
      title: string;
      default: 'IonChannelModelFromID';
    };
  };
}

export interface TaskResultSelector extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.TaskResultSelector;
  /** entitycore task_result_type (double-underscore), e.g. `efeature_extraction__result` */
  task_result_type: string;
  /** dereferenced `$ref: TaskResultFromID` — supplies the stored ref's `type` const */
  properties: {
    id_str: {
      type: string;
      title: string;
      description: string;
    };
    type: {
      type: string;
      const: 'TaskResultFromID';
      title: string;
      default: 'TaskResultFromID';
    };
  };
}

export interface ETypeSelectorField extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.EtypeSelector;
  /** dereferenced `$ref: ETypeClassFromID` — supplies the stored ref's `type` const */
  properties: {
    id_str: {
      type: string;
      title: string;
      description: string;
    };
    type: {
      type: string;
      const: 'ETypeClassFromID';
      title: string;
      default: 'ETypeClassFromID';
    };
  };
}

export interface SelectRecordableIonChannelVariable extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.SelectRecordableIonChannelVariable;
  property: string;
  property_group: string;
  properties: {
    ion_channel_id: {
      anyOf: [{ type: 'string'; format: 'uuid'; description: string }, { type: 'null' }];
      title: string;
    };
    variable_name: {
      type: 'string';
      title: string;
      description: string;
    };
    type: {
      type: 'string';
      const: 'IonChannelVariableForRecording';
      title: string;
      default: 'IonChannelVariableForRecording';
    };
  };
}

export interface NeuronIds extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.NeuronIds;
}

export interface MorphologySectionTypeSelection extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.MorphologySectionTypeSelection;
  property: string;
  /** key into `schema.property_endpoints` resolving the discovery endpoint (`MorphologySource`) */
  property_group: string;
}
export interface IonChannelRangeVariableModification extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.ionChannelVariableModificationBySectionList;
  description: string;
  property?: string;
  /** Key into `schema.property_endpoints` (typically `"NeuronalManipulation"`). */
  property_group?: string;
  /** Sibling field that scopes the Circuit fetch (e.g. `neuron_set`). */
  property_source_field?: string;
  title: string;
  type: 'object';
  properties: {
    modification: any;
    neuron_set: any;
    type: Type;
  };
}

export interface IonChannelGlobalVariableModification extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.IonChannelVariableModificationByNeuron;
  description: string;
  title: string;
  property?: string;
  /** Key into `schema.property_endpoints` (typically `"NeuronalManipulation"`). */
  property_group?: string;
  /** Sibling field that scopes the Circuit fetch (e.g. `neuron_set`). */
  property_source_field?: string;
  type: 'object';
  properties: {
    modification: any;
    neuron_set: any;
    type: Type;
  };
}

export interface BooleanInput extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.BooleanInput;
  true_label?: string;
  false_label?: string;
}

/**
 * Enhanced string selection: a dropdown where each enum value can carry a custom title, a
 * description and/or a LaTeX representation. Per the obi-one spec, `title_by_key` is provided
 * together with at least one of `description_by_key` / `latex_by_key`, each holding a value for
 * every enum key.
 */
/** Plain single-select over `enum` — a simple dropdown with no per-option content. */
export interface StringSelection extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.StringSelection;
  enum: string[];
}

/**
 * Stochasticity toggle. Rendered as a boolean input via a thin wrapper over `BooleanInput`; the
 * schema's `anyOf` also permits a protocol-name list, but the UI edits the boolean case.
 */
export interface Stochasticity extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.Stochasticity;
}

/** Free-form editable list of strings (`{ type: 'array', items: { type: 'string' } }`). */
export interface StringListInput extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.StringListInput;
}

/** Nullable list of strings (`anyOf: [{ array of string }, { null }]`); `null` means unset. */
export interface StringListOptional extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.StringListOptional;
  anyOf: [{ type: 'array'; items: { type: 'string' } }, { type: 'null' }];
}

export interface StringSelectionEnhanced extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.StringSelectionEnhanced;
  enum: string[];
  title_by_key?: Record<string, string>;
  description_by_key?: Record<string, string>;
  latex_by_key?: Record<string, string>;
}

/**
 * Axon replacement strategy picker. Structurally identical to `string_selection_enhanced` (the
 * `enum` is inlined from the `AxonModifier` schema at dereference time, alongside the
 * `title_by_key` / `description_by_key` maps); it just carries its own `ui_element` so the schema
 * can flag the field. Rendered by a thin wrapper over `StringSelectionEnhanced`.
 */
export interface AxonModifier extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.AxonModifier;
  enum: string[];
  title_by_key?: Record<string, string>;
  description_by_key?: Record<string, string>;
}

export interface VoltageDuration extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.VoltageDuration;
  items: {
    properties: {
      duration: FloatParameterSweep;
      voltage: FloatParameterSweep;
    };
  };
}

/**
 * A list of `{ section_id, offset }` rows — one morphology location each.
 *
 * `section_id` is SONATA numbering (0 = soma), the same id the circuit viewer reports as
 * `sonata_section_id`, so a viewer selection can be written straight into a row.
 */
export interface IMorphologyLocationSelection extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.MorphologyLocationSelection;
  items: {
    properties: {
      section_id: { title?: string; description?: string; minimum?: number };
      offset: {
        title?: string;
        description?: string;
        minimum?: number;
        maximum?: number;
      };
    };
  };
}

/**
 * A list of `{ node_id, section_id, offset }` rows: one location each, on the neuron it names.
 *
 * The multi-neuron counterpart of {@link IMorphologyLocationSelection}. `node_id` is the SONATA
 * node id within the population on show, taken from the cell the viewer pick landed on.
 */
export interface IPerNeuronMorphologyLocationSelection extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.PerNeuronMorphologyLocationSelection;
  items: {
    properties: IMorphologyLocationSelection['items']['properties'] & {
      node_id: { title?: string; description?: string; minimum?: number };
    };
  };
}

export interface DiscreteProbabilities extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.DiscreteProbabilities;
  items: { type: 'integer' };
}

export interface NeuronPropertyFilter extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.NeuronPropertyFilter;
  population_source_dropdown_key: string;
}

export interface NeuronSetCombination extends TBlockElement {
  ui_element: typeof ScanConfigUIElementDict.NeuronSetCombination;
  reference_types: Array<string>;
  /** Identifies a tag-specific default. */
  reference_tag?: string;
}

export interface IBlockUnion extends TRootElement {
  ui_element: typeof ScanConfigUIElementDict.BlockUnion;
  /** the property name used to block between variants (defaults to 'type') */
  discriminator?: string | { propertyName: string; mapping?: Record<string, string> };
  /** array of possible variant schemas */
  oneOf: TBlock[];
}

/** root-level block union (single value that can be one of several types) */
export interface IRootBlockUnion extends TRootElement, IBlockUnion {}

/**
 * E-Model optimisation parameters. A fully custom root element: the tab *layout* is hardcoded on
 * the frontend (a single "Mechanisms" outer tab with fixed inner tabs), but the individual field
 * schemas (e.g. `mechanisms.ion_channel_models`) are still read from `properties` — so the bespoke
 * tab components render real schema-driven widgets rather than duplicating the schema.
 */
/**
 * A selectable section-list choice offered by the E-Model optimisation parameters schema
 * (`base_parameters.choices`). Unavailable choices carry a `disabled_reason` explaining why.
 */
export type TEModelSectionListChoice = {
  /** stable identifier used as the config value (e.g. `all`, `somatic`) */
  name: string;
  /** human-readable label for display */
  label: string;
  /** longer explanation of which sections the choice covers */
  description: string;
  /** ordering hint for display, ascending */
  display_order: number;
  /** whether the choice can be selected */
  available: boolean;
  /** availability tag mirroring `available` (`'available'` | `'unavailable'`) */
  availability: string;
  /** why the choice is disabled; present only when `available` is `false` */
  disabled_reason?: string;
};

export interface IEModelOptimisationParameters extends TRootElement {
  ui_element: typeof ScanConfigUIElementDict.EModelOptimisationParameters;
  properties: {
    mechanisms: {
      properties: {
        ion_channel_models: TModelIdentifierMultiple;
      };
    };
    /** Base and passive parameters, including the section-list `choices` to render. */
    base_parameters: {
      choices: TEModelSectionListChoice[];
    };
    /** Global parameters; the schema default holds the `v_init` and `celsius` entries. */
    global_parameters: {
      default: Record<string, ConfigValue>;
    };
  };
}

/** Hardcoded inner tabs of the E-Model optimisation parameters "Mechanisms" section. */
export const EModelOptimisationMechanismsTabs = {
  MechanismSelection: 'mechanism_selection',
  RegionAssignment: 'region_assignment',
  ParametersSelection: 'parameters_selection',
  GlobalParameters: 'global_parameters',
} as const;

export type TEModelOptimisationMechanismsTab =
  (typeof EModelOptimisationMechanismsTabs)[keyof typeof EModelOptimisationMechanismsTabs];

/** Label per inner tab, in display order. */
export const EMODEL_OPTIMISATION_MECHANISMS_TABS: ReadonlyArray<{
  key: TEModelOptimisationMechanismsTab;
  label: string;
}> = [
  {
    key: EModelOptimisationMechanismsTabs.MechanismSelection,
    label: 'Mechanism Selection',
  },
  {
    key: EModelOptimisationMechanismsTabs.RegionAssignment,
    label: 'Region Assignment',
  },
  {
    key: EModelOptimisationMechanismsTabs.ParametersSelection,
    label: 'Parameters Selection',
  },
  {
    key: EModelOptimisationMechanismsTabs.GlobalParameters,
    label: 'Global Parameters',
  },
];

export type TBlockElement = {
  default?: ConfigValue;
  title: string;
  description: string;
  units?: string;
  ui_hidden?: boolean;
};

export type ParamSchema =
  | StringInput
  | DistanceFunctionInputField
  | DistanceFunctionInputNullableField
  | DistributionParameterListField
  | ModelIdentifier
  | TModelIdentifierMultiple
  | TModelIdentifierGrouped
  | FloatParameterSweep
  | IntParameterSweep
  | FloatOptional
  | TSelectEFeaturesByProtocol
  | TIonChannelModelProperties
  | Reference
  | NeuronIds
  | EntityPropertyDropdown
  | BooleanInput
  | IonChannelRangeVariableModification
  | IonChannelGlobalVariableModification
  | ModelSelectorSingle
  | TaskResultSelector
  | ETypeSelectorField
  | SelectRecordableIonChannelVariable
  | MorphologySectionTypeSelection
  | IMorphologyLocationSelection
  | IPerNeuronMorphologyLocationSelection
  | VoltageDuration
  | StringSelection
  | DiscreteProbabilities
  | StringSelectionEnhanced
  | StringListInput
  | StringListOptional
  | FloatInput
  | ObjectElement
  | AxonModifier
  | Stochasticity
  | NeuronPropertyFilter
  | NeuronSetCombination;

export type TBlock = {
  title: string;
  description: string;
  /** Initial key the UI suggests when adding this block to a dictionary (obi-one metadata). */
  default_name?: string;
  properties: Record<string, ParamSchema> & { type: Type };
  required?: string[];
  block_usability_entity_dependent: boolean;
  block_usability_dictionary?: {
    false_message: string;
    property: string;
    property_group: string;
  };
};

export interface IBlockSingle extends TRootElement, TBlock {
  /** `block_info` is laid out and edited as a `block_single`. */
  ui_element: typeof ScanConfigUIElementDict.BlockSingle | typeof ScanConfigUIElementDict.BlockInfo;
  additionalProperties: false;
  required?: string[];
}

/** Whether a root element holds one block with a form of its own: a `block_single` or a `block_info`. */
export function isSingleBlockElement(element: { ui_element?: string }): element is IBlockSingle {
  return (
    element.ui_element === ScanConfigUIElementDict.BlockSingle ||
    element.ui_element === ScanConfigUIElementDict.BlockInfo
  );
}

/** The campaign's name and description, asked for as the campaign is generated. */
export interface ICampaignInfo {
  campaign_name: string;
  campaign_description: string;
}

export interface IBlockDictionary extends TRootElement {
  ui_element: typeof ScanConfigUIElementDict.BlockDictionary;
  reference_types: Array<string>;
  singular_name: string;
  additionalProperties: {
    oneOf: Array<TBlock>;
  };
}

export type ConfigSchema = {
  additionalProperties: false;
  default_block_reference_labels: Record<string, string>;
  /** Tag-specific default blocks, keyed by `reference_tag`. */
  reference_tag_defaults?: Record<string, { name: string; block?: Record<string, unknown> }>;
  description: string;
  group_order: string[];
  properties: Record<
    string,
    | IBlockSingle
    | IBlockDictionary
    | IRootBlockUnion
    | IEModelOptimisationParameters
    | IRootValueField
  > & {
    type: Type;
  };
  title: string;
  property_endpoints: Record<string, string>;
};

type Type = {
  const: string;
  default: string;
};

export function isType(v: TRootElement | Type | TBlockElement | IRootValueField): v is Type {
  return 'const' in v;
}

/** A root field that holds one value rather than blocks, such as the hidden `scan_type`. */
export interface IRootValueField {
  ui_element?: undefined;
  ui_hidden?: boolean;
  title?: string;
  description?: string;
  default?: Primitive;
  type?: string;
  enum?: Primitive[];
  anyOf?: Array<{ type?: string; enum?: Primitive[] }>;
}

export function isRootValueField(
  v: ConfigSchema['properties'][string] | Type
): v is IRootValueField {
  return !isType(v) && !v.ui_element;
}

/** A root element that holds blocks: any but the `type` constant and value fields. */
export type TRootBlockElement = Exclude<ConfigSchema['properties'][string], IRootValueField | Type>;

export function isRootBlockElement(
  v: ConfigSchema['properties'][string] | Type
): v is TRootBlockElement {
  return !isType(v) && !!v.ui_element;
}

/** Whether a root field accepts `null`, which is then its default. */
export function acceptsNull(field: IRootValueField): boolean {
  return field.type === 'null' || !!field.anyOf?.some((branch) => branch.type === 'null');
}

/** Whether a root section is one block (`block_single`, `block_info`), not a dictionary or a union. */
export function isRootBlock(schema: TConfigSchemaProperties, key: string): boolean {
  const element = schema.properties?.[key];
  return !!element && isSingleBlockElement(element);
}

export const ActivityCustomFileRenderer = {
  MiniDetailView: 'mini-detail-view',
  Default: 'default',
  TaskConfigurationViewer: 'task-configuration-viewer',
  TaskLogsViewer: 'task-logs-viewer',
} as const;

export type TActivityCustomFileRenderer =
  (typeof ActivityCustomFileRenderer)[keyof typeof ActivityCustomFileRenderer];

/** Fields shared by every input/output row, regardless of how it is rendered. */
type TActivityCustomFileBase = {
  id?: string;
  entity: IEntity;
  name?: string;
};

/**
 * A row backed by a concrete asset: a file opened in a viewer, or a log stream backed by a
 * synthetic asset. Rendered from the asset.
 */
export type TAssetBackedFile = TActivityCustomFileBase & {
  renderer:
    | typeof ActivityCustomFileRenderer.Default
    | typeof ActivityCustomFileRenderer.TaskConfigurationViewer
    | typeof ActivityCustomFileRenderer.TaskLogsViewer;
  asset: IAsset;
  assetPath?: string;
  enforcedRenderType?: AssetContentType;
};

/**
 * A row that stands for an entity, opened in its mini-detail view. It carries no asset: an e-model
 * or me-model is rendered from the record and its `dataType`, not from a file — refs only carry the
 * entitycore type, so `dataType` is the extended type to render under.
 */
export type TEntityMiniDetailFile = TActivityCustomFileBase & {
  renderer: typeof ActivityCustomFileRenderer.MiniDetailView;
  dataType: TExtendedEntitiesTypeDict;
};

export type TActivityCustomFile = TAssetBackedFile | TEntityMiniDetailFile;

/** True for a row backed by a file asset; false for an entity mini-detail row. */
export function isAssetBackedFile(file: TActivityCustomFile): file is TAssetBackedFile {
  return file.renderer !== ActivityCustomFileRenderer.MiniDetailView && 'asset' in file;
}

const Point3DSchema = z.tuple([z.number(), z.number(), z.number()]);

export const SectionSchema = z.object({
  id: z.string(),
  /**
   * SONATA global section id: 0 for the soma, then nrn_order neurites — the id
   * `IMorphologyLocationPoint.section_id` expects. `id` above is OBI-One's raw morphio id
   * and is only meaningful for parent/child linking within the same response.
   *
   * Optional on purpose: OBI-One only started reporting it alongside the `nrn_order`
   * fix, and a required field here would make `SectionsArraySchema.parse` throw against
   * an older deployment, taking the whole circuit viewer down for a field nothing
   * renders yet. Tighten to required once every environment serves it.
   */
  sonata_section_id: z.number().int().optional(),
  parent_id: z.string().nullable(),
  type: z.enum(SectionType),
  points: z.array(Point3DSchema),
  radii: z.array(z.number()),
});

export const SectionsArraySchema = z.array(SectionSchema);
export type Sections = z.infer<typeof SectionsArraySchema>;

export type Cell = {
  id: string;
  center: [number, number, number];
  orientation: [number, number, number, number];
  somaRadius: number;
  color: string;
};

export type TSupportedEntitiesForScanConfiguration =
  | ICircuit
  | IMEModel
  | IEModel
  | IonChannelModel
  | ICellMorphology
  | IEMCellMesh
  | IElectricalCellRecording
  | IIonChannelRecording;

export type TSupportedEntityTypesForScanConfiguration =
  | typeof ExtendedEntitiesTypeDict.Circuit
  | typeof ExtendedEntitiesTypeDict.Memodel
  | typeof ExtendedEntitiesTypeDict.MemodelCircuit
  | typeof ExtendedEntitiesTypeDict.SingleNeuronCircuit
  | typeof ExtendedEntitiesTypeDict.IonChannelModel
  | typeof ExtendedEntitiesTypeDict.EMCellMesh
  | typeof ExtendedEntitiesTypeDict.CellMorphology
  | typeof ExtendedEntitiesTypeDict.UniversalCellMorphology
  | typeof ExtendedEntitiesTypeDict.ElectricalCellRecording
  | typeof ExtendedEntitiesTypeDict.Emodel
  | typeof ExtendedEntitiesTypeDict.IonChannelRecording
  | typeof ExtendedEntitiesTypeDict.WholeBrain;

/** Opens a dictionary's variant picker; `onCreated` runs once a variant is picked there. */
export type TAddNewEntry = (
  rootElement: string,
  onCreated: (entry: string, block: Record<string, unknown>) => void
) => void;

/** Hands the pending add-new request for `rootElement` to its picker, once. */
export type TTakeAddNewRequest = (rootElement: string) => {
  onCreated: (entry: string, block: Record<string, unknown>) => void;
} | null;

/** Who references whom in one config, keyed by `${dictionary}\n${name}`; a single block has name ''. */
export type TBlockReferenceIndex = {
  usedBy: Map<string, TBlockTarget[]>;
  dependsOn: Map<string, TBlockTarget[]>;
};

/** Selects a block and shows its form, as picking it in the list does. */
export type TOpenBlock = (rootElement: string, entry: string) => void;
