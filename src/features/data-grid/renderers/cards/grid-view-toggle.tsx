'use client';

import { RiGalleryView2, RiTableLine } from '@remixicon/react';

import { GridView } from '@/features/data-grid/renderers/cards/constants';
import { SegmentedTabs } from '@/ui/molecules/tabs/segmented-tabs';

import type { TGridView } from '@/features/data-grid/renderers/cards/types';

const SEGMENTS = [
  {
    value: GridView.Cards,
    testId: 'grid-view-cards',
    label: (
      <span title="Cards" className="flex items-center">
        <RiGalleryView2 size={18} />
        <span className="sr-only">Cards</span>
      </span>
    ),
  },
  {
    value: GridView.Table,
    testId: 'grid-view-table',
    label: (
      <span title="Table" className="flex items-center">
        <RiTableLine size={18} />
        <span className="sr-only">Table</span>
      </span>
    ),
  },
];

export function GridViewToggle({
  value,
  onChange,
}: {
  value: TGridView;
  onChange: (value: TGridView) => void;
}) {
  return (
    <SegmentedTabs
      id="grid-view-toggle"
      aria-label="Cards or table"
      value={value}
      onValueChange={(next) => onChange(next as TGridView)}
      segments={SEGMENTS}
      className="w-[88px] shrink-0"
      segmentClassName="h-[30px] px-0"
    />
  );
}
