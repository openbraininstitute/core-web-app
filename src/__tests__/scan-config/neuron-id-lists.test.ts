import { describe, expect, it } from 'vitest';

import { scanParamValueText } from '@/features/scan-config/components/scan-params';
import {
  isNeuronIdList,
  neuronIdListText,
  neuronIdListTitle,
  parseNeuronIdLists,
  sortedIds,
  storeNeuronIdLists,
} from '@/features/scan-config/helpers';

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

  it("reads a missing, blank or obi-one's default name as no name", () => {
    expect(
      parseNeuronIdLists([
        { elements: [3] },
        { name: '  ', elements: [4] },
        { name: 'Default name', elements: [5] },
      ]).map((list) => list.name)
    ).toEqual(['', '', '']);
  });

  it('starts from one empty list when there is no value', () => {
    expect(parseNeuronIdLists(null)).toEqual([{ name: '', elements: [] }]);
    expect(parseNeuronIdLists(undefined)).toEqual([{ name: '', elements: [] }]);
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

  it('stores one empty list as no value, so the field reads as required', () => {
    expect(storeNeuronIdLists([{ name: 'Default name', elements: [] }])).toBeNull();
  });

  it('stores several lists as a scan, an empty one included', () => {
    expect(
      storeNeuronIdLists([
        { name: 'pair_1', elements: [5, 9] },
        { name: '', elements: [] },
        { name: '  ', elements: [4] },
      ])
    ).toEqual([
      { type: 'NamedTuple', name: 'pair_1', elements: [5, 9] },
      { type: 'NamedTuple', name: 'Default name', elements: [] },
      { type: 'NamedTuple', name: 'Default name', elements: [4] },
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
    expect(neuronIdListText({ name: 'Default name', elements: [45, 12] })).toBe('12, 45');
  });

  it('shows the first and the last id with the count when there are many', () => {
    const elements = Array.from({ length: 32 }, (_, i) => 6211 - i * 3);
    expect(neuronIdListText({ name: 'Default name', elements })).toBe('6118 … 6211 · 32 IDs');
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
