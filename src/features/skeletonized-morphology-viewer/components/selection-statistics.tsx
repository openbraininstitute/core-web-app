'use client';

import { RiCloseLine } from '@remixicon/react';
import { match, P } from 'ts-pattern';

import { Badge } from '@/ui/molecules/badge';
import { Button } from '@/ui/molecules/button';
import { Checkbox } from '@/ui/molecules/checkbox';

import {
  arborColour,
  formatFixed,
  formatInt,
  MEASURES,
  selectedArbor,
  spineTypeCounts,
} from '../helpers';
import { tableColumn } from '../pack/format';

import type { ReactNode } from 'react';
import type {
  TColourBy,
  TMeasures,
  TSelection,
  TSpinControl,
  TSpinyMorphology,
  TStatisticsRow,
} from '../types';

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

const um = (v: number, digits = 2) => (Number.isFinite(v) ? `${formatFixed(v, digits)} µm` : '–');

/** A focused spine: what the pack says of it, where it sits, and the turn about its axis. */
function SpineCard({
  morphology,
  spine,
  spin,
}: {
  morphology: TSpinyMorphology;
  spine: number;
  spin: TSpinControl;
}) {
  const { analysis: a, index, table } = morphology;
  const field = (name: string) => tableColumn(index, table, name)(spine);
  const arbor = a.arbors[a.spineArbor[spine]];
  const row = a.spineRow[spine];
  return (
    <Block
      title={
        <>
          Spine {spine}
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            aria-label="Close the spine"
            onClick={spin.onClose}
          >
            <RiCloseLine />
          </Button>
        </>
      }
    >
      <Rows
        rows={[
          ['Type', index.typeNames[field('type')] ?? '–'],
          ['Length', um(field('length'))],
          ['Head length', um(field('headLength'))],
          ['Neck length', um(field('neckLength'))],
          [
            'Surface',
            Number.isFinite(field('area')) ? `${formatFixed(field('area'), 3)} µm²` : '–',
          ],
          ['Path to the soma', um(field('pathToSoma'), 1)],
          ['Arbor', arbor?.name ?? '–'],
          ['Section', row >= 0 ? String(row) : '–'],
        ]}
      />
      <div className="flex items-center gap-2 text-sm text-primary-9">
        <Checkbox
          id="spiny-spine-spin"
          checked={spin.value}
          onCheckedChange={(on) => spin.onChange(on === true)}
        />
        <label htmlFor="spiny-spine-spin">Rotate about the spine's axis</label>
      </div>
    </Block>
  );
}

/** The statistics of what is selected: the spine in focus, the section, else the arbor, else the neuron's. */
export function SelectionStatistics({
  morphology,
  selection,
  colourBy,
  spin,
}: {
  morphology: TSpinyMorphology;
  selection: TSelection;
  colourBy: TColourBy;
  /** The focused spine's turn about its axis, and its card's close. */
  spin?: TSpinControl;
}) {
  const { analysis: a, index } = morphology;
  const arbor = selectedArbor(a, selection);
  const shareOf = (length: number) => (a.totals.length > 0 ? (length / a.totals.length) * 100 : 0);

  if (selection.spine !== null && spin) {
    return <SpineCard morphology={morphology} spine={selection.spine} spin={spin} />;
  }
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
