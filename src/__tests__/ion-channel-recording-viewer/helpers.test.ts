import { describe, expect, it } from 'vitest';

import {
  apWaveformInMillivolts,
  detailsPlotLayout,
  plotLayout,
} from '@/features/ion-channel-recording-viewer/helpers';

import type { IonChannelRecordingPlot } from '@/features/ion-channel-recording-viewer/ion-channel-recording-parser';

const PLOT: IonChannelRecordingPlot = {
  xAxisLabel: 'Time (ms)',
  yAxisLabel: 'Current (nA)',
  lines: [],
};

describe('plotLayout', () => {
  it('gives both axes a title object with the plot labels', () => {
    expect(plotLayout(PLOT)).toMatchObject({
      xaxis: { title: { text: 'Time (ms)' } },
      yaxis: { title: { text: 'Current (nA)' } },
    });
  });

  it('gives empty titles when there is no plot yet', () => {
    expect(plotLayout(undefined)).toMatchObject({
      xaxis: { title: { text: '' } },
      yaxis: { title: { text: '' } },
    });
  });
});

describe('detailsPlotLayout', () => {
  it('leaves more room at the top than the overview layout and changes no other margin', () => {
    const { margin: overview } = plotLayout(PLOT);
    const { margin: details } = detailsPlotLayout(PLOT, 'AP/repetition1');

    expect(details?.t).toBeGreaterThan(overview?.t ?? 0);
    expect({ ...details, t: overview?.t }).toEqual(overview);
  });

  it('ties the zoom to the view key', () => {
    expect(detailsPlotLayout(PLOT, 'AP/repetition1').uirevision).toBe('AP/repetition1');
    expect(plotLayout(PLOT).uirevision).toBeUndefined();
  });
});

describe('apWaveformInMillivolts', () => {
  it('returns the AP waveform voltage in mV', () => {
    const { x, y } = apWaveformInMillivolts();

    expect(x).toHaveLength(y.length);
    expect(Math.min(...y)).toBeCloseTo(-68.14, 1);
    expect(Math.max(...y)).toBeCloseTo(33.66, 1);
  });
});
