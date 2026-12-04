import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { StatisticsPane } from '@/features/skeletonized-morphology-viewer/components/statistics-pane';
import {
  arborColour,
  ColourBy,
  DEFAULT_PALETTES,
} from '@/features/skeletonized-morphology-viewer/helpers';

import { morphology } from '../fixtures';

const { plot } = vi.hoisted(() => ({ plot: vi.fn(() => null) }));
vi.mock('next/dynamic', () => ({ default: () => plot }));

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
