import { describe, expect, it } from 'vitest';

import { scanParamValueText } from '@/features/scan-config/components/scan-params';
import {
  freeNeuronIdListName,
  isNeuronIdList,
  neuronIdListProblems,
  neuronIdListText,
  neuronIdListTitle,
  neuronIdsFieldPaths,
  neuronIdsIssue,
  parseNeuronIdLists,
  sortedIds,
  storeNeuronIdLists,
  withNamedNeuronIdLists,
} from '@/features/scan-config/helpers';

import type { Config, ConfigSchema } from '@/features/scan-config/types';

const UUID = '3fa85f64-5717-4562-b3fc-2c963f66afa6';

describe('parseNeuronIdLists', () => {
  it('reads one tuple as one list', () => {
    expect(parseNeuronIdLists({ type: 'NamedTuple', name: 'a', elements: [1, 2] })).toEqual([
      { name: 'a', elements: [1, 2] },
    ]);
  });

  it('reads the tuples of a scan as one list each, in order', () => {
    expect(
      parseNeuronIdLists([
        { type: 'NamedTuple', name: 'pair_1', elements: [5, 9] },
        { type: 'NamedTuple', name: 'pair_2', elements: [5, 7] },
      ])
    ).toEqual([
      { name: 'pair_1', elements: [5, 9] },
      { name: 'pair_2', elements: [5, 7] },
    ]);
  });

  it("names a list without a name by its place, and keeps obi-one's default as a name", () => {
    expect(
      parseNeuronIdLists([
        { elements: [3] },
        { name: '  ', elements: [4] },
        { name: 'Default name', elements: [5] },
      ]).map((list) => list.name)
    ).toEqual(['List 1', 'List 2', 'Default name']);
  });

  it('gives a list without a name a default no other list has', () => {
    expect(
      parseNeuronIdLists([{ elements: [1] }, { name: 'List 1', elements: [2] }, { elements: [3] }])
    ).toEqual([
      { name: 'List 2', elements: [1] },
      { name: 'List 1', elements: [2] },
      { name: 'List 3', elements: [3] },
    ]);
  });

  it('starts from one empty list when there is no value', () => {
    expect(parseNeuronIdLists(null)).toEqual([{ name: 'List 1', elements: [] }]);
    expect(parseNeuronIdLists(undefined)).toEqual([{ name: 'List 1', elements: [] }]);
  });
});

describe('storeNeuronIdLists', () => {
  it('stores one list as a tuple', () => {
    expect(storeNeuronIdLists([{ name: 'a', elements: [1, 2] }])).toEqual({
      type: 'NamedTuple',
      name: 'a',
      elements: [1, 2],
    });
  });

  it('stores one empty list as a tuple, so its name stays', () => {
    expect(storeNeuronIdLists([{ name: 'pair', elements: [] }])).toEqual({
      type: 'NamedTuple',
      name: 'pair',
      elements: [],
    });
  });

  it('stores several lists as a scan, an empty one included, with the names shown', () => {
    expect(
      storeNeuronIdLists([
        { name: 'pair_1', elements: [5, 9] },
        { name: 'List 2', elements: [] },
      ])
    ).toEqual([
      { type: 'NamedTuple', name: 'pair_1', elements: [5, 9] },
      { type: 'NamedTuple', name: 'List 2', elements: [] },
    ]);
  });

  it('keeps every list and its name through a round trip', () => {
    const scan = [
      { type: 'NamedTuple', name: 'pair_1', elements: [5, 9] },
      { type: 'NamedTuple', name: 'Default name', elements: [5, 7] },
    ];
    expect(storeNeuronIdLists(parseNeuronIdLists(scan))).toEqual(scan);
  });
});

describe('freeNeuronIdListName', () => {
  it('names a new list by its place', () => {
    expect(freeNeuronIdListName([{ name: 'pair', elements: [1] }], 1)).toBe('List 2');
  });

  it('skips a default name another list already has, but not its own', () => {
    const lists = [
      { name: 'List 2', elements: [1] },
      { name: 'List 3', elements: [2] },
    ];
    expect(freeNeuronIdListName(lists, 2)).toBe('List 4');
    expect(freeNeuronIdListName(lists, 1)).toBe('List 3');
  });
});

describe('neuronIdListProblems', () => {
  it('flags a list without ids and lists that share a name, default names included', () => {
    expect(
      neuronIdListProblems([
        { name: 'List 1', elements: [1] },
        { name: 'List 1', elements: [] },
        { name: 'other', elements: [2] },
      ])
    ).toEqual([
      ['Another list has the same name'],
      ['Add at least one ID', 'Another list has the same name'],
      [],
    ]);
  });
});

describe('neuronIdsIssue', () => {
  const tuple = (name: string, elements: number[]) => ({ type: 'NamedTuple', name, elements });

  it('blocks a single list without ids, and no value at all', () => {
    expect(neuronIdsIssue(tuple('List 1', []))).toBe('Add at least one ID');
    expect(neuronIdsIssue(null)).toBe('Add at least one ID');
  });

  it('blocks a scan with an empty list or a name used twice', () => {
    expect(neuronIdsIssue([tuple('a', [1]), tuple('b', [])])).toBe('Add at least one ID');
    expect(neuronIdsIssue([tuple('List 1', [1]), tuple('List 1', [2])])).toBe(
      'Another list has the same name'
    );
  });

  it('lets lists with ids and their own names through', () => {
    expect(neuronIdsIssue(tuple('List 1', [1]))).toBeUndefined();
    expect(neuronIdsIssue([tuple('a', [1]), tuple('b', [2])])).toBeUndefined();
  });
});

