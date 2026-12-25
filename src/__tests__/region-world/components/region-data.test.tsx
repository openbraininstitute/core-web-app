import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/features/region-world/components/region-records', () => ({
  RegionRecords: () => null,
}));

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { RegionData } from '@/features/region-world/components/region-data';
import { Place } from '@/features/region-world/constants';
import { ExploreDataTypeTabs } from '@/ui/segments/explore/helpers';

import type { IRegionDataGroup } from '@/features/region-world/types';

const groupsOf = (morphologies: number | undefined, models: number): IRegionDataGroup[] => [
  {
    key: ExploreDataTypeTabs.Experimental,
    title: 'Experimental',
    types: [
      { type: ExtendedEntitiesTypeDict.CellMorphology, title: 'Morphology', count: morphologies },
    ],
  },
  {
    key: ExploreDataTypeTabs.Models,
    title: 'Model',
    types: [
      { type: ExtendedEntitiesTypeDict.IonChannelModel, title: 'Ion channel model', count: models },
    ],
  },
];

const show = (groups: IRegionDataGroup[]) =>
  render(<RegionData regionId="root" place={Place.WholeBrain} groups={groups} />);

describe('RegionData', () => {
  it('opens on the first kind of data that has records', () => {
    show(groupsOf(0, 5));
    expect(screen.getByText('Ion channel model')).toBeTruthy();
    expect(screen.queryByText('Morphology')).toBeNull();
  });

  it('stays on a kind that is still being counted', () => {
    show(groupsOf(undefined, 5));
    expect(screen.getByText('Morphology')).toBeTruthy();
  });

  it('names the place the data belongs to', () => {
    show(groupsOf(1, 0));
    expect(screen.getByRole('heading', { name: 'Data in the whole brain' })).toBeTruthy();
  });
});
