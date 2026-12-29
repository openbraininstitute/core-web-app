import { describe, expect, it } from 'vitest';

import { positionSteps } from '@/features/circuit-nodes/worker/staged-positions';

const cellsOf = (count: number) =>
  positionSteps(count).map((step) => step.reduce((sum, { start, end }) => sum + end - start, 0));

describe('positionSteps', () => {
  it.each([
    1, 7, 8, 9, 98_304, 98_305, 250_001, 1_000_003, 4_234_929,
  ])('reads each of %i cells once', (count) => {
    const rows = positionSteps(count)
      .flat()
      .sort((a, b) => a.start - b.start);
    expect(rows[0].start).toBe(0);
    expect(rows[rows.length - 1].end).toBe(count);
    for (let i = 1; i < rows.length; i++) expect(rows[i].start).toBe(rows[i - 1].end);
  });

  it('begins with 98,304 cells from eight places of the file, then a quarter, half and all', () => {
    const [first] = positionSteps(4_234_929);
    expect(first).toHaveLength(8);
    expect(first.map(({ start }) => start)).toEqual(
      Array.from({ length: 8 }, (_, i) => Math.floor((i * 4_234_929) / 8))
    );
    const cells = cellsOf(4_234_929);
    expect(cells[0]).toBe(98_304);
    expect(cells[0] + cells[1]).toBeCloseTo(4_234_929 / 4, -2);
    expect(cells[0] + cells[1] + cells[2]).toBeCloseTo(4_234_929 / 2, -2);
    expect(cells).toHaveLength(4);
  });

  it('leaves out a step that would add little', () => {
    expect(cellsOf(400_000)).toEqual([98_304, 101_696, 200_000]);
    expect(cellsOf(150_000)).toEqual([150_000]);
    expect(cellsOf(1000)).toEqual([1000]);
  });

  it('has nothing to read where there are no cells', () => {
    expect(cellsOf(0)).toEqual([0]);
  });
});
