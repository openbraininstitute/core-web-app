import { CircuitScaleDictionary } from '@/api/entitycore/types/entities/circuit';
import {
  ExtendedEntitiesTypeDict,
  type TExtendedEntitiesTypeDict,
} from '@/api/entitycore/types/extended-entity-type';
import {
  BuildScanConfigTabs,
  type Config,
  type ConfigSchema,
  type ConfigValue,
  ExtractScanConfigTabs,
  type NeuronPropertyFilter,
  OptimizeScanConfigTabs,
  ProcessScanConfigTabs,
  ScanConfigActivity,
  type SchemaName,
  SchemaNameDict,
  SimulateScanConfigTabs,
  type TInputPopulations,
  type TScanConfigActivity,
  type TScanConfigTabs,
  type TSynapseGroupClash,
  ValidateScanConfigTabs,
} from '@/features/scan-config/types';

import type { ParsedCircuitConfig } from '@/features/circuit-nodes/types';
import type { TSchemaMappingConfiguration } from '@/features/scan-config/components/hooks/schema';

export {
  buildActivityStatusMap,
  findLatestExecutionForEntity,
} from '@/features/task-runner/status';

import { omit } from 'es-toolkit';
import { get } from 'es-toolkit/compat';
import { match } from 'ts-pattern';
import z from 'zod';

import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import { isBiophysical } from '@/features/circuit-nodes/population-utils';
import {
  INVALID_CONFIGURATION_ERROR_CODE,
  isPlainObject,
  LEGACY_SIMULATION_ERROR_CODE,
  type TScanConfigErrorCode,
} from '@/features/scan-config/components/utils';
import { SYNAPSE_GROUPS_BLOCK, SynapseGroupClashKind } from '@/features/scan-config/constants';
import { messages } from '@/i18n/en/scan-config';
import { EntityTypeCatalog } from '@/ui/segments/workflows/config/entity-types';

import { entityTypeForScanConfigFromIdType } from './workflow/workflow-schema-selection';

/**
 * All valid config keys the AI agent state can hold.
 */
export const VALID_AI_CONFIG_KEYS = [
  'circuit_simulation_config',
  'me_model_simulation_config',
  'me_model_with_synapses_simulation_config',
  'ion_channel_model_simulation_config',
  'skeletonization_config',
  'em_synapse_mapping_config',
  // Appended rather than inserted: findConfigKeyInState returns the FIRST non-null match,
  // so the order of this list decides which key wins if more than one is ever present.
  'emodel_optimization_config',
  'me_model_synaptic_model_placement_config',
  'create_extracellular_recording_array_config',
  'synapse_parameterization_config',
  'ion_channel_fitting_config',
  'circuit_simplification_config',
] as const;

export type TAIConfigKey = (typeof VALID_AI_CONFIG_KEYS)[number];

/**
 * Finds the first valid AI config key that has a non-null value in a state object.
 */
export function findConfigKeyInState(state: Record<string, unknown>): TAIConfigKey | null {
  return VALID_AI_CONFIG_KEYS.find((key) => state[key] != null) ?? null;
}

/**
 * Resolves the correct AI config key for a given entity type and activity.
 * Handles the circuit-scale ambiguity where Circuit + Simulate can map to
 * either circuit_simulation_config or me_model_with_synapses_simulation_config.
 *
 * Returns null when the activity has no AI config key (e.g. Validate and Extract: the AI agent has
 * no key for them, so chat editing is off), rather than falling back to a
 * circuit-simulation key. The old fallback meant any unhandled activity silently published
 * its config under the wrong key, which is how Optimize behaved before it was handled here.
 */
/**
 * Build activity isn't 1:1 with a single key (several Build schemas share
 * the activity), so it dispatches by schemaName rather than entityType —
 * several of these workflows resolve the same Circuit entityType.
 */
