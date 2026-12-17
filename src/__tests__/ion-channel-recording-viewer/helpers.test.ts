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
    const layout = plotLayout(PLOT);

    expect(layout.xaxis?.title).toMatchObject({ text: 'Time (ms)' });
    expect(layout.yaxis?.title).toMatchObject({ text: 'Current (nA)' });
  });

  it('gives empty titles when there is no plot yet', () => {
    const layout = plotLayout(undefined);

    expect(layout.xaxis?.title).toMatchObject({ text: '' });
    expect(layout.yaxis?.title).toMatchObject({ text: '' });
  });
});

describe('apWaveformInMillivolts', () => {
  it('returns the AP waveform voltage in mV', () => {
    const waveform = apWaveformInMillivolts();

    expect(waveform).not.toBeNull();
    expect(waveform?.x).toHaveLength(waveform?.y.length ?? 0);
    expect(Math.min(...(waveform?.y ?? []))).toBeCloseTo(-68.14, 1);
    expect(Math.max(...(waveform?.y ?? []))).toBeCloseTo(33.66, 1);
  });
});
