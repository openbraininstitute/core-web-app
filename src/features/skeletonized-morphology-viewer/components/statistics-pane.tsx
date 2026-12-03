'use client';

import { Spin } from 'antd';
import dynamic from 'next/dynamic';
import { useState } from 'react';

import { PillSelect, PillToggle } from '@/ui/molecules/select/pill-select';

import { arborColour, ChartKind, ColourBy, MEASURES } from '../helpers';
import { chartFigure, pointArbor } from '../statistics/figures';

import type { HoverPoint } from '@/features/spike-viewer/spike-statistics/figures';
import type {
  TChartKind,
  TColourBy,
  TMeasure,
  TPalette,
  TSelection,
  TSpinyMorphology,
} from '../types';

const StatisticsPlot = dynamic(
  () => import('@/features/spike-viewer/spike-statistics/statistics-plot'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center">
        <Spin />
      </div>
    ),
  }
);

const CHARTS: { value: TChartKind; label: string }[] = [
  { value: ChartKind.Arbors, label: 'Arbors compared' },
  { value: ChartKind.Sholl, label: 'Sholl' },
  { value: ChartKind.SpineTypes, label: 'Spine types' },
  { value: ChartKind.SpineLength, label: 'Spine length' },
];

const MEASURE_OPTIONS = MEASURES.map((m) => ({
  value: m.key,
  label: m.unit ? `${m.label} (${m.unit})` : m.label,
}));

/** The charts of the morphology, one at a time; a click on an arbor's mark selects it. */
export function StatisticsPane({
  morphology,
  selection,
  colourBy,
  palette,
  onSelect,
}: {
  morphology: TSpinyMorphology;
  selection: TSelection;
  colourBy: TColourBy;
  palette: TPalette;
  onSelect: (selection: TSelection) => void;
}) {
  const [chart, setChart] = useState<TChartKind>(ChartKind.Arbors);
  const [measure, setMeasure] = useState<TMeasure>(MEASURES[0].key);
  const byArbor = colourBy === ColourBy.SpineType ? ColourBy.Arbor : colourBy;
  const figure = chartFigure(chart, {
    morphology,
    selected: selection.arbor,
    colours: morphology.analysis.arbors.map((a) => arborColour(a, byArbor, palette)),
    palette,
    measure,
  });
  const selectArbor = (point: HoverPoint) => {
    const arbor = pointArbor(point);
    if (arbor !== null) onSelect({ arbor, section: null, spine: null });
  };

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="spiny-statistics-pane">
      <div className="flex shrink-0 flex-wrap items-center gap-2 pb-2">
        <PillToggle options={CHARTS} value={chart} onChange={setChart} />
        {chart === ChartKind.Arbors && (
          <PillSelect
            label="Measure"
            value={measure}
            options={MEASURE_OPTIONS}
            onChange={(v) => setMeasure(MEASURES.find((m) => m.key === v)?.key ?? measure)}
          />
        )}
      </div>
      <div className="relative min-h-0 flex-1">
        <StatisticsPlot
          figure={figure}
          onPointClick={chart === ChartKind.SpineLength ? undefined : selectArbor}
        />
      </div>
    </div>
  );
}