const BUILD_CONFIG_KEY_BY_SCHEMA: Partial<Record<SchemaName, TAIConfigKey>> = {
  [SchemaNameDict.EMSynapseMappingScanConfig]: 'em_synapse_mapping_config',
  [SchemaNameDict.BuildSynaptomeScanConfig]: 'me_model_synaptic_model_placement_config',
  [SchemaNameDict.ExtracellularRecordingArrayScanConfig]:
    'create_extracellular_recording_array_config',
  [SchemaNameDict.SynapseParameterizationScanConfig]: 'synapse_parameterization_config',
  [SchemaNameDict.IonChannelFittingScanConfig]: 'ion_channel_fitting_config',
};

export function getConfigKeyForEntity(
  entityType: TExtendedEntitiesTypeDict,
  activity: TScanConfigActivity,
  entity?: { scale?: string },
  schemaName?: SchemaName
): TAIConfigKey | null {
  if (activity === ScanConfigActivity.Process) {
    return entityType === ExtendedEntitiesTypeDict.Circuit
      ? 'circuit_simplification_config'
      : 'skeletonization_config';
  }
  if (activity === ScanConfigActivity.Optimize) return 'emodel_optimization_config';
  if (activity === ScanConfigActivity.Build) {
    return (schemaName && BUILD_CONFIG_KEY_BY_SCHEMA[schemaName]) ?? null;
  }

  if (activity !== ScanConfigActivity.Simulate) return null;

  // Simulate activity — resolve by entity type
  if (entityType === ExtendedEntitiesTypeDict.MemodelCircuit) {
    return 'me_model_simulation_config';
  }
  if (entityType === ExtendedEntitiesTypeDict.IonChannelModel) {
    return 'ion_channel_model_simulation_config';
  }
  if (entityType === ExtendedEntitiesTypeDict.SingleNeuronCircuit) {
    return 'me_model_with_synapses_simulation_config';
  }
  // Circuit type — check scale for synaptome disambiguation
  if (entity?.scale === CircuitScaleDictionary.Single) {
    return 'me_model_with_synapses_simulation_config';
  }
  return 'circuit_simulation_config';
}

export const ScanConfigCampaignOriginActionDict = {
  View: 'view',
  Duplicate: 'duplicate',
  Task: 'task',
} as const;

export type TScanConfigCampaignOriginActionDict =
  (typeof ScanConfigCampaignOriginActionDict)[keyof typeof ScanConfigCampaignOriginActionDict];

/** query param for resume/duplicate flows (`?origin={campaignId}`). */
export const ScanConfigOriginSearchParam = 'origin' as const;

/** query param flagging the editor mode, e.g. `?mode=duplicate` to open editable. */
export const ScanConfigModeSearchParam = 'mode' as const;

/** query param holding the editor's active tab (`?tab=simulations`). */
export const ScanConfigTabSearchParam = 'tab' as const;

/** query param naming the result a results tab opens on (`?item={simulationId}`). */
export const ScanConfigItemSearchParam = 'item' as const;

/** query param holding the task config the results tabs open on (`?config={taskConfigId}`). */
export const ScanConfigConfigSearchParam = 'config' as const;

/** each activity's results tab — the one tab that is not `configuration`. */
export const ScanConfigResultsTab = {
  [ScanConfigActivity.Simulate]: {
    id: SimulateScanConfigTabs.simulations,
    __activity: ScanConfigActivity.Simulate,
  },
  [ScanConfigActivity.Extract]: {
    id: ExtractScanConfigTabs.extractions,
    __activity: ScanConfigActivity.Extract,
  },
  [ScanConfigActivity.Process]: {
    id: ProcessScanConfigTabs.skeletonizations,
    __activity: ScanConfigActivity.Process,
  },
  [ScanConfigActivity.Build]: {
    id: BuildScanConfigTabs.results,
    __activity: ScanConfigActivity.Build,
  },
  [ScanConfigActivity.Optimize]: {
    id: OptimizeScanConfigTabs.optimizations,
    __activity: ScanConfigActivity.Optimize,
  },
  [ScanConfigActivity.Validate]: {
    id: ValidateScanConfigTabs.validations,
    __activity: ScanConfigActivity.Validate,
  },
} as const satisfies Record<TScanConfigActivity, TScanConfigTabs>;

