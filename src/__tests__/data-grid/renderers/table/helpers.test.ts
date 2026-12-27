import { describe, expect, it } from 'vitest';

import { MoveDirection } from '@/features/data-grid/renderers/table/constants';
import { besideColumn, passedColumn, pickRow } from '@/features/data-grid/renderers/table/helpers';

import type { IPickKeys, IPicks } from '@/features/data-grid/renderers/table/types';

const PAGE = Array.from({ length: 11 }, (_, index) => String(index));
const CLICK = { shift: false, meta: false };
const SHIFT = { shift: true, meta: false };
const CTRL_SHIFT = { shift: true, meta: true };

function picking({
  single = false,
  locked = [] as string[],
  start = { picked: [], anchor: {} } as IPicks,
} = {}) {
  let picks = start;
  const pickable = new Set(PAGE.filter((id) => !locked.includes(id)));
  return (id: number, keys: IPickKeys) => {
    picks = pickRow({ id: String(id), keys, single, ...picks, pageIds: PAGE, pickable });
    return picks.picked.join(' ');
  };
}

describe('pickRow', () => {
  it('grows, shrinks and restarts a range from the last plain pick', () => {
    const pick = picking();

    expect(pick(2, CLICK)).toBe('2');
    expect(pick(5, SHIFT)).toBe('2 3 4 5');
    expect(pick(8, SHIFT)).toBe('2 3 4 5 6 7 8');
    expect(pick(4, SHIFT)).toBe('2 3 4');
    expect(pick(10, CLICK)).toBe('2 3 4 10');
    expect(pick(7, SHIFT)).toBe('2 3 4 10 7 8 9');
    expect(pick(4, CLICK)).toBe('2 3 10 7 8 9');
    expect(pick(1, SHIFT)).toBe('1 2 3 4');
  });

  it('skips the rows of a range that cannot be picked', () => {
    const pick = picking({ locked: ['3', '6'] });

    pick(1, CLICK);
    expect(pick(8, SHIFT)).toBe('1 2 4 5 7 8');
  });

  it('starts a range at the first row after the whole page was picked', () => {
    const pick = picking({ start: { picked: PAGE, anchor: { all: true } } });

    expect(pick(2, SHIFT)).toBe('0 1 2');
  });

  it('starts anew when the range began on another page', () => {
    const pick = picking({ start: { picked: [], anchor: { root: 'elsewhere' } } });

    expect(pick(3, SHIFT)).toBe('3');
    expect(pick(5, SHIFT)).toBe('3 4 5');
  });

  it('unpicks a range with ctrl and shift from an unpicked row', () => {
    const pick = picking();

    expect(pick(3, CTRL_SHIFT)).toBe('');
    pick(1, CLICK);
    pick(5, SHIFT);
    pick(2, CLICK);
    expect(pick(4, CTRL_SHIFT)).toBe('1 5');
  });

  it('holds one row in single mode', () => {
    const pick = picking({ single: true });

    expect(pick(1, CLICK)).toBe('1');
    expect(pick(4, SHIFT)).toBe('4');
    expect(pick(4, CLICK)).toBe('');
  });
});

describe('passedColumn', () => {
  const widths = new Map([
    ['a', 300],
    ['b', 100],
    ['c', 200],
  ]);
  const passed = (id: string, x: number, direction: 'left' | 'right') =>
    passedColumn({ shown: ['a', 'b', 'c'], widths, id, x, direction });

  it('names the neighbour once the pointer is past it', () => {
    expect(passed('b', 290, MoveDirection.Left)).toBe('a');
    expect(passed('b', 310, MoveDirection.Left)).toBeUndefined();
    expect(passed('a', 300, MoveDirection.Right)).toBeUndefined();
    expect(passed('a', 301, MoveDirection.Right)).toBe('b');
    expect(passed('a', 401, MoveDirection.Right)).toBe('c');
  });

  it('stops at the ends of the row', () => {
    expect(passed('c', -500, MoveDirection.Left)).toBe('a');
    expect(passed('a', 9999, MoveDirection.Right)).toBe('c');
  });
});

describe('besideColumn', () => {
  it('puts a column before or after its new neighbour, hidden ones included', () => {
    const order = ['a', 'hidden', 'b', 'c'];

    expect(besideColumn(order, 'c', 'b', MoveDirection.Left)).toEqual(['a', 'hidden', 'c', 'b']);
    expect(besideColumn(order, 'a', 'b', MoveDirection.Right)).toEqual(['hidden', 'b', 'a', 'c']);
  });
});
