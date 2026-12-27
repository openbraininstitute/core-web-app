'use client';

import { useMemo } from 'react';
import { match } from 'ts-pattern';

import { Align, SelectionMode } from '@/features/data-grid/core';
import { SimpleGrid } from '@/features/data-grid/presets/simple-grid-lazy';

import {
  arborColour,
  CameraMove,
  formatFixed,
  formatInt,
  MEASURES,
  selectedArbor,
  spineOptions,
} from '../helpers';
import { StepSelect } from './step-select';

import type { ISimpleColumn } from '@/features/data-grid/presets/simple-grid';
import type {
  TArborRow,
  TColourBy,
  TMarkPalette,
  TSelect,
  TSelection,
  TSpinyMorphology,
} from '../types';

const ALL_ARBORS = 'all';

const columns: ISimpleColumn<TArborRow>[] = [
  {
    id: 'name',
    header: 'Arbor',
    width: { minWidth: 140, flex: 1 },
    renderCell: (row) => (
      <span className="flex items-center gap-2">
        {row.colour && (
          <i
            className="inline-block size-3 shrink-0 rounded-sm"
            style={{ background: row.colour }}
          />
        )}
        {row.name}
      </span>
    ),
  },
  ...MEASURES.map(
    (m): ISimpleColumn<TArborRow> => ({
      id: m.key,
      header: m.unit ? `${m.label} (${m.unit})` : m.label,
      align: Align.Right,
      renderCell: (row) => m.show(row.measures),
    })
  ),
];

const rowId = (row: TArborRow) => row.id;

/** White like the box around it, and text the size of the nodes table's. */
const GRID_CLASS =
  '[&_.ag-header]:bg-white [&_.ag-header-cell]:text-[12px] [&_.ag-root-wrapper]:bg-white [&_.ag-row]:text-[13px] [&_.ag-row:not(.ag-row-selected)]:bg-white';

export function ArborsPane({
  morphology,
  selection,
  colourBy,
  palette,
  onSelect,
}: {
  morphology: TSpinyMorphology;
  selection: TSelection;
  colourBy: TColourBy;
  palette: TMarkPalette;
  onSelect: TSelect;
}) {
  const { analysis } = morphology;
  const { neurites, arbors: arborColours } = palette;
  const rows = useMemo<TArborRow[]>(
    () => [
      { id: ALL_ARBORS, name: 'All arbors', measures: analysis.totals, colour: null },
      ...analysis.arbors.map((arbor) => ({
        id: String(arbor.index),
        name: arbor.name,
        measures: arbor,
        colour: arborColour(arbor, colourBy, { neurites, arbors: arborColours }),
      })),
    ],
    [analysis, colourBy, neurites, arborColours]
  );
  const arbor = selectedArbor(analysis, selection);
  const selectArbor = (id: string) =>
    onSelect({ arbor: id === ALL_ARBORS ? null : Number(id), section: null, spine: null });
  const selectSection = (row: number | null) =>
    onSelect({ arbor: selection.arbor, section: row, spine: null });
  const section = arbor && selection.section;
  const sections = (arbor?.rows ?? []).map((r) => {
    const count = analysis.rows.spines[r];
    return {
      value: r,
      label: `${r} · order ${analysis.rows.order[r]} · ${formatFixed(analysis.rows.length[r], 1)} µm`,
      note: `${formatInt(count)} ${count === 1 ? 'spine' : 'spines'}`,
    };
  });
  const spines = section === null ? [] : spineOptions(morphology, section);
  const noSpines = match({ section, spines })
    .with({ section: null }, () => 'Select a section first')
    .with({ spines: [] }, () => 'No spines')
    .otherwise(() => null);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3" data-testid="spiny-arbors-pane">
      <div className="min-h-0 flex-1">
        <SimpleGrid<TArborRow>
          columns={columns}
          rows={rows}
          getRowId={rowId}
          rowHeight={32}
          autoHeight={false}
          fitColumns
          className={GRID_CLASS}
          onRowClick={(row) => selectArbor(row.id)}
          rowSelection={{
            mode: SelectionMode.Single,
            selectedIds: [arbor ? String(arbor.index) : ALL_ARBORS],
            // Unticking the ticked row leaves none: that is All arbors.
            onSelectionChange: ([id]) => selectArbor(id ?? ALL_ARBORS),
          }}
        />
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2">
        <StepSelect
          label="Section"
          empty={arbor ? null : 'Select an arbor first'}
          options={sections}
          value={section}
          onChange={selectSection}
        />
        <StepSelect
          label="Spine"
          empty={noSpines}
          options={spines}
          value={selection.spine}
          onChange={(spine) =>
            onSelect({ ...selection, spine }, spine === null ? CameraMove.Stay : CameraMove.Fly)
          }
        />
      </div>
    </div>
  );
}
