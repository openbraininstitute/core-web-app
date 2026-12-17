import { describe, expect, it } from 'vitest';

import {
  apWaveformInMillivolts,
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

describe('apWaveformInMillivolts', () => {
  it('returns the AP waveform voltage in mV', () => {
    const { x, y } = apWaveformInMillivolts();

    expect(x).toHaveLength(y.length);
    expect(Math.min(...y)).toBeCloseTo(-68.14, 1);
    expect(Math.max(...y)).toBeCloseTo(33.66, 1);
  });
});
