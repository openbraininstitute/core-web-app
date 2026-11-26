import { ArrowRightOutlined } from '@ant-design/icons';
import { Select } from 'antd';
import { useId } from 'react';

import { morphologyLocationsColor } from '@/features/scan-config/components/color-by/palette';
import { useAddNewEntry } from '@/features/scan-config/components/hooks/create-entry';
import { useOpenBlock } from '@/features/scan-config/components/hooks/open-block';
import { MORPHOLOGY_LOCATIONS_CONFIG_KEY } from '@/features/scan-config/components/model-preview/morphology-locations-block';
import {
  type Reference as ReferenceSchema,
  ScanConfigUIElementDict,
} from '@/features/scan-config/types';
import { useDictionaryEntries } from '@/features/scan-config/use-config-store';

import {
  useAllowedBlockTypesByReferenceType,
  useBlockTypeToConfigKey,
  useReferenceTypeDict,
} from '../hooks/schema';
import { scanConfigHeldTestId } from '../utils';

import type { ConfigSchema } from '@/features/scan-config/types';

const DEFAULT_SENTINEL = '__default_as_null__';
/** The last option: not a value, it starts adding the referenced block. */
const ADD_NEW_SENTINEL = '__add_new__';

/**
 * dropdown for picking another block as a reference (the `reference` ui_element)
 *
 * it resolves its options from the field's `reference_types` in two steps, both schema-driven:
 *
 * 1. which dictionaries can this field point at? a field reaches a dictionary either because
 *    that dictionary registers the reference type (`block_dictionary.reference_types`), or because
 *    the variants the reference type accepts live in it. The two are unioned.
 * 2. which entries are offered? each `reference_type` maps (via the schema's `allowed_block_types`)
 *    to the block variant `type`s it accepts; an entry is shown only if its `type` is in that set.
 *    if the reference types declare no `allowed_block_types`, no per-type filtering is applied.
 *
 * `reference_types` are reference-class names (e.g. `BiophysicalNeuronSetReference`), not entry
 * `type`s (e.g. `BiophysicalPopulationNeuronSet`); `allowed_block_types` is the bridge between them
 *
 * @param schema           the full scan-config schema (source of the reference/variant lookups)
 * @param referenceSchema  the field's own schema; only `reference_types` is read
 * @param value            the currently selected block name, or `null` for the default option
 * @param onChange         called with `(block_name, block_dict_name)` — both `null` for default
 * @param disabled         disables the select
 * @param omit             block names to hide (e.g. a combined set excluding itself)
 * @returns the select, or `null` when the field is hidden (no reference type has a default label)
 *
 * @example
 * // combined (Virtual): reference_types = ["VirtualNeuronSetReference"]
 * //   → allowed variants = Virtual* + VirtualCombinedNeuronSet + AllVirtualNeurons
 * //   → dropdown lists ONLY virtual neuron sets; biophysical/point ones are filtered out.
 *
 * @example
 * // combined (Any): reference_types = ["BiophysicalNeuronSetReference",
 * //                                    "VirtualNeuronSetReference", "PointNeuronSetReference"]
 * //   → allowed variants = the union of all three (incl. each *CombinedNeuronSet)
 * //   → lists every neuron set EXCEPT plain `PredefinedNeuronSet`/`CombinedNeuronSet`
 * //     (not in any list) and itself (passed via `omit`).
 *
 * @example
 * // timestamps field: reference_types = ["TimestampsReference"]
 * //   → allowed variants = ["SingleTimestamp", "RegularTimestamps"]
 * //   → lists entries from the `timestamps` dictionary only.
 *
 * @example
 * // distribution field: reference_types = ["AllDistributionsReference"]
 * //   → that reference type carries NO `allowed_block_types`
 * //   → no per-type filter; every entry in the `distributions` dictionary is listed.
 */
/** Visible when a tag-specific or type-specific default exists. */
export function isReferenceFieldVisible(
  referenceSchema: Pick<ReferenceSchema, 'reference_types' | 'reference_tag'>,
  schema: Pick<ConfigSchema, 'default_block_reference_labels' | 'reference_tag_defaults'>
): boolean {
  if (
    referenceSchema.reference_tag &&
    schema.reference_tag_defaults?.[referenceSchema.reference_tag]
  ) {
    return true;
  }
  return referenceSchema.reference_types.some(
    (refType) => !!schema.default_block_reference_labels?.[refType]
  );
}