/** each activity's configuration tab — the editor's landing tab. */
export const ScanConfigConfigurationTab = {
  [ScanConfigActivity.Simulate]: {
    id: SimulateScanConfigTabs.configuration,
    __activity: ScanConfigActivity.Simulate,
  },
  [ScanConfigActivity.Extract]: {
    id: ExtractScanConfigTabs.configuration,
    __activity: ScanConfigActivity.Extract,
  },
  [ScanConfigActivity.Process]: {
    id: ProcessScanConfigTabs.configuration,
    __activity: ScanConfigActivity.Process,
  },
  [ScanConfigActivity.Build]: {
    id: BuildScanConfigTabs.configuration,
    __activity: ScanConfigActivity.Build,
  },
  [ScanConfigActivity.Optimize]: {
    id: OptimizeScanConfigTabs.configuration,
    __activity: ScanConfigActivity.Optimize,
  },
  [ScanConfigActivity.Validate]: {
    id: ValidateScanConfigTabs.configuration,
    __activity: ScanConfigActivity.Validate,
  },
} as const satisfies Record<TScanConfigActivity, TScanConfigTabs>;

/** The activity's messages with the workflow's own copy over them. */
export function scanConfigMessages(
  activity: TScanConfigActivity,
  i18n?: Record<string, string>
): Record<string, string> {
  return { ...messages[activity], ...i18n };
}

/**
 * The tab to actually render, given the campaign the editor holds. A campaign whose configuration
 * cannot be shown opens on its results instead.
 */
export function resolveScanConfigTab(
  tab: TScanConfigTabs,
  activity: TScanConfigActivity,
  hasCampaign: boolean,
  configurationUnavailable = false,
  resultsTab?: TScanConfigTabs
): TScanConfigTabs {
  if (!hasCampaign) return ScanConfigConfigurationTab[activity];
  if (configurationUnavailable && tab.id === ScanConfigConfigurationTab[activity].id) {
    return resultsTab ?? ScanConfigResultsTab[activity];
  }
  return tab;
}

/** Why a campaign's configuration can't be shown, or null when it can. An invalid saved config wins. */
export function configurationUnavailableReason({
  invalid,
  missing,
}: {
  invalid: boolean;
  missing: boolean;
}): TScanConfigErrorCode | null {
  return match({ invalid, missing })
    .with({ invalid: true }, () => INVALID_CONFIGURATION_ERROR_CODE)
    .with({ missing: true }, () => LEGACY_SIMULATION_ERROR_CODE)
    .otherwise(() => null);
}

/** An invalid saved config falls back to the results tab only for a campaign with an id and a tab strip. */
export function hasCampaignTabs({
  campaignId,
  hideTabs,
}: {
  campaignId: string;
  hideTabs: boolean;
}): boolean {
  return Boolean(campaignId) && !hideTabs;
}

export function parseScanConfigMode(
  value: string | string[] | undefined
): TScanConfigCampaignOriginActionDict | undefined {
  return Object.values(ScanConfigCampaignOriginActionDict).find((action) => action === value);
}

/** What a single-coordinate config adds to the scan config it extends (obi-one `SingleConfigMixin`). */
const SINGLE_CONFIG_KEYS = [
  'idx',
  'scan_output_root',
  'coordinate_output_root',
  'obi_one_version',
  'single_coordinate_scan_params',
];

/**
 * A config as the form of its workflow's scan config. A single-coordinate config is its scan
 * config with one value per field, plus a few run keys and its own `type`; a scan config passes
 * through as it is.
 */
export function toScanConfigForm(config: Record<string, unknown>, schema: ConfigSchema): Config {
  return { ...omit(config, SINGLE_CONFIG_KEYS), type: schema.properties.type.const } as Config;
}

