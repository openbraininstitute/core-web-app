import { describe, expect, it } from 'vitest';

import {
  ARBOR_COLORS,
  arborColour,
  arborRows,
  arborShown,
  ColourBy,
  DEFAULT_PALETTES,
  leavesSpineFocus,
  markedSection,
  neuronRows,
  OTHER_NEURITE,
  PaintedKind,
  sectionRows,
  sectionSpines,
  spineCutKeep,
  spineFrameHalf,
  spineOptions,
  spineRows,
  spineTypeColour,
  spineTypeCounts,
  stepTo,
  toggleArbor,
  toggleType,
  typeShown,
  withColour,
} from '@/features/skeletonized-morphology-viewer/helpers';
import { analyse } from '@/features/skeletonized-morphology-viewer/statistics/arbors';

import { neuron, packBytes, spineTable } from './fixtures';

import type { TStatisticsRow, TVisibility } from '@/features/skeletonized-morphology-viewer/types';

const LIGHT = DEFAULT_PALETTES.light;

describe("stepping through an arbor's sections", () => {
  const rows = [3, 7, 9];

  it('starts at the first or the last where none is selected', () => {
    expect(stepTo(rows, null, 1)).toBe(3);
    expect(stepTo(rows, null, -1)).toBe(9);
  });

  it('goes to the next or the previous, wrapping round', () => {
    expect(stepTo(rows, 7, 1)).toBe(9);
    expect(stepTo(rows, 9, 1)).toBe(3);
    expect(stepTo(rows, 3, -1)).toBe(9);
  });

  it('has none to go to in an arbor without sections', () => {
    expect(stepTo([], null, 1)).toBeNull();
  });
});

describe('the colours', () => {
  it("start as the morphology viewer's, one set per background", () => {
    expect(LIGHT).toMatchObject({ soma: '#444444', neurites: { 2: '#0033aa', 3: '#ff0000' } });
    expect(DEFAULT_PALETTES.dark).toMatchObject({
      soma: '#aaaaaa',
      neurites: { 2: '#1166ff', 3: '#ff0000' },
    });
  });

  it('keep one picked for the soma or a neurite type to its background', () => {
    const soma = withColour(DEFAULT_PALETTES, true, { kind: PaintedKind.Soma }, '#123456');
    expect([soma.light.soma, soma.dark.soma]).toEqual(['#444444', '#123456']);
    const basal = { kind: PaintedKind.Neurite, type: 3 };
    const neurite = withColour(DEFAULT_PALETTES, false, basal, '#123456');
    expect([neurite.light.neurites[3], neurite.dark.neurites[3]]).toEqual(['#123456', '#ff0000']);
    expect(neurite.light.neurites[2]).toBe('#0033aa');
  });

  it('take one picked for an arbor or a spine type on both backgrounds', () => {
    const arbor = { kind: PaintedKind.Arbor, index: 1 };
    const thin = { kind: PaintedKind.SpineType, name: 'thin' };
    const both = withColour(
      withColour(DEFAULT_PALETTES, true, arbor, '#123456'),
      false,
      thin,
      '#654321'
    );
    for (const palette of [both.light, both.dark]) {
      expect(arborColour({ index: 1, type: 3 }, ColourBy.Arbor, palette)).toBe('#123456');
      expect(arborColour({ index: 0, type: 3 }, ColourBy.Arbor, palette)).toBe(ARBOR_COLORS[0]);
      expect(spineTypeColour('thin', palette)).toBe('#654321');
    }
  });

  it('tell twenty arbors apart', () => {
    expect(new Set(ARBOR_COLORS).size).toBe(20);
  });
});

describe("an arbor's colour", () => {
  it("is its neurite type's, its own, or grey while the spines are coloured", () => {
    expect(arborColour({ index: 0, type: 3 }, ColourBy.Type, LIGHT)).toBe('#ff0000');
    expect(arborColour({ index: 0, type: 7 }, ColourBy.Type, LIGHT)).toBe(OTHER_NEURITE);
    expect(arborColour({ index: 21, type: 3 }, ColourBy.Arbor, LIGHT)).toBe(ARBOR_COLORS[1]);
    expect(arborColour({ index: 0, type: 3 }, ColourBy.SpineType, LIGHT)).toBe(OTHER_NEURITE);
  });
});

