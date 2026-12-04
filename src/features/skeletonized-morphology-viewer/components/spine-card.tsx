'use client';

import { RiCloseLine, RiRefreshLine } from '@remixicon/react';

import { Badge } from '@/ui/molecules/badge';
import { Button } from '@/ui/molecules/button';

import { spineRows, spineTypeColour } from '../helpers';
import { tableColumn } from '../pack/format';
import { RowList, StatisticsColumn } from './statistics-column';

import type { TMarkPalette, TSpinControl, TSpinyMorphology } from '../types';

/** The spine in focus, its turn about its axis, and its close. */
export function SpineCard({
  morphology,
  spine,
  palette,
  spin,
  onClose,
}: {
  morphology: TSpinyMorphology;
  spine: number;
  palette: TMarkPalette;
  /** Null while the 3D view, which turns, is closed. */
  spin: TSpinControl | null;
  onClose(): void;
}) {
  const { index, table } = morphology;
  const type = index.typeNames[tableColumn(index, table, 'type')(spine)];
  const colour = spineTypeColour(type, palette);
  const badge = (
    <Badge
      variant="outline"
      rounded
      className="py-0"
      style={{ borderColor: colour, background: `color-mix(in srgb, ${colour} 14%, white)` }}
    >
      {type}
    </Badge>
  );
  return (
    <StatisticsColumn
      title="Spine"
      colour={colour}
      name={`#${spine}`}
      aside={
        <>
          {spin && (
            <Button
              variant="ghost"
              size="sm"
              active={spin.value}
              aria-pressed={spin.value}
              aria-label="Rotate about the spine's axis"
              title="Rotate about the spine's axis"
              onClick={() => spin.onChange(!spin.value)}
            >
              <RiRefreshLine />
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            aria-label="Close the spine"
            title="Close the spine"
            onClick={onClose}
          >
            <RiCloseLine />
          </Button>
        </>
      }
      data-testid="spiny-spine-card"
    >
      <RowList
        rows={[{ label: 'Type', value: type ? badge : '–' }, ...spineRows(morphology, spine)]}
      />
    </StatisticsColumn>
  );
}
