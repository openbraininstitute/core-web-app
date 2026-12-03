// @vitest-environment node

import { describe, expect, it } from 'vitest';

import { ChartKind, DEFAULT_PALETTES } from '@/features/skeletonized-morphology-viewer/helpers';
import { analyse } from '@/features/skeletonized-morphology-viewer/statistics/arbors';
import {
  chartFigure,
  pointArbor,
  spineLengthBins,
} from '@/features/skeletonized-morphology-viewer/statistics/figures';

import { FIELDS, neuron, spineTable, TYPE_NAMES } from '../fixtures';

import type {
  TChartInput,
  TPackIndex,
  TSpinyMorphology,
} from '@/features/skeletonized-morphology-viewer/types';

function morphology(): TSpinyMorphology {
  const { points, structure } = neuron();
  const table = spineTable();
  const analysis = analyse(points, structure, {
    positions: new Float32Array([10, 0, 1, 30, 0, 1, 0, 10, 4]),
    sections: new Int32Array([1, 1, 3]),
    types: new Uint8Array([0, 1, 0]),
    typeCount: 2,
  });
  const index = { spines: 3, fields: FIELDS, typeNames: TYPE_NAMES } as TPackIndex;
  return { index, base: 0, table, points, structure, analysis };
}

const input = (over: Partial<TChartInput> = {}): TChartInput => ({
  morphology: morphology(),
  selected: null,
  colours: ['#111111', '#222222'],
  palette: DEFAULT_PALETTES.light,
  measure: 'length',
  ...over,
});

type TTrace = { x: unknown[]; y: number[]; customdata?: number[]; marker?: { opacity?: number[] } };
const traces = (kind: Parameters<typeof chartFigure>[0], over?: Partial<TChartInput>) =>
  chartFigure(kind, input(over)).data as unknown as TTrace[];

describe('the Statistics charts', () => {
  it('compares the arbors on the chosen measure, each bar naming its arbor', () => {
    const [bars] = traces(ChartKind.Arbors, { measure: 'spines' });
    expect(bars.x).toEqual(['Basal 1', 'Apical 1']);
    expect(bars.y).toEqual([2, 1]);
    expect(bars.customdata).toEqual([0, 1]);
  });

  it('fades the arbors that are not selected', () => {
    const [bars] = traces(ChartKind.Arbors, { selected: 1 });
    expect(bars.marker?.opacity).toEqual([0.3, 1]);
  });

  it('draws one Sholl line per arbor', () => {
    const lines = traces(ChartKind.Sholl);
    expect(lines).toHaveLength(2);
    expect(lines.every((l) => l.customdata?.length === l.x.length)).toBe(true);
  });

  it("stacks each arbor's spine types up to its spine count", () => {
    const stacks = traces(ChartKind.SpineTypes);
    const perArbor = [0, 1].map((a) => stacks.reduce((n, t) => n + t.y[a], 0));
    expect(perArbor).toEqual([2, 1]);
  });

  it("bins the spine lengths of the neuron, or of the selected arbor's spines", () => {
    const all = spineLengthBins(input());
    expect(all.counts.flat().reduce((n, v) => n + v, 0)).toBe(3);
    expect(all.bins).toBe(15);
    expect(all.counts[0][11]).toBe(1);
    expect(all.counts[0][14]).toBe(1);
    expect(all.counts[1][9]).toBe(1);
    const basal = spineLengthBins(input({ selected: 0 }));
    expect(basal.counts.flat().reduce((n, v) => n + v, 0)).toBe(2);
  });

  it('reads the arbor of a mark from its custom data', () => {
    expect(pointArbor({ customdata: 1 })).toBe(1);
    expect(pointArbor({ customdata: undefined })).toBeNull();
    expect(pointArbor({ customdata: -1 })).toBeNull();
  });
});