/** obiOne FromID reference written under an `initialize` model field */
export type TFromIdRef = {
  /** fromID const string (e.g. `CellMorphologyFromID`) */
  type: string;
  /** entity uuid */
  id_str: string;
};

/** type guard for ObiOne FromID ref objects (`type` + non-empty `id_str`). */
export function isFromIdRef(value: unknown): value is TFromIdRef {
  return (
    isPlainObject(value) &&
    typeof value.type === 'string' &&
    typeof value.id_str === 'string' &&
    z.uuid().safeParse(value.id_str).success
  );
}

/** `entity_query` shape on a `model_selector_single` field schema. */
export type TEntityQuery = {
  filters?: Record<string, unknown>;
  /**
   * dotted config path whose id feeds the dynamic filter(s), e.g.
   * `initialize.circuit` — the primary circuit the array must belong to.
   */
  value_from?: string;
};

/** reads the entity uuid from a config value (FromID ref, `{id}`/`{id_str}`, or bare string). */
export function extractConfigValueId(source: unknown): string | undefined {
  if (isFromIdRef(source)) {
    return source.id_str;
  }
  if (typeof source === 'string') {
    return source;
  }
  if (isPlainObject(source)) {
    const id = source.id_str ?? source.id;
    return typeof id === 'string' ? id : undefined;
  }
  return undefined;
}

/**
 * resolves a `model_selector_single` field's browse filters.
 *
 * static filters (primitive values, e.g. ion-channel `*__isnull` flags) pass
 * through unchanged. when `value_from` is set, filters whose value is a
 * non-primitive placeholder (an ObiOne `set`, e.g. `circuit_id: {"circuit_id"}`)
 * are *dynamic*: their value is replaced with the id read from `value_from`
 * (e.g. `initialize.circuit`, the primary circuit selected before scan-config).
 * a dynamic filter is omitted when `value_from` can't be resolved, so the browse
 * never queries with the raw placeholder.
 *
 * @param entityQuery - the field schema's `entity_query`.
 * @param config - the root scan-config config (holds `initialize`, etc.).
 */
export function resolveEntityQueryFilters(
  entityQuery: TEntityQuery | undefined,
  config: Record<string, unknown>
): Record<string, unknown> {
  const filters = entityQuery?.filters ?? {};
  const valueFrom = entityQuery?.value_from;
  if (!valueFrom) {
    return filters;
  }

  const sourceId = extractConfigValueId(get(config, valueFrom));
  const resolved: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(filters)) {
    // primitives are static filters; a non-null object is the dynamic placeholder
    const isDynamicPlaceholder = value !== null && typeof value === 'object';
    if (!isDynamicPlaceholder) {
      resolved[key] = value;
    } else if (sourceId) {
      resolved[key] = sourceId;
    }
  }

  return resolved;
}

/**
 * uppercase badge label from extended entity type (entity-configuration domain title)
 *
 * used in browse cart where selections are keyed by browse entity type
 */
export function getEntityTypeTagLabel(entityType: TExtendedEntitiesTypeDict): string {
  const domainTitle = getEntityByExtendedType({ type: entityType })?.title;
  const label = domainTitle ?? EntityTypeCatalog[entityType]?.label ?? entityType;
  return label.replace(/\s+/g, ' ').toUpperCase();
}

/**
 * uppercase badge label derived from a stored FromID ref (summary column)
 *
 * maps FromID → entity type via schema rules, not session storage types
 */
export function getFromIdRefTypeBadgeLabel(ref: TFromIdRef): string {
  const entityType = entityTypeForScanConfigFromIdType(ref.type);
  if (entityType) {
    return getEntityTypeTagLabel(entityType);
  }

  const domainTitle = getEntityByExtendedType({
    type: ref.type as TExtendedEntitiesTypeDict,
  })?.title;
  if (domainTitle) {
    return domainTitle.toUpperCase();
  }

  return ref.type.replace(/_/g, ' ').toUpperCase();
}

