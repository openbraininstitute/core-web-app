import { describe, expect, it } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { defaultFlags } from '@/features/feature-flags/config';
import {
  belongsToRegion,
  hasNoData,
  listDataGroups,
  listStarts,
  splitByContent,
  totalOf,
} from '@/features/region-world/helpers';

import type { IRegionDataGroup, IRegionDataType } from '@/features/region-world/types';

const type = (title: string, count?: number | null) =>
  ({ type: title, title, count }) as unknown as IRegionDataType;
const titles = (types: IRegionDataType[]) => types.map(({ title }) => title);

describe('listDataGroups', () => {
  it('leaves out a category with no type of the region', () => {
    expect(listDataGroups(defaultFlags, () => false)).toEqual([]);
  });

  it('keeps only the types of the region', () => {
    const all = listDataGroups(defaultFlags, () => true);
    const [wanted] = all[0].types;
    const some = listDataGroups(defaultFlags, (one) => one === wanted.type);
    expect(some.flatMap(({ types }) => types)).toEqual([wanted]);
  });
});

describe('belongsToRegion', () => {
  it('leaves out a type the server cannot filter by region', () => {
    expect(belongsToRegion(ExtendedEntitiesTypeDict.CellMorphology)).toBe(true);
    expect(belongsToRegion(ExtendedEntitiesTypeDict.SimulatableExtracellularRecordingArray)).toBe(
      false
    );
  });
});

describe('hasNoData', () => {
  const group = (...counts: (number | null | undefined)[]) =>
    ({
      key: 'k',
      title: 'k',
      types: counts.map((n) => type('a', n)),
    }) as unknown as IRegionDataGroup;

  it('is true only when every count is a known zero', () => {
    expect(hasNoData([group(0, 0), group(0)])).toBe(true);
    expect(hasNoData([group(0), group(0, 1)])).toBe(false);
    expect(hasNoData([group(0), group(undefined)])).toBe(false);
    expect(hasNoData([group(0), group(null)])).toBe(false);
  });
});

describe('listStarts', () => {
  it('lists workflows that can run and that read data', () => {
    const starts = listStarts(defaultFlags);
    expect(starts.length).toBeGreaterThan(0);
    for (const { workflow, inputs } of starts) {
      expect(workflow.disabled).toBeFalsy();
      expect(inputs.length).toBeGreaterThan(0);
    }
  });
});

describe('splitByContent', () => {
  it('puts the fullest type first and the empty ones apart', () => {
    const { filled, empty } = splitByContent([type('a', 2), type('b', 0), type('c', 9)]);
    expect(titles(filled)).toEqual(['c', 'a']);
    expect(titles(empty)).toEqual(['b']);
  });

  it('keeps the order while a count is on its way', () => {
    const { filled } = splitByContent([type('a', 2), type('b'), type('c', 9)]);
    expect(titles(filled)).toEqual(['a', 'b', 'c']);
  });

  it('counts a type that failed as nothing', () => {
    expect(totalOf([type('a', 2), type('b', null)])).toBe(2);
  });
});
