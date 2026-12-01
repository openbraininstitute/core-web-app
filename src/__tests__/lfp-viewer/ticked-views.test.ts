import { describe, expect, it } from 'vitest';

import { contactGrid, placeVoxels } from '@/features/lfp-viewer/contact-grid';
import { rowsOfTraced, tickedRows } from '@/features/lfp-viewer/field-structure';

// A 6 × 6 × 6 lattice, 20 µm apart: contact 7 in the first plane along z, 50 in the second, 93 in the third
const positions = Float32Array.from(
  Array.from({ length: 216 }, (_, c) => [
    (c % 6) * 20,
    (Math.floor(c / 6) % 6) * 20,
    Math.floor(c / 36) * 20,
  ]).flat()
);
const grid = contactGrid(positions);
if (!grid) throw new Error('no grid');

describe('rowsOfTraced', () => {
  it('is a row of each traced contact, in their order, called as its trace is', () => {
    expect(rowsOfTraced([7, 2], ['+20 µm', '−20 µm'])).toEqual([
      { contacts: [7], lead: 7, label: '+20 µm' },
      { contacts: [2], lead: 2, label: '−20 µm' },
    ]);
  });
});

describe('tickedRows', () => {
  const rows = [
    { contacts: [0, 1], lead: 1, label: 'a' },
    { contacts: [2, 3], lead: 2, label: 'b' },
    { contacts: [4], lead: 4, label: 'c' },
  ];

  it('keeps the ticked contacts of the rows that have any, where two or more are ticked', () => {
    expect(tickedRows(rows, [0, 4])).toEqual([
      { contacts: [0], lead: 0, label: 'a' },
      { contacts: [4], lead: 4, label: 'c' },
    ]);
  });

  it('keeps every row with fewer than two ticked, or where the ticked make one row', () => {
    expect(tickedRows(rows, [2])).toBe(rows);
    expect(tickedRows(rows, [2, 3])).toBe(rows);
  });
});

describe('placeVoxels with ticked contacts', () => {
  it('boxes the ticked alone', () => {
    const { shown, centres } = placeVoxels(grid, null, new Set([7, 50, 93]));
    expect([...shown].sort((a, b) => a - b)).toEqual([7, 50, 93]);
    expect(centres.length).toBe(9);
  });

  it('boxes those of a slice that are ticked', () => {
    const axis = 2;
    const index = grid.sliceOf[axis][50];
    const { shown } = placeVoxels(grid, { axis, index }, new Set([7, 50, 93]));
    expect(shown).toEqual([50]);
  });

  it('boxes every contact with none ticked', () => {
    expect(placeVoxels(grid, null).shown.length).toBe(216);
  });
});
