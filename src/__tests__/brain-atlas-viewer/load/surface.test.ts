import { describe, expect, it } from 'vitest';

import { ATLAS_PRESENTATIONS, DEFAULT_PRESENTATION } from '@/features/brain-atlas-viewer/constants';
import { buildSurface, place, placementOf, weld } from '@/features/brain-atlas-viewer/load/surface';
import { SPECIES_TAXONOMY_IDS } from '@/features/brain-region-hierarchy/types';

function ball(radiusAt: (polar: number, turn: number) => number, isInsideOut = false) {
  const [rows, columns] = [40, 80];
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= rows; i += 1) {
    for (let j = 0; j <= columns; j += 1) {
      const [polar, turn] = [(i / rows) * Math.PI, (j / columns) * 2 * Math.PI];
      const radius = radiusAt(polar, turn);
      positions.push(
        radius * Math.sin(polar) * Math.cos(turn),
        radius * Math.cos(polar),
        radius * Math.sin(polar) * Math.sin(turn)
      );
      if (i === rows || j === columns) continue;
      const at = i * (columns + 1) + j;
      const below = at + columns + 1;
      const corners = isInsideOut
        ? [at, below, at + 1, at + 1, below, below + 1]
        : [at, at + 1, below, at + 1, below + 1, below];
      indices.push(...corners);
    }
  }
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices) };
}

function radii(positions: Float32Array) {
  return Array.from({ length: positions.length / 3 }, (_, i) =>
    Math.hypot(positions[3 * i], positions[3 * i + 1], positions[3 * i + 2])
  );
}

describe('placement', () => {
  const box = new Float32Array([0, 0, 0, 40, 20, 10]);

  it('centres an atlas and gives it a radius of one', () => {
    const placed = place(box, placementOf(box, DEFAULT_PRESENTATION));
    expect(Math.hypot(...placed.subarray(0, 3))).toBeCloseTo(1);
    expect(placed[0] + placed[3]).toBeCloseTo(0);
  });

  it.each(Object.entries(ATLAS_PRESENTATIONS))('turns %s without mirroring it', (_, atlas) => {
    const [x, y, z] = placementOf(box, atlas).axes;
    const determinant =
      x[0] * (y[1] * z[2] - y[2] * z[1]) -
      x[1] * (y[0] * z[2] - y[2] * z[0]) +
      x[2] * (y[0] * z[1] - y[1] * z[0]);
    expect(determinant).toBe(1);
  });

  it('puts the front of the mouse brain ahead and its top up', () => {
    const mouse = ATLAS_PRESENTATIONS[SPECIES_TAXONOMY_IDS.MUS_MUSCULUS];
    const [x, y, z] = place(box, placementOf(box, mouse));
    expect(z).toBeGreaterThan(0);
    expect(y).toBeGreaterThan(0);
    expect(Math.abs(x)).toBeLessThan(Math.abs(z));
  });
});

describe('weld', () => {
  it('joins the vertices at one place and drops the flat triangles', () => {
    const mesh = {
      positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]),
      indices: new Uint32Array([0, 1, 2, 3, 5, 4, 1, 3, 2]),
    };
    const welded = weld(mesh);
    expect(welded.positions).toHaveLength(12);
    expect([...welded.indices]).toEqual([0, 1, 2, 1, 3, 2]);
  });
});

describe('buildSurface', () => {
  it('takes the steps out of a voxel mesh and keeps its size', () => {
    const stepped = ball((polar, turn) => 1 + 0.02 * Math.sign(Math.sin(40 * polar + 37 * turn)));
    const smoothed = radii(buildSurface(stepped, 10).positions);
    const mean = smoothed.reduce((sum, radius) => sum + radius, 0) / smoothed.length;
    const spread = Math.sqrt(
      smoothed.reduce((sum, radius) => sum + (radius - mean) ** 2, 0) / smoothed.length
    );
    expect(mean).toBeCloseTo(1, 1);
    expect(spread).toBeLessThan(0.01);
  });

  it.each([false, true])('faces out whichever way its triangles turn (inside out: %s)', (flip) => {
    const { positions, normals } = buildSurface(
      ball(() => 1, flip),
      0
    );
    for (let i = 0; i < positions.length / 3; i += 97) {
      const outward =
        positions[3 * i] * normals[4 * i] +
        positions[3 * i + 1] * normals[4 * i + 1] +
        positions[3 * i + 2] * normals[4 * i + 2];
      expect(outward).toBeGreaterThan(30_000);
    }
  });

  it('tells the grooves from the crowns', () => {
    const { positions, normals } = buildSurface(
      ball((polar) => 1 + 0.06 * Math.cos(10 * polar)),
      0
    );
    const depths = { groove: [] as number[], crown: [] as number[] };
    radii(positions).forEach((radius, i) => {
      if (Math.abs(positions[3 * i + 1]) > 0.8) return;
      if (radius < 0.95) depths.groove.push(normals[4 * i + 3]);
      if (radius > 1.05) depths.crown.push(normals[4 * i + 3]);
    });
    expect(Math.min(...depths.groove)).toBeGreaterThan(Math.max(...depths.crown));
  });
});