describe('the spine types of a selection', () => {
  it('are those present, most first', () => {
    expect(
      spineTypeCounts(['mushroom', 'thin', 'stubby'], { spineTypes: [2, 0, 5] }, LIGHT).map((t) => [
        t.name,
        t.count,
      ])
    ).toEqual([
      ['stubby', 5],
      ['mushroom', 2],
    ]);
  });
});

describe("the key's eyes", () => {
  const arbors = [
    { index: 0, type: 2 },
    { index: 1, type: 3 },
    { index: 2, type: 3 },
  ];
  const all: TVisibility = {
    hiddenTypes: [],
    hiddenArbors: [],
    hiddenSpineTypes: [],
    onlySelected: false,
  };

  it('shows an arbor of a hidden type as hidden, and its eye brings back that arbor alone', () => {
    const typeOff = { ...all, hiddenTypes: [3] };
    expect(arborShown(typeOff, arbors[1])).toBe(false);
    const next = toggleArbor(typeOff, arbors, arbors[1]);
    expect(next.hiddenTypes).toEqual([]);
    expect(next.hiddenArbors).toEqual([2]);
    expect(arborShown(next, arbors[1])).toBe(true);
    expect(arborShown(next, arbors[2])).toBe(false);
  });

  it('hides a shown arbor by itself', () => {
    expect(toggleArbor(all, arbors, arbors[0]).hiddenArbors).toEqual([0]);
  });

  it('shows a type as hidden once all its arbors are, and its eye brings them all back', () => {
    const arborsOff = { ...all, hiddenArbors: [1, 2] };
    expect(typeShown(arborsOff, arbors, 3)).toBe(false);
    expect(typeShown({ ...all, hiddenArbors: [1] }, arbors, 3)).toBe(true);
    const next = toggleType(arborsOff, arbors, 3);
    expect(next.hiddenArbors).toEqual([]);
    expect(next.hiddenTypes).toEqual([]);
  });

  it('hides a shown type', () => {
    expect(toggleType(all, arbors, 2).hiddenTypes).toEqual([2]);
  });
});

describe('a spine in focus', () => {
  const focused = { arbor: 0, section: 4, spine: 2 };

  it('keeps its section unmarked until it is closed', () => {
    expect(markedSection(focused)).toBeNull();
    expect(markedSection({ ...focused, spine: null })).toBe(4);
  });
});

