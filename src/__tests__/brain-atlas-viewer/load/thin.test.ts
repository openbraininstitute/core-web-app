import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildSurface } from '@/features/brain-atlas-viewer/load/surface';
import { lightSurface, thinSurface } from '@/features/brain-atlas-viewer/load/thin';

const ROWS = 80;
const COLUMNS = 160;

function sphere() {
  const positions = new Float32Array(3 * (ROWS + 1) * COLUMNS);
  const indices: number[] = [];
  for (let row = 0; row <= ROWS; row += 1) {
    for (let column = 0; column < COLUMNS; column += 1) {
      const at = row * COLUMNS + column;
      const polar = (Math.PI * (row + 0.01)) / (ROWS + 0.02);
      const around = (2 * Math.PI * column) / COLUMNS;
      positions.set(
        [Math.sin(polar) * Math.cos(around), Math.cos(polar), Math.sin(polar) * Math.sin(around)],
        3 * at
      );
      if (row === ROWS) continue;
      const next = row * COLUMNS + ((column + 1) % COLUMNS);
      indices.push(at, next, at + COLUMNS, next, next + COLUMNS, at + COLUMNS);
    }
  }
  return { positions, indices: Uint32Array.from(indices) };
}

beforeAll(async () => {
  await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
});

describe('thinSurface', () => {
  it('keeps the shape with far fewer triangles, in a fine and a coarse level', () => {
    const whole = buildSurface(sphere(), 0);
    const thin = thinSurface(whole, { simplifier: MeshoptSimplifier, encoder: MeshoptEncoder });
    const vertices = thin.positions.length / 3;

    expect(thin.fine).toBeLessThan(0.3 * whole.indices.length);
    expect(thin.indices.length).toBeGreaterThan(thin.fine);
    expect(thin.indices.length - thin.fine).toBeLessThan(thin.fine);
    expect(Math.max(...thin.indices)).toBeLessThan(vertices);
    expect(thin.normals).toHaveLength(4 * vertices);
    for (let i = 0; i < thin.positions.length; i += 3) {
      expect(Math.hypot(...thin.positions.subarray(i, i + 3))).toBeCloseTo(1, 2);
    }
  });
});

describe('lightSurface', () => {
  it('keeps the shape of a finished surface in one lighter level', () => {
    const tools = { simplifier: MeshoptSimplifier, encoder: MeshoptEncoder };
    const thin = thinSurface(buildSurface(sphere(), 0), tools);
    const light = lightSurface(thin, tools);

    expect(light.fine).toBeGreaterThan(0);
    expect(light.fine).toBeLessThan(thin.fine);
    expect(light.indices).toHaveLength(light.fine);
    for (let i = 0; i < light.positions.length; i += 3) {
      expect(Math.hypot(...light.positions.subarray(i, i + 3))).toBeCloseTo(1, 2);
    }
  });
});
