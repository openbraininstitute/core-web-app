// @vitest-environment node

import { describe, expect, it } from 'vitest';

import { analyse } from '@/features/skeletonized-morphology-viewer/statistics/arbors';

import { neuron } from './fixtures';

const spines = (positions: number[], sections: number[], types: number[]) => ({
  positions: new Float32Array(positions),
  sections: new Int32Array(sections),
  types: new Uint8Array(types),
  typeCount: 2,
});

describe('the arbors of a neuron', () => {
  const { points, structure } = neuron();
  const a = analyse(
    points,
    structure,
    spines([10, 0, 1, 30, 0, 1, 0, 10, 4], [1, 1, 3], [0, 1, 0])
  );

  it('lists one arbor per root, apical before a longer basal, named by neurite type', () => {
    expect(a.arbors.map((x) => [x.name, x.index, x.root, x.rows])).toEqual([
      ['Apical 1', 0, 2, [2, 3, 4]],
      ['Basal 1', 1, 1, [1]],
    ]);
  });

  it("measures each arbor from the file's points", () => {
    const [apical, basal] = a.arbors;
    expect(basal).toMatchObject({ sections: 1, branchPoints: 0, terminals: 1, maxOrder: 0 });
    expect(basal.length).toBeCloseTo(30);
    expect(basal.maxPath).toBeCloseTo(30);
    expect(basal.maxRadial).toBeCloseTo(30);
    expect(basal.meanDiameter).toBeCloseTo(2);
    expect(basal.surface).toBeCloseTo(60 * Math.PI);
    expect(basal.volume).toBeCloseTo(30 * Math.PI);
    expect(apical).toMatchObject({ sections: 3, branchPoints: 1, terminals: 2, maxOrder: 1 });
    expect(apical.length).toBeCloseTo(20);
    expect(apical.maxPath).toBeCloseTo(15);
    expect(apical.maxRadial).toBeCloseTo(Math.hypot(10, 5));
    expect(apical.min).toEqual([0, 0, -5]);
    expect(apical.max).toEqual([0, 10, 5]);
  });

  it('adds the arbors up for the neuron, and finds the soma', () => {
    expect(a.totals).toMatchObject({
      sections: 4,
      branchPoints: 1,
      terminals: 3,
      maxOrder: 1,
      spines: 3,
      spineTypes: [2, 1],
    });
    expect(a.totals.length).toBeCloseTo(50);
    expect(a.totals.meanDiameter).toBeCloseTo(2);
    expect(a.totals.density).toBeCloseTo(3 / 50);
    expect(a.soma).toEqual({ centre: [0, 0, 0], radius: 2 });
  });

  it('keeps per section its arbor, order, path from the soma and spines', () => {
    expect([...a.rows.arbor]).toEqual([-1, 1, 0, 0, 0]);
    expect([...a.rows.order]).toEqual([0, 0, 0, 1, 1]);
    expect([...a.rows.pathStart]).toEqual([0, 0, 0, 10, 10]);
    expect([...a.rows.spines]).toEqual([0, 2, 0, 1, 0]);
  });

  it('counts spines per arbor and type, each on the section the file gives', () => {
    expect(a.arbors.map((x) => [x.spines, x.spineTypes])).toEqual([
      [1, [1, 0]],
      [2, [1, 1]],
    ]);
    expect([...a.spineArbor]).toEqual([1, 1, 0]);
    expect([...a.spineRow]).toEqual([1, 1, 3]);
    expect(a.reassigned).toBe(0);
  });

  it('counts Sholl crossings per arbor every 10 µm', () => {
    expect(a.sholl.radii).toEqual([10, 20, 30, 40]);
    expect(a.sholl.counts.map((c) => [...c])).toEqual([
      [1, 0, 0, 0],
      [1, 1, 1, 0],
    ]);
  });
});

describe('the order of the arbors', () => {
  it('lists apical, basal and axon arbors first, then the others by type, each longest first', () => {
    // type and length of each root section, along +x from the soma
    const roots = [
      [7, 40],
      [2, 30],
      [5, 50],
      [3, 10],
      [3, 20],
      [4, 5],
    ];
    const points = new Float32Array([
      0,
      0,
      0,
      4,
      ...roots.flatMap(([, length]) => [0, 0, 0, 2, length, 0, 0, 2]),
    ]);
    const structure = new Int32Array([
      0,
      1,
      -1,
      ...roots.flatMap(([type], i) => [1 + 2 * i, type, 0]),
    ]);
    const a = analyse(points, structure, spines([], [], []));
    expect(a.arbors.map((x) => [x.type, x.length])).toEqual([
      [4, 5],
      [3, 20],
      [3, 10],
      [2, 30],
      [5, 50],
      [7, 40],
    ]);
  });
});

describe('a spine the file places badly', () => {
  const { points, structure } = neuron();

  it('goes to the nearest section where its own is the soma or too far', () => {
    const a = analyse(points, structure, spines([0, 10, 4, 29, 0, 0], [0, 3], [0, 0]));
    expect([...a.spineRow]).toEqual([3, 1]);
    expect(a.reassigned).toBe(2);
    expect(a.unassigned).toBe(0);
  });

  it('goes to the section of the nearest point, however far, as a scan of every point finds it', () => {
    let seed = 1;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const n = 200;
    const positions = Array.from({ length: n * 3 }, () => (random() - 0.5) * 120);
    const a = analyse(
      points,
      structure,
      spines(positions, new Array(n).fill(99), new Array(n).fill(0))
    );
    const nearest = (s: number) => {
      let best = Infinity;
      let row = -1;
      for (let r = 1; r < structure.length / 3; r++) {
        const end = r + 1 < structure.length / 3 ? structure[(r + 1) * 3] : points.length / 4;
        for (let i = structure[r * 3]; i < end; i++) {
          const d = Math.hypot(
            points[i * 4] - positions[s * 3],
            points[i * 4 + 1] - positions[s * 3 + 1],
            points[i * 4 + 2] - positions[s * 3 + 2]
          );
          if (d < best) {
            best = d;
            row = r;
          }
        }
      }
      return row;
    };
    expect([...a.spineRow]).toEqual(Array.from({ length: n }, (_, s) => nearest(s)));
    expect(a.reassigned).toBe(n);
  });
});

describe('a neuron without a soma', () => {
  // The basal section and the apical tree of `neuron`, the soma row left out.
  const { points: all, structure: withSoma } = neuron();
  const points = all.slice(4);
  const structure = new Int32Array([0, 3, -1, 3, 4, -1, 5, 4, 1, 7, 4, 1]);

  it('keeps a spine on its first section', () => {
    expect(withSoma.length / 3 - 1).toBe(structure.length / 3);
    const a = analyse(points, structure, spines([10, 0, 1], [0], [0]));
    expect([...a.spineRow]).toEqual([0]);
    expect(a.reassigned).toBe(0);
  });
});
