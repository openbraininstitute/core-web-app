import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { StatisticsPane } from '@/features/skeletonized-morphology-viewer/components/statistics-pane';
import {
  arborColour,
  ColourBy,
  DEFAULT_PALETTES,
} from '@/features/skeletonized-morphology-viewer/helpers';
import { analyse } from '@/features/skeletonized-morphology-viewer/statistics/arbors';

import { neuron, spineTable, TYPE_NAMES } from '../fixtures';

import type { TSpinyMorphology } from '@/features/skeletonized-morphology-viewer/types';

const { plot } = vi.hoisted(() => ({ plot: vi.fn(() => null) }));
vi.mock('next/dynamic', () => ({ default: () => plot }));

function morphology(): TSpinyMorphology {
  const { points, structure } = neuron();
  const analysis = analyse(points, structure, {
    positions: new Float32Array([10, 0, 1, 30, 0, 1, 0, 10, 4]),
    sections: new Int32Array([1, 1, 3]),
    types: new Uint8Array([0, 1, 0]),
    typeCount: 2,
  });
  const index = { spines: 3, typeNames: TYPE_NAMES } as TSpinyMorphology['index'];
  return { index, base: 0, table: spineTable(), points, structure, analysis };
}

describe('the charts of a spiny morphology', () => {
  afterEach(() => plot.mockClear());

  it.each(Object.values(ColourBy))('draws the arbors in the colours of the list, by %s', (by) => {
    const shown = morphology();
    const palette = DEFAULT_PALETTES.light;
    render(
      <StatisticsPane
        morphology={shown}
        selection={{ arbor: null, section: null, spine: null }}
        colourBy={by}
        palette={palette}
        onSelect={vi.fn()}
      />
    );
    expect(plot).toHaveBeenCalledWith(
      expect.objectContaining({
        figure: expect.objectContaining({
          data: [
            expect.objectContaining({
              marker: expect.objectContaining({
                color: shown.analysis.arbors.map((a) => arborColour(a, by, palette)),
              }),
            }),
          ],
        }),
      }),
      undefined
    );
  });
});
