import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { DOUBLE_CLICK_MS } from '@/features/spike-viewer/spike-statistics/figure-kit';
import StatisticsPlot from '@/features/spike-viewer/spike-statistics/statistics-plot';

const drawn = vi.hoisted(() => vi.fn());

vi.mock('plotly.js-dist-min', () => ({ default: {} }));
vi.mock('react-plotly.js/factory', () => ({
  default: () => (props: unknown) => {
    drawn(props);
    return null;
  },
}));

it('gives Plotly the same double click time as a pick waits for', () => {
  render(<StatisticsPlot figure={{ data: [], layout: {} }} />);

  expect(drawn.mock.lastCall?.[0].config.doubleClickDelay).toBe(DOUBLE_CLICK_MS);
});
