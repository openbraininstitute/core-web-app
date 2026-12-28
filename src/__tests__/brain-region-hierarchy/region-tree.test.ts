import { describe, expect, it } from 'vitest';

import {
  childrenShown,
  openAtFirst,
  pathTo,
  regionsShown,
  searchRegions,
} from '@/features/brain-region-hierarchy/region-tree';
import { markRanges } from '@/utils/mark-ranges';

import type { ITreeRegion } from '@/features/brain-region-hierarchy/types';

const region = (name: string, acronym: string, children: ITreeRegion[] = []): ITreeRegion => ({
  id: name,
  name,
  acronym,
  color: '#fff',
  children,
});

const superior = region('superior temporal gyrus', 'STG', [region('Area Te 3 (STG)', 'Te 3')]);
const temporal = region('temporal lobe', 'TL', [superior, region('fusiform gyrus', 'FG')]);
const root = region('root', 'root', [
  region('cerebral cortex', 'CX', [region('Temporal-to-Parietal (GapMap)', 'GM'), temporal]),
  region('Interbrain', 'IB', [region('Thalamus', 'TH'), region('Hypothalamus', 'HY')]),
  region('Hippocampal region', 'HIP', [region('Field CA1', 'CA1')]),
  region('Barrel field', 'SSp-bfd', [
    region('Barrel field, layer 4', 'SSp-bfd4'),
    region('Barrel field, layer 5', 'SSp-bfd5'),
  ]),
]);

const found = (text: string) => [...(searchRegions(root, text)?.matches.keys() ?? [])];
const best = (text: string) => searchRegions(root, text)?.best;
const marked = (text: string, name: string) =>
  markRanges(name, searchRegions(root, text)?.matches.get(name)?.name ?? [])
    .filter(({ hit }) => hit)
    .map(({ part }) => part);

describe('searchRegions', () => {
  it('finds a region by its name or its acronym, the closest one first', () => {
    expect(best('th')).toBe('Thalamus');
    expect(best('thala')).toBe('Thalamus');
    expect(best('ca1')).toBe('Field CA1');
    expect(best('temporal')).toBe('temporal lobe');
    expect(best('temperal')).toBe('temporal lobe');
  });

  it.each([
    ['temperal lobe', 'temporal lobe'],
    ['hipocampus', 'Hippocampal region'],
    ['fusifrom', 'fusiform gyrus'],
    ['hypothalmus', 'Hypothalamus'],
  ])('forgives the typing mistake in "%s"', (typed, name) => {
    expect(best(typed)).toBe(name);
  });

  it('needs every word, in any order', () => {
    expect(found('gyrus temporal superior')).toEqual(['superior temporal gyrus']);
    expect(found('barrel layer 4')).toEqual(['Barrel field, layer 4']);
  });

  it('marks what matched, typing mistakes included', () => {
    expect(marked('temporal', 'superior temporal gyrus')).toEqual(['temporal']);
    expect(marked('temperal', 'superior temporal gyrus')).toEqual(['temporal']);
  });

  it('searches from the first letter, by the start of a word', () => {
    expect(found('h').sort()).toEqual(['Hippocampal region', 'Hypothalamus']);
    expect(found('4')).toEqual(['Barrel field, layer 4']);
  });

  it('keeps only the regions that hold the words, once any does', () => {
    expect(found('thalamus').sort()).toEqual(['Hypothalamus', 'Thalamus']);
    expect(found('temporal').sort()).toEqual([
      'Temporal-to-Parietal (GapMap)',
      'superior temporal gyrus',
      'temporal lobe',
    ]);
  });

  it('takes no typing mistake in a short word, nor one that starts inside a word', () => {
    expect(found('intr')).toEqual([]);
    expect(found('amporal')).toEqual([]);
  });

  it('has nothing to search without a word, and tells when nothing matches', () => {
    expect(searchRegions(root, '  ')).toBeNull();
    expect(searchRegions(root, 'xyzq')?.matches.size).toBe(0);
  });
});

describe('openAtFirst', () => {
  it('opens the levels that stay easy to look over', () => {
    expect(openAtFirst(root)).toContain('temporal lobe');
    const wide = region('root', 'root', [
      region('few', 'F', [region('child', 'C')]),
      region(
        'many',
        'M',
        Array.from({ length: 60 }, (_, i) => region(`m${i}`, `m${i}`))
      ),
    ]);
    expect([...openAtFirst(wide)]).toEqual(['root']);
  });
});

describe('the tree while searching', () => {
  const isOpen = (text: string, id: string) => !!searchRegions(root, text)?.open.has(id);

  it('keeps a match shut when its layers only repeat its name, unless a layer is the best one', () => {
    expect(isOpen('barrel field', 'Barrel field')).toBe(false);
    expect(isOpen('barrel layer 4', 'Barrel field')).toBe(true);
    expect(isOpen('SSp-bfd4', 'Barrel field')).toBe(true);
    expect(isOpen('temporal', 'temporal lobe')).toBe(true);
  });

  it('keeps only the branches that lead to a match', () => {
    const hits = searchRegions(root, 'fusiform');
    const shown = regionsShown(root, hits, (id) => isOpen('fusiform', id));
    expect(shown.map(({ id }) => id)).toEqual([
      'root',
      'cerebral cortex',
      'temporal lobe',
      'fusiform gyrus',
    ]);
  });

  it('still opens a match on all its regions', () => {
    const hits = searchRegions(root, 'hippocampal');
    expect(childrenShown(root.children[2], hits).map(({ id }) => id)).toEqual(['Field CA1']);
  });
});

describe('pathTo', () => {
  it('names every region on the way, or nothing', () => {
    expect(pathTo(root, 'fusiform gyrus')?.map(({ name }) => name)).toEqual([
      'root',
      'cerebral cortex',
      'temporal lobe',
      'fusiform gyrus',
    ]);
    expect(pathTo(root, 'missing')).toBeNull();
  });
});
