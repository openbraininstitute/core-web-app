import { match } from 'ts-pattern';

import {
  axisTitle,
  BASE_LAYOUT,
  compact,
  GRID_COLOR,
} from '@/features/spike-viewer/spike-statistics/figure-kit';

import { ChartKind, formatFixed, formatInt, MEASURES, spineTypeCounts } from '../helpers';
import { tableColumn } from '../pack/format';

import type { Data, Layout, LayoutAxis } from 'plotly.js-dist-min';
import type {
  Figure,
  HoverPoint,
  PlotTooltip,
} from '@/features/spike-viewer/spike-statistics/figures';
import type { IArbor, TChartInput, TChartKind, TMeasureColumn } from '../types';

const FADED = 0.3;
export const SPINE_LENGTH_BIN_UM = 0.1;
/** A float32 length of 0.9 µm is 0.8999…: it belongs in the bin from 0.9. */
const BIN_EDGE_SLACK = 1e-4;
const SELECT_HINT = 'Click to select the arbor';

const opacity = (selected: number | null, arbor: number) =>
  selected === null || selected === arbor ? 1 : FADED;

const titled = (column: Pick<TMeasureColumn, 'label' | 'unit'>) =>
  column.unit ? `${column.label} (${column.unit})` : column.label;

const valueAxis = (title: string): Partial<LayoutAxis> => ({
  title: axisTitle(title),
  rangemode: 'tozero',
  automargin: true,
  gridcolor: GRID_COLOR,
  zeroline: false,
});

const SMALL_COUNT = 8;

/** Whole numbers only, a tick per one where the counts are few. */
const countAxis = (title: string, max: number): Partial<LayoutAxis> => ({
  ...valueAxis(title),
  tickformat: ',d',
  ...(max <= SMALL_COUNT ? { dtick: 1 } : {}),
});

const ARBOR_AXIS: Partial<LayoutAxis> = {
  type: 'category',
  automargin: true,
  showgrid: false,
  linecolor: GRID_COLOR,
};

const STACKED: Partial<Layout> = {
  barmode: 'stack',
  showlegend: true,
  legend: { orientation: 'h', x: 0, y: 1, yanchor: 'bottom', traceorder: 'normal' },
  margin: { ...BASE_LAYOUT.margin, t: 28 },
};

/** The arbor a mark stands for, from its `customdata`. */
export function pointArbor(point: HoverPoint): number | null {
  const arbor = Number(point.customdata);
  return Number.isInteger(arbor) && arbor >= 0 ? arbor : null;
}

function arborOf(arbors: IArbor[], point: HoverPoint): IArbor | null {
  const index = pointArbor(point);
  return index === null ? null : (arbors[index] ?? null);
}

function arborsCompared({ morphology, selected, colours, measure }: TChartInput): Figure {
  const { arbors } = morphology.analysis;
  const column = MEASURES.find((m) => m.key === measure) ?? MEASURES[0];
  const values = arbors.map((a) => a[column.key]);
  const max = Math.max(0, ...values);
  return {
    data: [
      {
        type: 'bar',
        x: arbors.map((a) => a.name),
        y: values,
        customdata: arbors.map((a) => a.index),
        marker: {
          color: arbors.map((a) => colours[a.index]),
          opacity: arbors.map((a) => opacity(selected, a.index)),
        },
        hoverinfo: 'none',
      },
    ] as Data[],
    layout: {
      ...BASE_LAYOUT,
      uirevision: `${ChartKind.Arbors}/${column.key}`,
      xaxis: ARBOR_AXIS,
      yaxis: values.every(Number.isInteger)
        ? countAxis(titled(column), max)
        : valueAxis(titled(column)),
    },
    tooltip: (point) => {
      const arbor = arborOf(arbors, point);
      if (!arbor) return null;
      const value = column.show(arbor);
      return {
        title: arbor.name,
        swatch: colours[arbor.index],
        rows: [
          {
            label: column.label,
            value: column.unit ? `${value} ${column.unit}` : value,
            strong: true,
          },
        ],
        hint: SELECT_HINT,
      };
    },
  };
}

function sholl({ morphology, selected, colours }: TChartInput): Figure {
  const { arbors, sholl: s } = morphology.analysis;
  return {
    data: arbors.map((a) => ({
      type: 'scatter',
      mode: 'lines',
      x: s.radii,
      y: Array.from(s.counts[a.index]),
      customdata: s.radii.map(() => a.index),
      line: { color: colours[a.index], width: selected === a.index ? 3 : 1.5 },
      opacity: opacity(selected, a.index),
      hoverinfo: 'none',
    })) as Data[],
    layout: {
      ...BASE_LAYOUT,
      uirevision: ChartKind.Sholl,
      xaxis: { ...valueAxis('Distance from the soma centre (µm)'), showgrid: false },
      yaxis: countAxis('Crossings', Math.max(0, ...s.counts.flatMap((c) => Array.from(c)))),
    },
    tooltip: (point) => {
      const arbor = arborOf(arbors, point);
      if (!arbor) return null;
      return {
        title: arbor.name,
        swatch: colours[arbor.index],
        subtitle: `Crossings every ${s.step} µm from the soma centre`,
        rows: [
          { label: 'Distance', value: `${compact(Number(point.x))} µm` },
          { label: 'Crossings', value: compact(Number(point.y)), strong: true },
        ],
        hint: SELECT_HINT,
      };
    },
  };
}

