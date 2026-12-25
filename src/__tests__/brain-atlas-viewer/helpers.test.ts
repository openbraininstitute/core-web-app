import chroma from 'chroma-js';
import { describe, expect, it } from 'vitest';

import {
  CALM,
  Hemisphere,
  RegionMetric,
  SCALE_COLORS,
} from '@/features/brain-atlas-viewer/constants';
import {
  areDark,
  calmColor,
  chooseHemisphere,
  chooseParts,
  colorScale,
  colorsByAcronym,
  findRegion,
  formatRegionValue,
  idsWithin,
  listRegions,
  outerness,
  radiusMap,
  regionValues,
  searchRegions,
} from '@/features/brain-atlas-viewer/helpers';

import type { IRegionMeasure, IRegionNode } from '@/features/brain-atlas-viewer/types';

const BUDGET = { parts: 10, bytes: 1_000_000 };

function region(id: string, color: string, children: IRegionNode[] = []): IRegionNode {
  return { id, name: id, acronym: id.toUpperCase(), color, annotation: 0, children };
}

function measuresOf(entries: Record<string, [bytes: number, volume?: number]>) {
  return new Map<string, IRegionMeasure>(
    Object.entries(entries).map(([id, [bytes, volume = 0]]) => [id, { bytes, volume }])
  );
}

const ids = (parts: { id: string }[]) => parts.map(({ id }) => id).sort();

describe('idsWithin', () => {
  it('names a region and everything below it', () => {
    const lobe = region('lobe', '#f00', [region('gyrus', '#a00', [region('area', '#b00')])]);

    expect([...idsWithin(lobe)].sort()).toEqual(['area', 'gyrus', 'lobe']);
  });
});

describe('chooseParts', () => {
  const tree = region('root', '#fff', [
    region('small', '#f00', [region('small-1', '#a00'), region('small-2', '#b00')]),
    region('large', '#0f0', [region('large-1', '#0a0'), region('large-2', '#0b0')]),
  ]);
  const measures = measuresOf({
    root: [4000],
    small: [3000],
    'small-1': [3000, 1],
    'small-2': [3000, 1],
    large: [2000],
    'large-1': [2000, 50],
    'large-2': [2000, 50],
  });

  it('opens every region the budget has room for', () => {
    expect(ids(chooseParts(tree, measures, BUDGET))).toEqual([
      'large-1',
      'large-2',
      'small-1',
      'small-2',
    ]);
  });

  it('opens the region of the largest volume first, whatever the size of its file', () => {
    expect(ids(chooseParts(tree, measures, { ...BUDGET, parts: 3 }))).toEqual([
      'large-1',
      'large-2',
      'small',
    ]);
  });

  it('goes by the size of the files in an atlas without volumes', () => {
    const withoutVolumes = new Map([...measures].map(([id, m]) => [id, { ...m, volume: 0 }]));
    expect(ids(chooseParts(tree, withoutVolumes, { ...BUDGET, parts: 3 }))).toEqual([
      'large',
      'small-1',
      'small-2',
    ]);
  });

  it('keeps a region whole when its children cover too little of it', () => {
    const sparse = measuresOf({ root: [10_000], small: [1000], large: [1000] });
    expect(ids(chooseParts(tree, sparse, BUDGET))).toEqual(['root']);
  });

  it('keeps a region whole when all under it share its colour, unless it is the one asked for', () => {
    const tracts = region('tracts', '#ccc', [region('t1', '#ccc'), region('t2', '#ccc')]);
    const brain = region('root', '#fff', [tracts, region('grey', '#0f0')]);
    const sizes = measuresOf({
      root: [4000],
      tracts: [3000],
      t1: [2000],
      t2: [2000],
      grey: [3000],
    });
    expect(ids(chooseParts(brain, sizes, BUDGET))).toEqual(['grey', 'tracts']);
    expect(ids(chooseParts(tracts, sizes, BUDGET))).toEqual(['t1', 't2']);
  });

  it('leaves out the regions whose file holds no mesh', () => {
    const sizes = measuresOf({ root: [4000], small: [3000], large: [204] });
    expect(ids(chooseParts(tree, sizes, BUDGET))).toEqual(['small']);
  });

  it('draws the children of a region that has no mesh itself', () => {
    const sizes = measuresOf({ small: [3000], large: [3000] });
    expect(ids(chooseParts(tree, sizes, BUDGET))).toEqual(['large', 'small']);
  });

  it('chooses none when even the whole region is over the budget', () => {
    expect(chooseParts(tree, measures, { parts: 10, bytes: 1000 })).toEqual([]);
  });
});