const NEURON_SET_SCHEMA = {
  properties: {
    neuron_sets: {
      ui_element: 'block_dictionary',
      additionalProperties: {
        oneOf: [
          {
            properties: {
              type: { const: 'IDNeuronSet' },
              neuron_ids: { ui_element: 'neuron_ids' },
              sample_percentage: { ui_element: 'float_parameter_sweep' },
            },
          },
          { properties: { type: { const: 'PropertyNeuronSet' } } },
        ],
      },
    },
    initialize: { ui_element: 'block_single', properties: {} },
    targets: {
      ui_element: 'block_single',
      properties: { neuron_ids: { ui_element: 'neuron_ids' } },
    },
  },
} as unknown as ConfigSchema;

describe('neuronIdsFieldPaths', () => {
  it('finds the neuron_ids field of each ID neuron set entry and of a single block', () => {
    const config: Config = {
      neuron_sets: {
        pairs: { type: 'IDNeuronSet', neuron_ids: null },
        layer: { type: 'PropertyNeuronSet' },
        more: { type: 'IDNeuronSet' },
      },
      initialize: {},
      targets: {},
    };
    expect(neuronIdsFieldPaths(NEURON_SET_SCHEMA, config)).toEqual([
      ['neuron_sets', 'pairs', 'neuron_ids'],
      ['neuron_sets', 'more', 'neuron_ids'],
      ['targets', 'neuron_ids'],
    ]);
  });
});

describe('sortedIds', () => {
  it('returns ids already in order as they are', () => {
    const ids = [1, 5, 9];
    expect(sortedIds(ids)).toBe(ids);
  });

  it('sorts and drops repeats otherwise', () => {
    expect(sortedIds([9, 1, 5, 1])).toEqual([1, 5, 9]);
  });
});

describe('neuronIdListText', () => {
  it('lists a few ids in order', () => {
    expect(neuronIdListText({ elements: [45, 12] })).toBe('12, 45');
  });

  it('shows the first and the last id with the count when there are many', () => {
    const elements = Array.from({ length: 32 }, (_, i) => 6211 - i * 3);
    expect(neuronIdListText({ name: ' ', elements })).toBe('6118 … 6211 · 32 IDs');
  });

  it("shows obi-one's default name like any other", () => {
    expect(neuronIdListText({ name: 'Default name', elements: [12, 45] })).toBe(
      'Default name: 12, 45'
    );
  });

  it('puts the name in front when the list has its own', () => {
    expect(neuronIdListText({ name: 'pair_3', elements: [12, 45] })).toBe('pair_3: 12, 45');
  });

  it('says when a list has no ids', () => {
    expect(neuronIdListText({ elements: [] })).toBe('No IDs');
  });

  it('is null for values that are not neuron ids', () => {
    expect(neuronIdListText({ name: 'g', elements: [{ type: 'X', id_str: UUID }] })).toBeNull();
    expect(neuronIdListText({ filter_dict: { region: ['S1'] } })).toBeNull();
    expect(neuronIdListText(42)).toBeNull();
    expect(isNeuronIdList({ elements: [1, -2] })).toBe(false);
  });
});

describe('neuronIdListTitle', () => {
  it('spells out every id up to a cap', () => {
    const elements = Array.from({ length: 250 }, (_, i) => i);
    const title = neuronIdListTitle({ name: 'big', elements }) ?? '';
    expect(title.startsWith('big: 0, 1, 2')).toBe(true);
    expect(title.endsWith('198, 199, … (250 IDs)')).toBe(true);
  });
});

describe('scanParamValueText', () => {
  it('reads a neuron-id tuple as its ids, not as an object', () => {
    expect(scanParamValueText({ name: 'pair_1', elements: [5, 9] }, new Map())).toBe(
      'pair_1: 5, 9'
    );
  });
});

describe('withNamedNeuronIdLists', () => {
  const tuple = (name: string, elements: number[]) => ({ type: 'NamedTuple', name, elements });

  it('names a list saved without a name as the editor shows it', () => {
    const config: Config = {
      neuron_sets: { pairs: { type: 'IDNeuronSet', neuron_ids: { elements: [1, 2] } } },
      targets: {
        neuron_ids: [tuple('List 1', [3]), { type: 'NamedTuple', name: ' ', elements: [4] }],
      },
    };

    expect(withNamedNeuronIdLists(NEURON_SET_SCHEMA, config)).toEqual({
      neuron_sets: { pairs: { type: 'IDNeuronSet', neuron_ids: tuple('List 1', [1, 2]) } },
      targets: { neuron_ids: [tuple('List 1', [3]), tuple('List 2', [4])] },
    });
    expect(config.neuron_sets).toEqual({
      pairs: { type: 'IDNeuronSet', neuron_ids: { elements: [1, 2] } },
    });
  });

  it('leaves named lists, no lists and FromID tuples as they are', () => {
    const config: Config = {
      neuron_sets: {
        named: { type: 'IDNeuronSet', neuron_ids: tuple('Default name', [1]) },
        empty: { type: 'IDNeuronSet', neuron_ids: null },
        refs: { type: 'IDNeuronSet', neuron_ids: { type: 'NamedTuple', elements: [{ id: UUID }] } },
        layer: { type: 'PropertyNeuronSet', neuron_ids: { elements: [5] } },
      },
    };

    expect(withNamedNeuronIdLists(NEURON_SET_SCHEMA, config)).toBe(config);
  });
});
