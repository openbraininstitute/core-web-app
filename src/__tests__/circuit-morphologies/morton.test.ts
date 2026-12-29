import { describe, expect, it } from 'vitest';

import {
  mortonOrder,
  mortonPermutation,
  mortonSorted,
} from '@/features/circuit-viewer/morphologies/load/morton';

import { PACKING, packedOf, unpackedOf } from './packed';

import type { BoxSegments, MorphologySegments } from '@/features/circuit-viewer/morphologies/types';

/** A segment a point, from it to a micrometre along x, each of a cell and a type of its own. */
const segmentsFrom = (points: number[][]): MorphologySegments => ({
  segments: Float32Array.from(points.flatMap(([x, y, z]) => [x, y, z, 1, x + 1, y, z, 2])),
  segmentCells: Uint32Array.from(points, (_, i) => 10 + i),
  segmentTypes: Uint8Array.from(points, (_, i) => i + 1),
});

const startsOf = ({ segments, segmentCells }: BoxSegments) =>
  Array.from(segmentCells, (_, i) => Array.from(segments.subarray(8 * i, 8 * i + 3)));

describe('mortonOrder', () => {
  it('orders segments by their midpoints, x, y then z at each step, each with its cell and type', () => {
    const corners = [
      [0, 10, 10],
      [10, 0, 0],
      [10, 10, 0],
      [0, 0, 10],
      [0, 0, 0],
      [10, 0, 10],
      [0, 10, 0],
      [10, 10, 10],
    ];
    const out = mortonOrder(segmentsFrom(corners), PACKING);
    const starts = startsOf(out);
    expect(starts).toEqual([
      [0, 0, 0],
      [10, 0, 0],
      [0, 10, 0],
      [10, 10, 0],
      [0, 0, 10],
      [10, 0, 10],
      [0, 10, 10],
      [10, 10, 10],
    ]);
    starts.forEach(([x, y, z], i) => {
      const was = corners.findIndex((corner) => corner.join() === [x, y, z].join());
      expect(out.segmentCells[i]).toBe(10 + was);
      expect(out.segmentTypes[i]).toBe(was + 1);
      expect(Array.from(out.segments.subarray(8 * i + 3, 8 * i + 8))).toEqual([1, x + 1, y, z, 2]);
    });
  });

  it('keeps the order they came in for segments of one code', () => {
    const together = [
      [5, 5, 5],
      [0, 0, 0],
      [5, 5, 5.001],
      [5, 5, 5.002],
    ];
    const out = mortonOrder(segmentsFrom(together), PACKING);
    expect(Array.from(out.segmentCells)).toEqual([11, 10, 12, 13]);
  });

  it('leaves a single segment as it is', () => {
    const one = segmentsFrom([[1, 2, 3]]);
    expect(mortonOrder(one, PACKING)).toBe(one);
  });

  it('orders packed ends as it orders the same ends as floats', () => {
    const floats = segmentsFrom([
      [0, 10, 10],
      [10, 0, 0],
      [10, 10, 0],
      [0, 0, 10],
      [0, 0, 0],
      [5, 5, 5],
    ]);
    const ordered = mortonOrder(floats, PACKING);
    const packed = mortonOrder({ ...floats, segments: packedOf(floats.segments) }, PACKING);

    expect(packed.segments).toBeInstanceOf(Uint32Array);
    expect([...unpackedOf(packed.segments as Uint32Array)]).toEqual([...ordered.segments]);
    expect(packed.segmentCells).toEqual(ordered.segmentCells);
    expect(packed.segmentTypes).toEqual(ordered.segmentTypes);
  });
});

describe('points in the Morton order', () => {
  it('are where the permutation says each comes from, with their positions in that order', () => {
    const points = Float32Array.of(10, 10, 10, 0, 0, 0, 10, 0, 0, 0, 10, 0);
    const { order, sorted } = mortonSorted(points);
    expect([...order]).toEqual([...mortonPermutation(points)]);
    for (let to = 0; to < order.length; to++) {
      expect([...sorted.subarray(3 * to, 3 * to + 3)]).toEqual([
        ...points.subarray(3 * order[to], 3 * order[to] + 3),
      ]);
    }
  });

  it('are only those that have a position, under the numbers they came with', () => {
    const points = Float32Array.of(10, 10, 10, NaN, NaN, NaN, 0, 0, 0, NaN, NaN, NaN, 10, 0, 0);
    const { order, sorted } = mortonSorted(points);
    expect([...order]).toEqual([2, 4, 0]);
    expect([...sorted]).toEqual([0, 0, 0, 10, 0, 0, 10, 10, 10]);
  });

  it('are none where no point has a position', () => {
    const { order, sorted } = mortonSorted(new Float32Array(6).fill(Number.NaN));
    expect(order).toHaveLength(0);
    expect(sorted).toHaveLength(0);
  });
});
