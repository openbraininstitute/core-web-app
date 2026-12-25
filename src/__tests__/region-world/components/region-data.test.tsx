import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/features/region-world/components/region-records', () => ({
  RecordSkeletons: () => <p>Loading records</p>,
  RegionRecords: ({ type }: { type: IRegionDataType }) => <p>Records of {type.title}</p>,
}));

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { RegionData } from '@/features/region-world/components/region-data';
import { Place } from '@/features/region-world/constants';
import { ExploreDataTypeTabs } from '@/ui/segments/explore/helpers';

import type { IRegionDataGroup, IRegionDataType } from '@/features/region-world/types';

const groupsOf = (
  morphologies: number | undefined,
  models: number | undefined
): IRegionDataGroup[] => [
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

  it('stays on the first kind until every kind is counted', () => {
    show(groupsOf(0, undefined));
    expect(screen.getByText('Morphology')).toBeTruthy();
    expect(screen.getByText('Loading records')).toBeTruthy();
  });

  it('keeps every card in its place when the counts arrive', () => {
    const [experimental] = groupsOf(undefined, 0);
    const [morphology] = experimental.types;
    const withCounts = (...counts: (number | undefined)[]) => [
      {
        ...experimental,
        types: [
          { ...morphology, count: counts[0] },
          {
            type: ExtendedEntitiesTypeDict.ElectricalCellRecording,
            title: 'Recording',
            count: counts[1],
          },
          { type: ExtendedEntitiesTypeDict.EMCellMesh, title: 'EM mesh', count: counts[2] },
        ],
      },
    ];
    const titles = () =>
      screen
        .getAllByTestId(/^region-world-type-/)
        .map(({ lastElementChild }) => lastElementChild?.textContent);

    const { rerender } = show(withCounts());
    const before = titles();
    rerender(<RegionData regionId="root" place={Place.WholeBrain} groups={withCounts(3, 0, 9)} />);

    expect(titles()).toEqual(before);
    expect(screen.getByRole('button', { name: /Recording/ })).toBeDisabled();
    expect(screen.getByText('Records of EM mesh')).toBeTruthy();
  });
});
