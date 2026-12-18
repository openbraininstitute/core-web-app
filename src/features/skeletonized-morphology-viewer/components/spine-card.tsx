'use client';

import { RiCloseLine, RiFocus3Line } from '@remixicon/react';

import { Badge } from '@/ui/molecules/badge';
import { Button } from '@/ui/molecules/button';

import { spineRows, spineTypeColour } from '../helpers';
import { tableColumn } from '../pack/format';
import { RowList, StatisticsColumn } from './statistics-column';

import type { TMarkPalette, TSpinyMorphology } from '../types';

/** The selected spine, a way back into focus on it, and its close. */
export function SpineCard({
  morphology,
  spine,
  palette,
  onFocus,
  onClose,
}: {
  morphology: TSpinyMorphology;
  spine: number;
  palette: TMarkPalette;
  /** Null while the 3D view is closed. */
  onFocus: (() => void) | null;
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
          {onFocus && (
            <Button
              variant="ghost"
              size="sm"
              aria-label="Focus on the spine"
              title="Focus on the spine"
              onClick={onFocus}
            >
              <RiFocus3Line />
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