/**
 * resolves the unique neuron properties available for a NeuronPropertyFilter
 * field, based on the population currently selected in its source dropdown.
 *
 * returns the selected population id and its property map (empty when either no
 * population is selected or the selected population exposes no properties).
 */
export function resolveNeuronFilterProperties(
  paramSchema: NeuronPropertyFilter,
  state: Record<string, ConfigValue>,
  schemaMappingConfig: TSchemaMappingConfiguration | undefined
): { population: string; properties: Record<string, string[]> } {
  const selected = state[paramSchema.population_source_dropdown_key];

  const population =
    Array.isArray(selected) && typeof selected[0] === 'string'
      ? (selected[0] ?? '')
      : typeof selected === 'string'
        ? selected
        : '';

  const properties =
    schemaMappingConfig?.properties?.NodePropertyUniqueValuesByPopulation?.[population] ?? {};

  return { population, properties };
}

/** obi-one's `_safe_name` (`build_synaptome.py`): how a group key becomes a SONATA population name. */
function safePopulationName(value: string): string {
  return value.replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'group';
}

function synapseSourcePopulation(groupKey: string): string {
  return `${safePopulationName(groupKey)}_sources`;
}

/** The node and edge populations obi-one creates for a synapse group. */
export function synapseGroupPopulationNames(groupKey: string, targetPopulation: string) {
  const source = synapseSourcePopulation(groupKey);
  return { source, edge: `${source}__${safePopulationName(targetPopulation)}__chemical` };
}

/** `undefined` unless exactly one node population is biophysical. */
export function inputPopulations(config: ParsedCircuitConfig): TInputPopulations | undefined {
  const targets = config.nodes.filter(isBiophysical);
  if (targets.length !== 1) return undefined;
  return {
    target: targets[0].name,
    existing: new Set([...config.nodes, ...config.edges].map((population) => population.name)),
  };
}

/** Whether a synapse group named `groupKey` would reuse a population of the input. */
export function isSynapseGroupNameReserved(
  groupKey: string,
  populations: TInputPopulations
): boolean {
  const { source, edge } = synapseGroupPopulationNames(groupKey, populations.target);
  return populations.existing.has(source) || populations.existing.has(edge);
}

/** Synapse groups whose population names obi-one would reject, in config order. */
export function findSynapseGroupClashes(
  groupKeys: readonly string[],
  populations: TInputPopulations | undefined
): TSynapseGroupClash[] {
  const usedSources = new Set<string>();
  const clashes: TSynapseGroupClash[] = [];
  for (const group of groupKeys) {
    const source = synapseSourcePopulation(group);
    if (populations && isSynapseGroupNameReserved(group, populations)) {
      clashes.push({ group, kind: SynapseGroupClashKind.Existing });
    } else if (usedSources.has(source)) {
      clashes.push({ group, kind: SynapseGroupClashKind.Duplicate });
    }
    usedSources.add(source);
  }
  return clashes;
}

/** Whether a new group named `groupKey` would clash with the input or with a group of the form. */
export function isSynapseGroupNameTaken(
  groupKey: string,
  groupKeys: readonly string[],
  populations: TInputPopulations | undefined
): boolean {
  return findSynapseGroupClashes([...groupKeys, groupKey], populations).some(
    (clash) => clash.group === groupKey
  );
}

export function synapseGroupKeys(config: Config): string[] {
  const groups = config[SYNAPSE_GROUPS_BLOCK];
  return isPlainObject(groups) ? Object.keys(groups) : [];
}

/** Whether the editor checks the names of new synapse groups (Build Synaptome, editable). */
export function checksSynapseGroupNames(editor: { readOnly?: boolean; schemaName: SchemaName }) {
  return !editor.readOnly && editor.schemaName === SchemaNameDict.BuildSynaptomeScanConfig;
}
