'use client';

import { useMemo } from 'react';
import { match } from 'ts-pattern';

import { Align, SelectionMode } from '@/features/data-grid/core';
import { SimpleGrid } from '@/features/data-grid/presets/simple-grid';
import { SegmentedToggle } from '@/features/scan-config/components/color-by/chrome-menu';

import { arborColour, formatFixed, MEASURES, selectedArbor, spineOptions } from '../helpers';
import { StepSelect } from './step-select';

import type { ISimpleColumn } from '@/features/data-grid/presets/simple-grid';
import type { TArborRow, TColourBy, TPalette, TSelection, TSpinyMorphology } from '../types';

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
      width: { minWidth: 110 },
      renderCell: (row) => m.show(row.measures),
    })
  ),
];

const rowId = (row: TArborRow) => row.id;

const Shown = { All: 'all', Selected: 'selected' } as const;

export function ArborsPane({
  morphology,
  selection,
  colourBy,
  palette,
  onSelect,
  onlySelected,
}: {
  morphology: TSpinyMorphology;
  selection: TSelection;
  colourBy: TColourBy;
  palette: TPalette;
  onSelect: (selection: TSelection) => void;
  /** Whether the 3D view shows the selected arbor alone, where it is open. */
  onlySelected?: { value: boolean; onChange(only: boolean): void };
}) {
  const { analysis } = morphology;
  const rows = useMemo<TArborRow[]>(
    () => [
      { id: ALL_ARBORS, name: 'All arbors', measures: analysis.totals, colour: null },
      ...analysis.arbors.map((arbor) => ({
        id: String(arbor.index),
        name: arbor.name,
        measures: arbor,
        colour: arborColour(arbor, colourBy, palette),
      })),
    ],
    [analysis, colourBy, palette]
  );
  const arbor = selectedArbor(analysis, selection);
  const selectArbor = (id: string) =>
    onSelect({ arbor: id === ALL_ARBORS ? null : Number(id), section: null, spine: null });
  const selectSection = (row: number | null) =>
    onSelect({ arbor: selection.arbor, section: row, spine: null });
  const section = arbor && selection.section;
  const sections = (arbor?.rows ?? []).map((r) => ({
    value: r,
    label: `${r} · order ${analysis.rows.order[r]} · ${formatFixed(analysis.rows.length[r], 1)} µm`,
  }));
  const spines = useMemo(
    () => (section === null ? [] : spineOptions(morphology, section)),
    [morphology, section]
  );
  const noSpines = match({ section, spines })
    .with({ section: null }, () => 'Select a section first')
    .with({ spines: [] }, () => 'No spines')
    .otherwise(() => null);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3" data-testid="spiny-arbors-pane">
      <div className="min-h-0 flex-1 overflow-auto">
        <SimpleGrid<TArborRow>
          columns={columns}
          rows={rows}
          getRowId={rowId}
          rowHeight={36}
          onRowClick={(row) => selectArbor(row.id)}
          rowSelection={{
            mode: SelectionMode.Single,
            selectedIds: [arbor ? String(arbor.index) : ALL_ARBORS],
            // Unticking the ticked row leaves none: that is All arbors.
            onSelectionChange: ([id]) => selectArbor(id ?? ALL_ARBORS),
          }}
        />
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
        <StepSelect
          label="Section"
          noun="section"
          all="All sections"
          empty={arbor ? null : 'Select an arbor first'}
          options={sections}
          value={section}
          onChange={selectSection}
        />
        <StepSelect
          label="Spine"
          noun="spine"
          all="All spines"
          empty={noSpines}
          options={spines}
          value={selection.spine}
          onChange={(spine) => onSelect({ ...selection, spine })}
        />
        {onlySelected && (
          <span className="ml-auto flex items-center gap-2">
            <span className="text-sm text-neutral-4">Show</span>
            <SegmentedToggle
              value={onlySelected.value ? Shown.Selected : Shown.All}
              onChange={(v) => onlySelected.onChange(v === Shown.Selected)}
              options={[
                { value: Shown.All, label: 'All arbors', text: 'All arbors' },
                { value: Shown.Selected, label: 'Selected only', text: 'Selected only' },
              ]}
            />
          </span>
        )}
      </div>
    </div>
  );
}
