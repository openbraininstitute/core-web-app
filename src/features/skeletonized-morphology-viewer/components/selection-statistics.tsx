'use client';

import { match, P } from 'ts-pattern';

import { Badge } from '@/ui/molecules/badge';

import {
  arborColour,
  formatFixed,
  formatInt,
  MEASURES,
  selectedArbor,
  spineTypeCounts,
} from '../helpers';

import type { ReactNode } from 'react';
import type { TColourBy, TMeasures, TSelection, TSpinyMorphology, TStatisticsRow } from '../types';

function Rows({ rows }: { rows: TStatisticsRow[] }) {
  return (
    <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-neutral-4">{label}</dt>
          <dd className="text-primary-9 tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const measureRows = (m: TMeasures): TStatisticsRow[] =>
  MEASURES.map((e) => [e.label, e.unit ? `${e.show(m)} ${e.unit}` : e.show(m)]);

function SpineTypes({ typeNames, measures }: { typeNames: string[]; measures: TMeasures }) {
  const types = spineTypeCounts(typeNames, measures);
  if (types.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {types.map((t) => (
        <Badge key={t.name} variant="outline" rounded className="gap-1.5 font-normal">
          <i className="inline-block size-2.5 rounded-full" style={{ background: t.colour }} />
          {t.name} {formatInt(t.count)}
        </Badge>
      ))}
    </div>
  );
}

function Block({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="flex items-center gap-2 text-base font-semibold text-primary-9">{title}</h3>
      {children}
    </section>
  );
}

/** The statistics of what is selected: the section, else the arbor, else the neuron's. */
export function SelectionStatistics({
  morphology,
  selection,
  colourBy,
}: {
  morphology: TSpinyMorphology;
  selection: TSelection;
  colourBy: TColourBy;
}) {
  const { analysis: a, index } = morphology;
  const arbor = selectedArbor(a, selection);
  const shareOf = (length: number) => (a.totals.length > 0 ? (length / a.totals.length) * 100 : 0);

  return match({ arbor, section: selection.section })
    .with({ arbor: P.nonNullable, section: P.number }, ({ arbor, section: r }) => (
      <Block
        title={
          <>
            Section {r} <span className="font-normal text-neutral-4">of {arbor.name}</span>
          </>
        }
      >
        <Rows
          rows={[
            ['Branch order', String(a.rows.order[r])],
            ['Length', `${formatFixed(a.rows.length[r], 1)} µm`],
            ['Points', formatInt(a.rows.end[r] - a.rows.first[r])],
            ['Mean diameter', `${formatFixed(a.rows.meanDiameter[r], 2)} µm`],
            ['Starts at', `${formatFixed(a.rows.pathStart[r], 1)} µm from the soma`],
            ['Spines', formatInt(a.rows.spines[r])],
          ]}
        />
      </Block>
    ))
    .with({ arbor: P.nonNullable }, ({ arbor }) => (
      <Block
        title={
          <>
            <i
              className="inline-block size-3 rounded-sm"
              style={{ background: arborColour(arbor, colourBy) }}
            />
            {arbor.name}
          </>
        }
      >
        <Rows
          rows={[
            ...measureRows(arbor),
            ['Share of the neuron', `${formatFixed(shareOf(arbor.length), 1)} % of its length`],
          ]}
        />
        <SpineTypes typeNames={index.typeNames} measures={arbor} />
      </Block>
    ))
    .otherwise(() => (
      <Block title="Neuron">
        <Rows
          rows={[
            ['Arbors', formatInt(a.arbors.length)],
            ...measureRows(a.totals),
            ['Soma radius', `${formatFixed(a.soma.radius, 2)} µm`],
            ['Soma centre', a.soma.centre.map((v) => formatFixed(v, 1)).join(', ')],
          ]}
        />
        <SpineTypes typeNames={index.typeNames} measures={a.totals} />
      </Block>
    ));
}