/** Prefers a tag-specific default label, then falls back to the reference type. */
export function resolveDefaultReferenceLabel(
  referenceSchema: Pick<ReferenceSchema, 'reference_types' | 'reference_tag'>,
  schema: Pick<ConfigSchema, 'default_block_reference_labels' | 'reference_tag_defaults'>
): string {
  const taggedLabel = referenceSchema.reference_tag
    ? schema.reference_tag_defaults?.[referenceSchema.reference_tag]?.name
    : undefined;

  return (
    taggedLabel ??
    referenceSchema.reference_types
      .map((refType) => schema.default_block_reference_labels?.[refType])
      .find(Boolean) ??
    'Default'
  );
}

/** The marker colour of a placement strategy, as a small dot: the same colour its locations have in the 3D view. */
function StrategyDot({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      data-testid={`scan-config-strategy-colour-${name}`}
      className="mr-2 inline-block size-2.5 shrink-0 rounded-full align-baseline"
      style={{ backgroundColor: morphologyLocationsColor(name) }}
    />
  );
}

export function Reference({
  value,
  onChange,
  disabled,
  schema,
  referenceSchema,
  omit = [],
}: {
  schema: ConfigSchema;
  referenceSchema: ReferenceSchema;
  value: string | null;
  onChange: (block_name: string | null, block_dict_name: string | null) => void;
  disabled: boolean;
  /** block names to exclude from the dropdown (e.g. a combined set excluding itself) */
  omit?: string[];
}) {
  /** Ties this select's options to this select: antd leaves every dropdown it has
   * opened in the page, so an option is otherwise indistinguishable from the same
   * option in a field filled minutes ago. */
  const dropdownId = useId();

  const openBlock = useOpenBlock();
  const addNewEntry = useAddNewEntry();
  const referenceTypeDict = useReferenceTypeDict(schema);
  const allowedByReferenceType = useAllowedBlockTypesByReferenceType(schema);
  const blockTypeToConfigKey = useBlockTypeToConfigKey(schema);

  // the block variant types this field accepts, derived from its `reference_types`: each declared
  // reference type maps (via the schema) to the set of variants it accepts. this is what narrows a
  // combined (virtual) field to virtual sets, etc. if no reference type carries `allowed_block_types`
  // (e.g. AllDistributionsReference), the set stays empty and no per-type filtering is applied.
  const allowedBlockTypes = new Set<string>();
  for (const refType of referenceSchema.reference_types) {
    for (const t of allowedByReferenceType[refType] ?? []) allowedBlockTypes.add(t);
  }

  // resolve which dictionaries (config keys) this field can reference. a Set dedups for free.
  const matchingConfigKeys = new Set<string>();

  // a dictionary registers the reference types it answers to (`block_dictionary.reference_types`).
  for (const refType of referenceSchema.reference_types) {
    for (const entry of referenceTypeDict[refType] ?? []) matchingConfigKeys.add(entry.configKey);
  }

  // also resolve from the accepted block variants — each maps to the dictionary that defines it.
  // this is how a field reaches `neuron_sets`: it declares "VirtualNeuronSetReference" etc., which
  // the dictionary doesn't register directly (it registers the single "NeuronSetReference"), but the
  // variants those reference types accept all live in `neuron_sets`. unioned with the above so a
  // field that accepts both (e.g. neuron sets and timestamps) resolves to every dictionary it can.
  for (const blockType of allowedBlockTypes) {
    const configKey = blockTypeToConfigKey[blockType];
    if (configKey) matchingConfigKeys.add(configKey);
  }

  const entriesByDictionary = useDictionaryEntries([...matchingConfigKeys]);

  if (!schema || !isReferenceFieldVisible(referenceSchema, schema)) return null;

  // build dropdown options from all matching dictionaries
  const options: Array<{ label: string; value: string }> = [];
  // use the first configKey as the default for onChange (backward compat)
  const primaryConfigKey = matchingConfigKeys.values().next().value ?? '';

  for (const configKey of matchingConfigKeys) {
    for (const entry of entriesByDictionary[configKey] ?? []) {
      if (options.some((o) => o.value === entry.name)) continue;
      if (omit.includes(entry.name)) continue;

      // narrow to the variants this field's `reference_types` accept (e.g. virtual-only). only
      // applies when those reference types declare accepted variants; otherwise show all entries.
      if (allowedBlockTypes.size > 0 && entry.type !== undefined) {
        if (!allowedBlockTypes.has(entry.type)) continue;
      }

      options.push({ label: entry.name, value: entry.name });
    }
  }

  const defaultLabel = resolveDefaultReferenceLabel(referenceSchema, schema);

  options.unshift({
    label: defaultLabel,
    value: DEFAULT_SENTINEL,
  });

  // if the ai suggested a value that is not in the options, add it
  if (typeof value === 'string' && !options.some((o) => o.value === value)) {
    options.push({
      label: value,
      value: value,
    });
  }

  // "Add new…" is offered only when the field points at a single block dictionary (so which picker
  // to open is unambiguous), the form is editable and the template can start an add.
  const addNewRoot = matchingConfigKeys.size === 1 ? primaryConfigKey : undefined;
  const canAddNew =
    !!addNewEntry &&
    !disabled &&
    !!addNewRoot &&
    schema.properties?.[addNewRoot]?.ui_element === ScanConfigUIElementDict.BlockDictionary;
  if (canAddNew) options.push({ label: 'Add new…', value: ADD_NEW_SENTINEL });

  // when user selects a value, find which dictionary it belongs to
  const findConfigKeyForValue = (selectedValue: string): string => {
    for (const configKey of matchingConfigKeys) {
      if (entriesByDictionary[configKey]?.some((entry) => entry.name === selectedValue)) {
        return configKey;
      }
    }
    return primaryConfigKey;
  };

  // A placement strategy reference shows the colour its locations are drawn in, and opens its block.
  const isStrategy = (name: unknown): name is string =>
    typeof name === 'string' &&
    name !== DEFAULT_SENTINEL &&
    findConfigKeyForValue(name) === MORPHOLOGY_LOCATIONS_CONFIG_KEY &&
    !!entriesByDictionary[MORPHOLOGY_LOCATIONS_CONFIG_KEY]?.some((entry) => entry.name === name);

  const select = (
    <Select
      data-testid="scan-config-control"
      data-scan-config-options={dropdownId}
      data-scan-config-block-element={ScanConfigUIElementDict.Reference}
      className="w-full"
      disabled={disabled}
      labelRender={({ label, value: chosen }) =>
        chosen === DEFAULT_SENTINEL ? (
          label
        ) : (
          <span data-testid={scanConfigHeldTestId(String(chosen))}>
            {isStrategy(chosen) && <StrategyDot name={chosen} />}
            {label}
          </span>
        )
      }
      optionRender={(option) => (
        <span
          data-testid={`scan-config-option-${String(option.value)}`}
          data-scan-config-option-of={dropdownId}
        >
          {isStrategy(option.value) && <StrategyDot name={option.value} />}
          {option.label}
        </span>
      )}
      onChange={(newV: string) => {
        if (newV === ADD_NEW_SENTINEL) {
          // the picker replaces this form; once a variant is picked, point this field at the new block
          // (unless the variant is one this field does not accept) and stay on the new block
          if (!addNewEntry || !addNewRoot) return;
          addNewEntry(addNewRoot, (entry, block) => {
            if (allowedBlockTypes.size > 0 && !allowedBlockTypes.has(block.type as string)) return;
            onChange(entry, addNewRoot);
          });
          return;
        }
        onChange(
          newV === DEFAULT_SENTINEL ? null : newV,
          newV === DEFAULT_SENTINEL ? null : findConfigKeyForValue(newV)
        );
      }}
      value={value ?? DEFAULT_SENTINEL}
      options={options}
    />
  );

  if (!openBlock || !isStrategy(value)) return select;

  return (
    <div className="flex w-full items-center gap-1">
      <div className="min-w-0 flex-1">{select}</div>
      <button
        type="button"
        title={`Open ${value}`}
        aria-label={`Open ${value}`}
        data-testid={`scan-config-open-reference-${value}`}
        className="text-primary-8 hover:bg-primary-9/10 flex size-8 shrink-0 items-center justify-center rounded-full"
        onClick={() => openBlock(MORPHOLOGY_LOCATIONS_CONFIG_KEY, value)}
      >
        <ArrowRightOutlined />
      </button>
    </div>
  );
}

export default Reference;
