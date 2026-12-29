import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  packBrain,
  packCells,
  unpackBrain,
  unpackCells,
} from '@/features/brain-atlas-viewer/load/pack';

import type { IBrainPack, IBrainSurface } from '@/features/brain-atlas-viewer/types';

const SIDE = 24;

function sheet(lift: number, withCoarse: boolean): IBrainSurface {
  const positions = new Float32Array(3 * SIDE * SIDE);
  const normals = new Int16Array(4 * SIDE * SIDE);
  const triangles: number[] = [];
  for (let row = 0; row < SIDE; row += 1) {
    for (let column = 0; column < SIDE; column += 1) {
      const at = row * SIDE + column;
      positions.set([row / SIDE, lift + Math.sin(column) / 9, column / SIDE], 3 * at);
      normals.set([0, 32767, 0, -32767], 4 * at);
      if (row + 1 === SIDE || column + 1 === SIDE) continue;
      triangles.push(at, at + 1, at + SIDE, at + 1, at + SIDE + 1, at + SIDE);
    }
  }
  const coarse = withCoarse ? triangles.slice(0, 30) : [];
  return {
    positions,
    normals,
    indices: Uint16Array.from([...triangles, ...coarse]),
    fine: triangles.length,
  };
}

const corners = (indices: ArrayLike<number>) => {
  const list = Array.from(indices);
  return Array.from({ length: list.length / 3 }, (_, i) => {
    const three = list.slice(3 * i, 3 * i + 3);
    const first = three.indexOf(Math.min(...three));
    return [...three.slice(first), ...three.slice(0, first)].join();
  }).sort();
};

const PACK: IBrainPack = {
  placement: {
    axes: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    centre: [5, 6, 7],
    scale: 0.123456789,
  },
  shell: sheet(0, true),
  parts: [
    {
      id: 'a',
      name: 'Área α',
      acronym: 'A',
      color: '#123456',
      volume: 4,
      surface: sheet(0.5, false),
    },
  ],
};

describe('brain files', () => {
  beforeAll(async () => {
    await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
  });

  it('gives back the brain it was made from', () => {
    const file = packBrain(PACK, MeshoptEncoder);
    const brain = unpackBrain(file.buffer, MeshoptDecoder);
    expect(brain.placement).toEqual(PACK.placement);
    const [{ surface, ...about }] = brain.parts;
    const [{ surface: made, ...known }] = PACK.parts;
    expect(about).toEqual(known);
    for (const [back, from] of [
      [brain.shell, PACK.shell],
      [surface, made],
    ]) {
      expect(back.fine).toBe(from.fine);
      expect(
        Math.max(...back.positions.map((v, i) => Math.abs(v - from.positions[i])))
      ).toBeLessThan(3e-4);
      expect(back.normals).toEqual(from.normals);
      expect(corners(back.indices.slice(0, back.fine))).toEqual(
        corners(from.indices.slice(0, from.fine))
      );
      expect(corners(back.indices.slice(back.fine))).toEqual(
        corners(from.indices.slice(from.fine))
      );
    }
  });

  it('gives back the cells it was made from', () => {
    const cells = {
      data: Uint8Array.from({ length: 32 }, (_, i) => i),
      size: [2, 2, 2] as [number, number, number],
      min: [-1, -1, -1] as [number, number, number],
      max: [1, 1, 1] as [number, number, number],
      count: 12,
    };
    expect(unpackCells(packCells(cells).buffer)).toEqual(cells);
  });

  it('refuses a brain file whose header misses a part', () => {
    const { buffer } = packCells({
      data: new Uint8Array(4),
      size: [1, 1, 1],
      min: [0, 0, 0],
      max: [1, 1, 1],
      count: 1,
    });
    expect(() => unpackBrain(buffer, MeshoptDecoder)).toThrow(/placement/);
    expect(() => unpackCells(packBrain(PACK, MeshoptEncoder).buffer)).toThrow(/size/);
  });

  it('refuses another kind of file', () => {
    expect(() => unpackBrain(new ArrayBuffer(16), MeshoptDecoder)).toThrow();
  });
});
