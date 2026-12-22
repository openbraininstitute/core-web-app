// @vitest-environment node

import { describe, expect, it } from 'vitest';

import {
  CHUNK_VERTICES,
  chunkBounds,
  decodeRawMesh,
  mergeSpines,
  rotate,
  spineRuns,
  surfaceOf,
} from '@/features/skeletonized-morphology-viewer/pack/view';
import { assignSections } from '@/features/skeletonized-morphology-viewer/statistics/tube-sections';

import type { TStoredMesh } from '@/features/skeletonized-morphology-viewer/types';

/** A raw mesh as the pack stores it. */
function rawBytes(positions: number[], indices: number[], normals?: number[]): Uint8Array {
  const v = positions.length / 3;
  const out = new DataView(new ArrayBuffer(8 + v * 12 * (normals ? 2 : 1) + indices.length * 4));
  out.setUint32(0, v, true);
  out.setUint32(4, indices.length, true);
  let at = 8;
  for (const p of [...positions, ...(normals ?? [])]) {
    out.setFloat32(at, p, true);
    at += 4;
  }
  for (const i of indices) {
    out.setUint32(at, i, true);
    at += 4;
  }
  return new Uint8Array(out.buffer);
}

const TRIANGLE: TStoredMesh = {
  positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
  normals: null,
  indices: new Uint32Array([0, 1, 2]),
};

describe('the view part', () => {
  it('reads a raw mesh, with or without normals', () => {
    const plain = decodeRawMesh(rawBytes([0, 0, 0, 1, 0, 0, 0, 1, 0], [0, 1, 2]), false);
    expect([...plain.positions]).toEqual([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    expect(plain.normals).toBeNull();
    expect([...plain.indices]).toEqual([0, 1, 2]);
    const lit = decodeRawMesh(rawBytes([0, 0, 0], [], [0, 0, 1]), true);
    expect([...(lit.normals ?? [])]).toEqual([0, 0, 1]);
    expect(() => decodeRawMesh(rawBytes([0, 0, 0], [0, 0, 0]).subarray(0, 12), false)).toThrow(
      /cut short/
    );
  });

  it('turns a vector by a quaternion', () => {
    const quarter = Math.SQRT1_2;
    const [x, y, z] = rotate([0, 0, quarter, quarter], 1, 0, 0);
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(1);
    expect(z).toBeCloseTo(0);
  });

  it('places a mesh, its normals from its faces where it has none', () => {
    const surface = surfaceOf(TRIANGLE, { rotation: [0, 0, 0, 1], at: [10, 0, -1] });
    expect([...surface.positions.slice(0, 3)]).toEqual([10, 0, -1]);
    expect([...surface.normals.slice(0, 4)]).toEqual([0, 0, 127, 0]);
    expect(surface.indices).toBeInstanceOf(Uint16Array);
  });

  it('merges spines with their numbers, indices moved past the spines before them', () => {
    const where = [0, 1, 2].map((s) => ({
      rotation: [0, 0, 0, 1] as [number, number, number, number],
      at: [s * 5, 0, 0] as [number, number, number],
    }));
    const chunk = mergeSpines([TRIANGLE, TRIANGLE, TRIANGLE], where, 1, 3);
    expect([...chunk.spineIds]).toEqual([1, 1, 1, 2, 2, 2]);
    expect([...chunk.indices]).toEqual([0, 1, 2, 3, 4, 5]);
    expect(chunk.positions[9]).toBe(10);
    expect([chunk.first, chunk.end]).toEqual([1, 3]);
    expect([...chunk.starts]).toEqual([0, 3, 6]);
    const [cx, , , r] = chunk.sphere;
    expect(cx).toBeCloseTo(8);
    expect(r).toBeGreaterThan(3);
  });

  it('cuts the spines into chunks under the 16-bit limit, a larger spine alone', () => {
    expect(chunkBounds([30_000, 30_000, 10_000, 70_000, 5])).toEqual([
      [0, 2],
      [2, 3],
      [3, 4],
      [4, 5],
    ]);
    expect(chunkBounds([CHUNK_VERTICES])).toEqual([[0, 1]]);
    expect(chunkBounds([])).toEqual([]);
  });

  it('fetches spines near one another in the file as one run', () => {
    expect(spineRuns([12, 3, 5, 30, 4, 3])).toEqual([[3, 4, 5], [12], [30]]);
  });
});

describe('the sections of the tube', () => {
  it('gives each vertex the nearest segment of its own type', () => {
    // A soma at the origin, a basal section along +x and an axon along -x.
    const points = new Float32Array([
      0, 0, 0, 4, 2, 0, 0, 1, 10, 0, 0, 1, -2, 0, 0, 1, -10, 0, 0, 1,
    ]);
    const structure = new Int32Array([0, 1, -1, 1, 3, 0, 3, 2, 0]);
    const positions = new Float32Array([6, 0.5, 0, -6, 0.5, 0, -6, 0.5, 0, 0, 0, 0]);
    const types = new Uint8Array([3, 2, 3, 1]);
    const rows = assignSections(positions, types, [0, 0, 0], points, structure);
    expect([...rows]).toEqual([1, 2, -1, -1]);
  });
});