function spineTypes({ morphology, selected, colours, palette }: TChartInput): Figure {
  const { analysis, index } = morphology;
  const { arbors } = analysis;
  const types = spineTypeCounts(index.typeNames, analysis.totals, palette);
  const typeIndex = (name: string) => index.typeNames.indexOf(name);
  return {
    data: types.map((t) => ({
      type: 'bar',
      name: t.name,
      x: arbors.map((a) => a.name),
      y: arbors.map((a) => a.spineTypes[typeIndex(t.name)] ?? 0),
      customdata: arbors.map((a) => a.index),
      marker: { color: t.colour, opacity: arbors.map((a) => opacity(selected, a.index)) },
      hoverinfo: 'none',
    })) as Data[],
    layout: {
      ...BASE_LAYOUT,
      ...STACKED,
      uirevision: ChartKind.SpineTypes,
      xaxis: ARBOR_AXIS,
      yaxis: countAxis('Spines', Math.max(0, ...arbors.map((a) => a.spines))),
    },
    tooltip: (point) => {
      const arbor = arborOf(arbors, point);
      const type = types[point.curveNumber ?? -1];
      if (!arbor || !type) return null;
      return {
        title: arbor.name,
        swatch: colours[arbor.index],
        rows: [
          {
            label: type.name,
            value: formatInt(arbor.spineTypes[typeIndex(type.name)] ?? 0),
            strong: true,
          },
          { label: 'All spines', value: formatInt(arbor.spines) },
        ],
        hint: SELECT_HINT,
      };
    },
  };
}

/** Spines per length bin and type, of the selected arbor or of the neuron. */
export function spineLengthBins({
  morphology,
  selected,
}: Pick<TChartInput, 'morphology' | 'selected'>): { bins: number; counts: number[][] } {
  const { index, table, analysis } = morphology;
  const length = tableColumn(index, table, 'length');
  const type = tableColumn(index, table, 'type');
  const counts = index.typeNames.map((): number[] => []);
  let bins = 0;
  for (let s = 0; s < index.spines; s++) {
    if (selected !== null && analysis.spineArbor[s] !== selected) continue;
    const l = length(s);
    const t = type(s);
    if (!Number.isFinite(l) || l < 0 || !counts[t]) continue;
    const bin = Math.floor(l / SPINE_LENGTH_BIN_UM + BIN_EDGE_SLACK);
    counts[t][bin] = (counts[t][bin] ?? 0) + 1;
    bins = Math.max(bins, bin + 1);
  }
  return { bins, counts: counts.map((c) => Array.from({ length: bins }, (_, b) => c[b] ?? 0)) };
}

function spineLength(input: TChartInput): Figure {
  const { morphology, selected, palette } = input;
  const { analysis, index } = morphology;
  const { bins, counts } = spineLengthBins(input);
  const scope = selected === null ? 'the neuron' : (analysis.arbors[selected]?.name ?? '');
  const centres = Array.from({ length: bins }, (_, b) => (b + 0.5) * SPINE_LENGTH_BIN_UM);
  const spineTypes = counts.map((c) => c.reduce((n, v) => n + v, 0));
  const types = spineTypeCounts(index.typeNames, { spineTypes }, palette);
  const typeIndex = (name: string) => index.typeNames.indexOf(name);
  return {
    data: types.map((t) => ({
      type: 'bar',
      name: t.name,
      x: centres,
      y: counts[typeIndex(t.name)],
      width: SPINE_LENGTH_BIN_UM,
      marker: { color: t.colour, line: { width: 0 } },
      hoverinfo: 'none',
    })) as Data[],
    layout: {
      ...BASE_LAYOUT,
      ...STACKED,
      bargap: 0,
      uirevision: `${ChartKind.SpineLength}/${selected}`,
      xaxis: { ...valueAxis(`Spine length (µm), ${scope}`), showgrid: false },
      yaxis: countAxis(
        'Spines',
        Math.max(0, ...centres.map((_, b) => counts.reduce((n, c) => n + c[b], 0)))
      ),
    },
    tooltip: (point): PlotTooltip | null => {
      const type = types[point.curveNumber ?? -1];
      if (!type) return null;
      const lo = Number(point.x) - SPINE_LENGTH_BIN_UM / 2;
      return {
        title: type.name,
        swatch: type.colour,
        subtitle: `${formatFixed(lo, 1)}–${formatFixed(lo + SPINE_LENGTH_BIN_UM, 1)} µm`,
        rows: [{ label: 'Spines', value: formatInt(Number(point.y)), strong: true }],
      };
    },
  };
}

export function chartFigure(kind: TChartKind, input: TChartInput): Figure {
  return match(kind)
    .with(ChartKind.Arbors, () => arborsCompared(input))
    .with(ChartKind.Sholl, () => sholl(input))
    .with(ChartKind.SpineTypes, () => spineTypes(input))
    .with(ChartKind.SpineLength, () => spineLength(input))
    .exhaustive();
}