describe('region lookups', () => {
  const leaf = region('leaf', '#123456');
  const tree = region('root', '#ffffff', [region('mid', '#00ff00', [leaf])]);

  it('finds a region at any depth', () => {
    expect(findRegion(tree, 'leaf')).toBe(leaf);
    expect(findRegion(tree, 'other')).toBeNull();
  });

  it('gives the colours by acronym', () => {
    expect(colorsByAcronym(tree)).toEqual({ ROOT: '#ffffff', MID: '#00ff00', LEAF: '#123456' });
  });
});

function sphere(radius: number) {
  const positions: number[] = [];
  for (let i = 0; i <= 60; i += 1) {
    for (let j = 0; j < 120; j += 1) {
      const [polar, turn] = [(i / 60) * Math.PI, (j / 120) * 2 * Math.PI];
      positions.push(
        radius * Math.sin(polar) * Math.cos(turn),
        radius * Math.cos(polar),
        radius * Math.sin(polar) * Math.sin(turn)
      );
    }
  }
  return new Float32Array(positions);
}

describe('what the opened half shows', () => {
  it('measures how near the surface a part lies', () => {
    const map = radiusMap(sphere(1));
    expect(outerness(sphere(1), map)).toBeCloseTo(1, 2);
    expect(outerness(sphere(0.3), map)).toBeCloseTo(0.3, 2);
  });

  it('opens only on something', () => {
    expect(chooseHemisphere([], true)).toBe(Hemisphere.Closed);
    expect(chooseHemisphere([0.9, 0.95], false)).toBe(Hemisphere.Closed);
    expect(chooseHemisphere([0.9, 0.3], false)).toBe(Hemisphere.Outer);
    expect(chooseHemisphere([0.9, 0.95], true)).toBe(Hemisphere.All);
  });
});

describe('searchRegions', () => {
  const named = (name: string, acronym: string, children: IRegionNode[] = []): IRegionNode => ({
    id: name,
    name,
    acronym,
    color: '#fff',
    annotation: 0,
    children,
  });
  const entries = listRegions(
    named('Whole mouse brain', 'root', [
      named('Hippocampal region', 'HIP', [named('Field CA1', 'CA1')]),
      named('thalamus related', 'lfbst'),
      named('Interbrain', 'IB', [named('Thalamus', 'TH')]),
      named('Hypothalamus', 'HY'),
    ])
  );
  const found = (text: string, most = 5) => searchRegions(entries, text, most).map((e) => e.name);

  it('finds a region by the start of its name or by its acronym', () => {
    expect(found('hippo')[0]).toBe('Hippocampal region');
    expect(found('ca1')[0]).toBe('Field CA1');
    expect(found('th')[0]).toBe('Thalamus');
  });

  it('puts the closest name first, also when it is deeper in the tree', () => {
    expect(found('thala')[0]).toBe('Thalamus');
  });

  it('forgives a typing mistake', () => {
    expect(found('hipoc')[0]).toBe('Hippocampal region');
  });

  it('finds nothing for no text or an unknown word', () => {
    expect(found('  ')).toEqual([]);
    expect(found('zzzzzz')).toEqual([]);
  });

  it('gives no more than asked', () => {
    expect(found('thalamus', 1)).toEqual(['Thalamus']);
  });
});

