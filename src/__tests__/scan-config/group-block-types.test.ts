import { describe, expect, it } from 'vitest';

import { groupBlockTypes, showsBlockTypeGroupHeadings } from '@/features/scan-config/helpers';

import type { TBlock } from '@/features/scan-config/types';

const block = (title: string, group?: string) =>
  ({ title, description: '', block_type_group: group }) as unknown as TBlock;

describe('groupBlockTypes', () => {
  it('gathers block types under their group, in order of first appearance', () => {
    const groups = groupBlockTypes([
      block('a', 'Biophysical'),
      block('b', 'Point'),
      block('c', 'Biophysical'),
      block('d'),
    ]);
    expect(groups.map((g) => [g.name, g.blocks.map((b) => b.title)])).toEqual([
      ['Biophysical', ['a', 'c']],
      ['Point', ['b']],
      [undefined, ['d']],
    ]);
  });

  it('shows headings only when there is more than one group and one is named', () => {
    expect(showsBlockTypeGroupHeadings(groupBlockTypes([block('a'), block('b')]))).toBe(false);
    expect(showsBlockTypeGroupHeadings(groupBlockTypes([block('a', 'X'), block('b', 'X')]))).toBe(
      false
    );
    expect(showsBlockTypeGroupHeadings(groupBlockTypes([block('a', 'X'), block('b')]))).toBe(true);
  });
});
