import { describe, expect, it } from 'vitest';

import { defaultFlags } from '@/features/feature-flags/config';
import {
  listDataGroups,
  listStarts,
  splitByContent,
  totalOf,
} from '@/features/region-world/helpers';

import type { IRegionDataType } from '@/features/region-world/types';

const type = (title: string, count?: number, isFailed = false) =>
  ({ type: title, title, count, isFailed }) as unknown as IRegionDataType;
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
    expect(totalOf([type('a', 2), type('b', undefined, true)])).toBe(2);
  });
});