describe('listRegions', () => {
  it('counts a region as drawable when a part of it is', () => {
    const tree = region('root', '#fff', [region('a', '#f00', [region('a1', '#a00')])]);
    const entries = listRegions(tree, measuresOf({ a1: [3000] }));
    expect(entries.map(({ id, hasShape }) => [id, hasShape])).toEqual([
      ['root', true],
      ['a', true],
      ['a1', true],
    ]);
    expect(listRegions(tree, measuresOf({}))[0].hasShape).toBe(false);
  });
});

describe('regionValues', () => {
  const tree = region('root', '#fff', [region('a', '#f00'), region('b', '#0f0')]);

  it('adds up volumes and weighs densities by volume', () => {
    const { shares, neurons, densities } = regionValues(
      tree,
      new Map([
        ['a', 3e9],
        ['b', 1e9],
      ]),
      new Map([
        ['a', 100],
        ['b', 500],
      ])
    );
    expect(shares.get('a')).toBe(0.75);
    expect(neurons.get('root')).toBeCloseTo(800);
    expect(densities.get('root')).toBeCloseTo(200);
  });

  it('leaves out regions with no density', () => {
    const { densities } = regionValues(tree, new Map([['a', 1e9]]), new Map());
    expect(densities.size).toBe(0);
  });
});

describe('colorScale', () => {
  it('goes from the first colour to the last', () => {
    const scale = colorScale(
      new Map([
        ['low', 1],
        ['high', 100],
        ['none', 0],
      ]),
      true
    );
    expect(scale?.colors.get('low')?.toUpperCase()).toBe(SCALE_COLORS[0]);
    expect(scale?.colors.get('high')?.toUpperCase()).toBe(SCALE_COLORS.at(-1));
    expect(scale?.colors.has('none')).toBe(false);
  });

  it('has no scale without values', () => {
    expect(colorScale(new Map(), false)).toBeNull();
  });
});

describe('formatRegionValue', () => {
  it('writes the unit', () => {
    expect(formatRegionValue(RegionMetric.Volume, 0.1234)).toBe('12%');
    expect(formatRegionValue(RegionMetric.Density, 112_345)).toBe('112,000 per mm³');
  });
});

describe('areDark', () => {
  it.each([
    { name: 'black', pixels: [11, 12, 14, 255], expected: true },
    { name: 'navy', pixels: [1, 45, 79, 255], expected: true },
    { name: 'frosted glass', pixels: [247, 249, 252, 255], expected: false },
    {
      name: 'mostly white',
      pixels: [255, 255, 255, 0, 255, 255, 255, 0, 0, 0, 0, 0],
      expected: false,
    },
  ])('knows whether $name is dark', ({ pixels, expected }) => {
    expect(areDark(pixels)).toBe(expected);
  });
});

describe('calmColor', () => {
  it.each([
    '#FFE14D',
    '#FF6A8A',
    '#1F9D5A',
    '#E8642C',
  ])('turns %s into a shade of blue', (color) => {
    const [hue] = chroma(calmColor(color)).hsl();
    expect(hue).toBeGreaterThanOrEqual(CALM.hue - 1);
    expect(hue).toBeLessThanOrEqual(CALM.hue + CALM.span + 1);
  });

  it('gives a pale colour a clear blue', () => {
    const [, saturation] = chroma(calmColor('#C9BDB4')).hsl();
    expect(saturation).toBeGreaterThan(CALM.saturation - 0.02);
  });

  it('keeps different colours different', () => {
    expect(calmColor('#1F9D5A')).not.toBe(calmColor('#FF6A8A'));
  });

  it('keeps white and grey', () => {
    expect(calmColor('#FFFFFF')).toBe('#FFFFFF');
    expect(calmColor('#AAAAAA')).toBe('#AAAAAA');
  });

  it('keeps a colour that cannot be read', () => {
    expect(calmColor('')).toBe('');
    expect(calmColor('unknown')).toBe('unknown');
  });
});
