import { isType } from '@/util/type-guards';

import APWaveform_50KHz from './APWaveform_50KHz.json';

import type { Layout } from 'plotly.js-dist-min';
import type { IonChannelRecordingPlot } from './ion-channel-recording-parser';

export function plotLayout(plot: IonChannelRecordingPlot | undefined): Partial<Layout> {
  return {
    showlegend: false,
    margin: { b: 32, t: 4, l: 64, r: 4 },
    xaxis: { title: axisTitle(plot?.xAxisLabel) },
    yaxis: { title: axisTitle(plot?.yAxisLabel) },
  };
}

function axisTitle(text = '') {
  return { text, font: { size: 12 } };
}

/** The AP waveform stimulus with its voltage in mV, like the command-based stimuli. */
export function apWaveformInMillivolts(): { x: number[]; y: number[] } | null {
  if (!isCoordinates(APWaveform_50KHz)) return null;

  return { x: APWaveform_50KHz.x, y: APWaveform_50KHz.y.map((volts) => volts * 1e3) };
}

function isCoordinates(data: unknown): data is { x: number[]; y: number[] } {
  return isType(data, { x: ['array', 'number'], y: ['array', 'number'] });
}
