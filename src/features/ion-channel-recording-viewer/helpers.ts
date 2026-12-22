import { convertVoltageSeries } from '@/util/explore-section/plotHelpers';

import APWaveform_50KHz from './APWaveform_50KHz.json';

import type { Layout } from 'plotly.js-dist-min';
import type { IonChannelRecordingPlot } from './ion-channel-recording-parser';

export function plotLayout(plot: IonChannelRecordingPlot | undefined): Partial<Layout> {
  return {
    showlegend: false,
    margin: { b: 35, t: 4, l: 64, r: 4 },
    xaxis: { title: { ...axisTitle(plot?.xAxisLabel), standoff: 6 } },
    yaxis: { title: axisTitle(plot?.yAxisLabel) },
  };
}

/** Leaves room for the toolbar, and keeps the zoom for as long as `viewKey` stays the same. */
export function detailsPlotLayout(
  plot: IonChannelRecordingPlot | undefined,
  viewKey: string
): Partial<Layout> {
  const layout = plotLayout(plot);
  return { ...layout, margin: { ...layout.margin, t: 30 }, uirevision: viewKey };
}

function axisTitle(text = '') {
  return { text, font: { size: 12 } };
}

export function apWaveformInMillivolts() {
  return { x: APWaveform_50KHz.x, y: convertVoltageSeries(APWaveform_50KHz.y, 'mV') };
}
