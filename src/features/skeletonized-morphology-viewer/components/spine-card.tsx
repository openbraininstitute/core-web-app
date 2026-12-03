'use client';

import { RiCloseLine, RiRefreshLine } from '@remixicon/react';

import { Badge } from '@/ui/molecules/badge';
import { Button } from '@/ui/molecules/button';

import { OTHER_SPINE_TYPE, SPINE_TYPE_COLORS, spineRows } from '../helpers';
import { tableColumn } from '../pack/format';
import { Row, RowList, StatisticsColumn, StatisticsRows } from './statistics-column';

import type { TSpinControl, TSpinyMorphology } from '../types';

/** The spine in focus, its turn about its axis, and its close. */
export function SpineCard({
  morphology,
  spine,
  spin,
}: {
  morphology: TSpinyMorphology;
  spine: number;
  spin: TSpinControl;
}) {
  const { index, table } = morphology;
  const type = index.typeNames[tableColumn(index, table, 'type')(spine)];
  const colour = SPINE_TYPE_COLORS[type] ?? OTHER_SPINE_TYPE;
  return (
    <StatisticsColumn
      title="Spine"
      colour={colour}
      name={`#${spine}`}
      aside={
        <>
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
          <Button
            variant="ghost"
            size="sm"
            aria-label="Close the spine"
            title="Close the spine"
            onClick={spin.onClose}
          >
            <RiCloseLine />
          </Button>
        </>
      }
      data-testid="spiny-spine-card"
    >
      <RowList>
        <Row label="Type">
          {type ? (
            <Badge
              variant="outline"
              rounded
              className="py-0"
              style={{
                borderColor: colour,
                background: `color-mix(in srgb, ${colour} 14%, white)`,
              }}
            >
              {type}
            </Badge>
          ) : (
            '–'
          )}
        </Row>
        <StatisticsRows rows={spineRows(morphology, spine)} />
      </RowList>
    </StatisticsColumn>
  );
}
