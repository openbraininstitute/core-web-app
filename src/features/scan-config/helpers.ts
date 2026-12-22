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
  isRootBlockElement,
  isType,
  type NeuronPropertyFilter,
  OptimizeScanConfigTabs,
  ProcessScanConfigTabs,
  ScanConfigActivity,
  ScanConfigUIElementDict,
  type SchemaName,
  SchemaNameDict,
  SimulateScanConfigTabs,
  type TNeuronIdList,
  type TNeuronIdListMessage,
  type TRootBlockElement,
  type TScanConfigActivity,
  type TScanConfigTabs,
  ValidateScanConfigTabs,
} from '@/features/scan-config/types';

import type { TSchemaMappingConfiguration } from '@/features/scan-config/components/hooks/schema';

export {
  buildActivityStatusMap,
  findLatestExecutionForEntity,
} from '@/features/task-runner/status';

import { omit } from 'es-toolkit';
import { get, set } from 'es-toolkit/compat';
import { match } from 'ts-pattern';
import z from 'zod';

import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import {
  blockSchemaFor,
  INVALID_CONFIGURATION_ERROR_CODE,
  isPlainObject,
  LEGACY_SIMULATION_ERROR_CODE,
  type TScanConfigErrorCode,
} from '@/features/scan-config/components/utils';
import { NAMED_TUPLE_TYPE, NeuronIdListMessage } from '@/features/scan-config/constants';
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
  'circuit_extraction_config',
  'emodel_efeature_extraction_config',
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
 * Returns null when the activity has no AI config key (e.g. Validate: the AI agent has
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

/** Extract has several schemas under one activity too, so it dispatches the same way. */
const EXTRACT_CONFIG_KEY_BY_SCHEMA: Partial<Record<SchemaName, TAIConfigKey>> = {
  [SchemaNameDict.CircuitExtractionScanConfig]: 'circuit_extraction_config',
  [SchemaNameDict.EModelEFeatureExtractionScanConfig]: 'emodel_efeature_extraction_config',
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
  if (activity === ScanConfigActivity.Extract) {
    return (schemaName && EXTRACT_CONFIG_KEY_BY_SCHEMA[schemaName]) ?? null;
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

const NEURON_IDS_LISTED = 4;
const NEURON_IDS_IN_TITLE = 200;

function isNeuronId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

/** A stored neuron-ID `NamedTuple`: integer `elements`, so FromID tuples are not one. */
export function isNeuronIdList(value: unknown): value is { name?: unknown; elements: number[] } {
  return isPlainObject(value) && Array.isArray(value.elements) && value.elements.every(isNeuronId);
}

/** A list's own name; `null` for a missing or blank one. */
export function neuronIdListName(list: { name?: unknown }): string | null {
  const { name } = list;
  return typeof name === 'string' && name.trim() !== '' ? name : null;
}

function defaultNeuronIdListName(index: number): string {
  return `List ${index + 1}`;
}

/** The first default name, from the place `index` on, that no other list has. */
export function freeNeuronIdListName(lists: readonly TNeuronIdList[], index: number): string {
  const taken = new Set(lists.filter((_, i) => i !== index).map((list) => list.name));
  let place = index;
  while (taken.has(defaultNeuronIdListName(place))) place += 1;
  return defaultNeuronIdListName(place);
}

/** The `neuron_ids` field as ID lists, one tuple or the tuples of a scan; a list without a name takes a free default. */
export function parseNeuronIdLists(value: unknown): TNeuronIdList[] {
  const lists = (Array.isArray(value) ? value : [value])
    .filter(isNeuronIdList)
    .map((list) => ({ name: neuronIdListName(list) ?? '', elements: list.elements }));
  if (lists.length === 0) return [{ name: defaultNeuronIdListName(0), elements: [] }];
  for (const [i, list] of lists.entries()) {
    if (list.name === '') lists[i] = { ...list, name: freeNeuronIdListName(lists, i) };
  }
  return lists;
}

/** The `neuron_ids` field value: one list as a tuple, several as a scan. */
export function storeNeuronIdLists(lists: readonly TNeuronIdList[]): ConfigValue {
  const tuples = lists.map(({ name, elements }) => ({ type: NAMED_TUPLE_TYPE, name, elements }));
  return tuples.length === 1 ? tuples[0] : tuples;
}

/** Why each list cannot run: no IDs, a name another list has too, or nothing. */
export function neuronIdListProblems(lists: readonly TNeuronIdList[]): TNeuronIdListMessage[][] {
  const names = lists.map((list) => list.name);
  return lists.map(({ name, elements }) =>
    [
      elements.length === 0 && NeuronIdListMessage.NoIds,
      names.indexOf(name) !== names.lastIndexOf(name) && NeuronIdListMessage.SameName,
    ].filter((message) => message !== false)
  );
}

/** The issue of a `neuron_ids` value that blocks Generate; `undefined` when it has none. */
export function neuronIdsIssue(value: unknown): TNeuronIdListMessage | undefined {
  const found = new Set(neuronIdListProblems(parseNeuronIdLists(value)).flat());
  return Object.values(NeuronIdListMessage).find((message) => found.has(message));
}

function neuronIdsFields(rootSchema: TRootBlockElement, block: unknown): string[] {
  const properties = isPlainObject(block) ? blockSchemaFor(rootSchema, block)?.properties : null;
  return Object.entries(properties ?? {})
    .filter(([, param]) => !isType(param) && param.ui_element === ScanConfigUIElementDict.NeuronIds)
    .map(([field]) => field);
}

/** Each `neuron_ids` field the config's blocks hold: `[root, field]`, or `[root, entry, field]` in a dictionary. */
export function neuronIdsFieldPaths(schema: ConfigSchema, config: Config): string[][] {
  return Object.entries(schema.properties).flatMap(([root, rootSchema]) => {
    if (!isRootBlockElement(rootSchema)) return [];
    const value = config[root];
    if (rootSchema.ui_element === ScanConfigUIElementDict.BlockDictionary) {
      if (!isPlainObject(value)) return [];
      return Object.entries(value).flatMap(([entry, block]) =>
        neuronIdsFields(rootSchema, block).map((field) => [root, entry, field])
      );
    }
    return neuronIdsFields(rootSchema, value).map((field) => [root, field]);
  });
}

function hasUnnamedNeuronIdList(value: unknown): boolean {
  const lists = Array.isArray(value) ? value : [value];
  return lists.every(isNeuronIdList) && lists.some((list) => neuronIdListName(list) === null);
}

/** The config with each neuron ID list that has no name given the name the editor shows it under. */
export function withNamedNeuronIdLists(schema: ConfigSchema, config: Config): Config {
  const unnamed = neuronIdsFieldPaths(schema, config).filter((path) =>
    hasUnnamedNeuronIdList(get(config, path))
  );
  if (unnamed.length === 0) return config;
  const named = structuredClone(config);
  for (const path of unnamed) {
    set(named, path, storeNeuronIdLists(parseNeuronIdLists(get(config, path))));
  }
  return named;
}

/** IDs ascending without repeats; input already in that order comes back as it is. */
export function sortedIds(ids: number[]): number[] {
  const ascending = ids.every((id, i) => i === 0 || ids[i - 1] < id);
  return ascending ? ids : [...new Set(ids)].sort((a, b) => a - b);
}

/** IDs on one line: all of a few, else the first and the last with the count. */
export function neuronIdsText(ids: number[]): string {
  const sorted = sortedIds(ids);
  return match(sorted.length)
    .with(0, () => 'No IDs')
    .when(
      (count) => count <= NEURON_IDS_LISTED,
      () => sorted.join(', ')
    )
    .otherwise((count) => `${sorted[0]} … ${sorted.at(-1)} · ${count} IDs`);
}

function withListName(list: { name?: unknown }, ids: string): string {
  const name = neuronIdListName(list);
  return name ? `${name}: ${ids}` : ids;
}

/** A neuron-ID tuple on one line (`pair_3: 12, 45`); `null` for any other value. */
export function neuronIdListText(value: unknown): string | null {
  return isNeuronIdList(value) ? withListName(value, neuronIdsText(value.elements)) : null;
}

/** A neuron-ID tuple with its IDs spelled out, capped, for a hover title; `null` for any other value. */
export function neuronIdListTitle(value: unknown): string | null {
  if (!isNeuronIdList(value)) return null;
  const sorted = sortedIds(value.elements);
  const shown = sorted.slice(0, NEURON_IDS_IN_TITLE).join(', ');
  return withListName(
    value,
    sorted.length > NEURON_IDS_IN_TITLE ? `${shown}, … (${sorted.length} IDs)` : shown
  );
}