describe("the selection's statistics", () => {
  const { points, structure } = neuron();
  const { index } = packBytes({});
  const table = spineTable();
  const analysis = analyse(points, structure, {
    positions: new Float32Array([10, 0, 1, 30, 0, 1, 0, 10, 4]),
    sections: new Int32Array([1, 1, 3]),
    types: new Uint8Array([0, 1, 0]),
    typeCount: 2,
  });
  const shown = (rows: TStatisticsRow[], label: string) =>
    rows.find((r) => r.label === label)?.value;

  it("counts the neuron's arbors by type", () => {
    const rows = neuronRows(analysis);
    expect(shown(rows, 'Basal dendrites')).toBe('1');
    expect(shown(rows, 'Apical dendrites')).toBe('1');
    expect(shown(rows, 'Sections')).toBe('4');
  });

  it("gives the arbor's share of the neuron, and leaves its spines to their own column", () => {
    const rows = arborRows(analysis, analysis.arbors[1]);
    expect(shown(rows, 'Type')).toBe('Basal dendrite');
    expect(shown(rows, 'Of the neuron')).toBe('60.0');
    expect(shown(rows, 'Spines')).toBeUndefined();
  });

  it("gives a section's measures", () => {
    const rows = sectionRows(analysis, 3);
    expect(shown(rows, 'Length')).toBe('5.0');
    expect(shown(rows, 'Path to soma')).toBe('10.0');
    expect(shown(rows, 'Spines')).toBe('1');
    expect(shown(rows, 'Spines / µm')).toBe('0.200');
  });

  it("shows a dash for a spine's measure the pack has not got", () => {
    const rows = spineRows({ index, table, analysis }, 0);
    expect(shown(rows, 'Length')).toBe('1.10');
    expect(rows).toContainEqual({ label: 'Head length', value: '–', unit: undefined });
  });

  it("measures a spine's straight distance to the soma's centre", () => {
    const straight = (spine: number) =>
      shown(spineRows({ index, table, analysis }, spine), 'Straight to soma');
    expect(straight(0)).toBe(Math.hypot(10, 0, 1).toFixed(1));
    expect(straight(2)).toBe(Math.hypot(0, 10, 4).toFixed(1));
  });

  it("counts a section's spines by type", () => {
    expect(sectionSpines({ index, table, analysis }, 1)).toEqual({
      spines: 2,
      density: 2 / 30,
      spineTypes: [1, 1],
    });
    expect(sectionSpines({ index, table, analysis }, 2).spineTypes).toEqual([0, 0]);
  });

  it('lists the spines of a section by how far they are from the soma', () => {
    const fields = [...index.fields, 'pathToSoma'];
    const width = index.fields.length;
    const far = new Float32Array(
      [198.1, 12.34, 5].flatMap((path, s) => [...table.slice(s * width, (s + 1) * width), path])
    );
    const spines = { index: { ...index, fields }, table: far, analysis };
    expect(spineOptions(spines, 1)).toEqual([
      { value: 1, label: '#1 · thin · 12.3 µm' },
      { value: 0, label: '#0 · mushroom · 198.1 µm' },
    ]);
    expect(spineOptions(spines, 2)).toEqual([]);
    expect(spineOptions({ index, table, analysis }, 1).map((o) => o.value)).toEqual([0, 1]);
  });
});

describe('the view of a spine in focus', () => {
  const radii = [0, 0.1, 0.31, 0.77, 1.87];

  it('frames a spine at 80% of the view height, small spines at the least', () => {
    expect(spineFrameHalf(0.8, 1.5)).toBeCloseTo(1);
    expect(spineFrameHalf(0.1, 1.5)).toBeCloseTo(0.4);
  });

  it('keeps a turning spine inside a view taller than wide', () => {
    expect(spineFrameHalf(0.8, 0.5)).toBeCloseTo(2);
  });

  it('keeps the whole spine, landed on or zoomed in, and no more', () => {
    for (const r of radii) {
      const frame = spineFrameHalf(r, 1.5);
      for (const half of [frame, frame / 4]) {
        const keep = spineCutKeep(r, frame, half);
        expect(keep).toBeGreaterThanOrEqual(r);
        expect(keep).toBeLessThanOrEqual(Math.max(r * 1.02, 0.05));
      }
    }
  });

  it('never cuts to nothing, for a spine without triangles', () => {
    expect(spineCutKeep(0, spineFrameHalf(0, 1), 0.4)).toBeGreaterThan(0);
  });

  it('cuts deeper as the square of the zoom out', () => {
    expect(spineCutKeep(1, 1.25, 2.5)).toBeCloseTo(4 * spineCutKeep(1, 1.25, 1.25));
  });

  it('stays on the spine through a turn and a zoom in', () => {
    expect(leavesSpineFocus(0, 0.8, 1, 1)).toBe(false);
    expect(leavesSpineFocus(0, 0.8, 0.25, 1)).toBe(false);
  });

  it('leaves the spine once the view moves two thirds of its radius off it', () => {
    expect(leavesSpineFocus(0.5, 0.8, 1, 1)).toBe(false);
    expect(leavesSpineFocus(0.6, 0.8, 1, 1)).toBe(true);
  });

  it('leaves a spine without triangles only past the least shift', () => {
    expect(leavesSpineFocus(0.04, 0, 1, 1)).toBe(false);
    expect(leavesSpineFocus(0.06, 0, 1, 1)).toBe(true);
  });

  it('leaves the spine past 2.2 times its landing frame zoomed out', () => {
    expect(leavesSpineFocus(0, 0.8, 2.1, 1)).toBe(false);
    expect(leavesSpineFocus(0, 0.8, 2.3, 1)).toBe(true);
  });
});
