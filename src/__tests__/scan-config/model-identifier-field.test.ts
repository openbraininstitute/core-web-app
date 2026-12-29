import { describe, expect, it } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import {
  countSelectedEntities,
  getAllRefsFromParsed,
  mergeConfigurationInputs,
  parseModelIdentifierFieldValue,
  resolveEntityFetchTarget,
  selectionsByTypeToFromIdRefs,
  serializeModelIdentifierFieldValue,
} from '@/features/scan-config/components/ui-elements/model-identifier-multiple/helpers';
import { ScanConfigFromIdType } from '@/features/scan-config/workflow/scan-config-from-id-type';

import type { EntityCoreIdentifiableNamed } from '@/api/entitycore/types/shared/global';
import type { ConfigValue } from '@/features/scan-config/types';

const { CircuitFromID, MEModelFromID } = ScanConfigFromIdType;
const { Circuit, Memodel, EFeatureExtractionResult, SmallMicrocircuit } = ExtendedEntitiesTypeDict;

const A = '0198f7f5-3bd0-7a2a-9c6f-1f6f2b1c9a11';
const B = '0198f7f5-3bd0-7a2a-9c6f-1f6f2b1c9a22';
const a = { type: CircuitFromID, id_str: A };
const b = { type: MEModelFromID, id_str: B };

const LIST = { type: 'array' };
const TUPLE = { prefixItems: [] };
const GROUPED = { items: { title: 'NamedTuple' } };

describe('the value of a field that takes several entities', () => {
  it.each<[string, Record<string, unknown>, unknown, unknown]>([
    ['a list', LIST, [a, b], [a, b]],
    ['a tuple', TUPLE, [a, b], [a, b]],
    ['a single entity', LIST, a, [a]],
    ['a list with broken entries', LIST, [a, 'x', { type: CircuitFromID, id_str: 'no' }], [a]],
    ['no value', LIST, undefined, []],
    ['named groups', GROUPED, [{ name: 'g', elements: [a, b] }], [{ name: 'g', elements: [a, b] }]],
    [
      'a broken group',
      GROUPED,
      [{ name: 'g', elements: ['x'] }],
      [{ name: 'Default name', elements: [] }],
    ],
  ])('reads %s and writes back what is valid', (_, schema, value, expected) => {
    const parsed = parseModelIdentifierFieldValue(value as ConfigValue, schema);

    expect(serializeModelIdentifierFieldValue(parsed)).toEqual(expected);
  });

  it('lists every entity, in groups or not', () => {
    const groups = [
      { name: 'one', elements: [a] },
      { name: 'two', elements: [b] },
    ];

    expect(getAllRefsFromParsed(parseModelIdentifierFieldValue(groups, GROUPED))).toEqual([a, b]);
    expect(getAllRefsFromParsed(parseModelIdentifierFieldValue([a, b], LIST))).toEqual([a, b]);
  });
});

describe('resolveEntityFetchTarget', () => {
  it('reads a config reference and a browse reference the same way', () => {
    const expected = { entityType: Circuit, id: A };

    expect(resolveEntityFetchTarget(a)).toEqual(expected);
    expect(resolveEntityFetchTarget({ type: Circuit, id: A })).toEqual(expected);
  });

  it('is null for a kind it does not know', () => {
    expect(resolveEntityFetchTarget({ type: 'TaskResultFromID', id_str: A })).toBeNull();
  });
});

describe('the picked rows', () => {
  const row = (id: string) => ({ id, name: id }) as EntityCoreIdentifiableNamed;

  it('become config references', () => {
    const picked = { [Circuit]: [row(A)], [Memodel]: [row(B)] };

    expect(selectionsByTypeToFromIdRefs(picked)).toEqual([a, b]);
    expect(countSelectedEntities(picked)).toBe(2);
  });

  it('take the reference the workflow gives for their type', () => {
    const picked = { [SmallMicrocircuit]: [row(A)] };
    const binding = {
      fromIdTypeByBrowseType: { [SmallMicrocircuit]: CircuitFromID },
    } as unknown as Parameters<typeof selectionsByTypeToFromIdRefs>[1];

    expect(selectionsByTypeToFromIdRefs(picked)).toEqual([]);
    expect(selectionsByTypeToFromIdRefs(picked, binding)).toEqual([a]);
  });

  it('of a kind without a reference are dropped, unless the field names one', () => {
    const picked = { [EFeatureExtractionResult]: [row(A)] };

    expect(selectionsByTypeToFromIdRefs(picked)).toEqual([]);
    expect(selectionsByTypeToFromIdRefs(picked, undefined, 'TaskResultFromID')).toEqual([
      { type: 'TaskResultFromID', id_str: A },
    ]);
  });
});

describe('mergeConfigurationInputs', () => {
  const configurationInputs = [
    { type: Circuit, label: 'My circuit', filters: { scale: 'small' } },
    { type: Memodel },
  ];

  it("takes the types from the schema and the labels and filters from the workflow's inputs", () => {
    const paramSchema = { accepted_input_types: [CircuitFromID] };

    expect(mergeConfigurationInputs({ paramSchema, configurationInputs })).toEqual([
      { type: Circuit, label: 'My circuit', filters: { scale: 'small' } },
    ]);
  });

  it("falls back to the workflow's types, and never shows a raw type as the label", () => {
    const inputs = mergeConfigurationInputs({ paramSchema: {}, configurationInputs });

    expect(inputs.map(({ type }) => type)).toEqual([Circuit, Memodel]);
    expect(inputs[1].label).toBe('Single neuron');
  });
});
