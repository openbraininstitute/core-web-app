'use client';

import { cn } from '@/utils/css-class';

import {
  arborColour,
  arborRows,
  formatInt,
  neuronRows,
  SECTION_HIGHLIGHT,
  sectionRows,
  selectedArbor,
  shownSection,
} from '../helpers';
import { SpineCard } from './spine-card';
import { SpineSummary } from './spine-summary';
import { RowList, StatisticsColumn } from './statistics-column';

import type { IArbor, TColourBy, TSelection, TSpinControl, TSpinyMorphology } from '../types';

function NeuronColumn({ morphology }: { morphology: TSpinyMorphology }) {
  const { analysis, index } = morphology;
  return (
    <StatisticsColumn
      title="Neuron"
      aside={`all ${analysis.arbors.length} arbors`}
      name={<span className="break-all">{index.neuron || '–'}</span>}
      data-testid="spiny-neuron-statistics"
    >
      <RowList rows={neuronRows(analysis)} />
    </StatisticsColumn>
  );
}

function ArborColumn({
  morphology: { analysis },
  arbor,
  colourBy,
}: {
  morphology: TSpinyMorphology;
  arbor: IArbor;
  colourBy: TColourBy;
}) {
  return (
    <StatisticsColumn
      title="Arbor"
      colour={arborColour(arbor, colourBy)}
      aside={`${arbor.index + 1} of ${analysis.arbors.length}`}
      name={arbor.name}
      data-testid="spiny-arbor-statistics"
    >
      <RowList rows={arborRows(analysis, arbor)} />
    </StatisticsColumn>
  );
}

function SectionColumn({
  morphology: { analysis },
  arbor,
  section,
  highlighted,
}: {
  morphology: TSpinyMorphology;
  arbor: IArbor;
  section: number;
  highlighted: boolean;
}) {
  return (
    <StatisticsColumn
      title="Section"
      colour={highlighted ? SECTION_HIGHLIGHT : undefined}
      aside={`${formatInt(arbor.rows.indexOf(section) + 1)} of ${formatInt(arbor.rows.length)}`}
      name={section}
      data-testid="spiny-section-statistics"
    >
      <RowList rows={sectionRows(analysis, section)} />
    </StatisticsColumn>
  );
}

/** The statistics of the selection, a column per level, stacked where the pane is narrow. */
export function SelectionStatistics({
  morphology,
  selection,
  colourBy,
  spin,
  hint,
}: {
  morphology: TSpinyMorphology;
  selection: TSelection;
  colourBy: TColourBy;
  spin: TSpinControl;
  hint: string | null;
}) {
  const arbor = selectedArbor(morphology.analysis, selection);
  const section = arbor && shownSection(morphology.analysis, selection);
  return (
    <div className="@container">
      <div
        className={cn(
          'grid gap-5 @md:grid-cols-2',
          '@md:[&>*+*]:border-l @md:[&>*+*]:border-neutral-2 @md:[&>*+*]:pl-5',
          section === null
            ? '@2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'
            : '@md:@max-2xl:grid-rows-[auto_1fr] @md:@max-2xl:[&>:first-child]:row-span-2 @2xl:grid-cols-[minmax(0,10fr)_minmax(0,9fr)_minmax(0,10fr)]'
        )}
      >
        {arbor ? (
          <ArborColumn morphology={morphology} arbor={arbor} colourBy={colourBy} />
        ) : (
          <NeuronColumn morphology={morphology} />
        )}
        {arbor && section !== null && (
          <SectionColumn
            morphology={morphology}
            arbor={arbor}
            section={section}
            highlighted={section === selection.section}
          />
        )}
        {selection.spine === null ? (
          <SpineSummary morphology={morphology} arbor={arbor} section={section} hint={hint} />
        ) : (
          <SpineCard morphology={morphology} spine={selection.spine} spin={spin} />
        )}
      </div>
    </div>
  );
}
