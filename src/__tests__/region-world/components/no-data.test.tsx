import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const spies = vi.hoisted(() => ({ open: vi.fn(), change: vi.fn() }));

vi.mock('@/features/brain-atlas-viewer/hooks/use-region-world', () => ({
  useRegionWorld: () => ({ isOpen: false, open: spies.open, close: vi.fn() }),
}));
vi.mock('@/features/brain-region-hierarchy/hooks', () => ({
  useWorkspaceHierarchyRegistry: () => ({ changeBulkStoreHierarchySpecies: spies.change }),
}));
vi.mock('@/features/brain-region-hierarchy/context', () => ({
  useBrainRegionRootHierarchyQuery: ({ hId }: { hId: string }) => ({
    result: { root: { id: `${hId}-root` } },
  }),
}));
vi.mock('@/features/brain-region-hierarchy/hooks/use-brain-region-species', () => ({
  useParentHierarchies: (taxonomyId: string) =>
    taxonomyId === 'NA'
      ? ['Human', 'Mouse'].map((displayName) => ({
          id: displayName,
          species: { displayName, taxonomyId: displayName },
        }))
      : [],
}));
vi.mock('@/features/region-world/hooks/use-region-data', () => ({
  useRegionData: ({ regionId }: { regionId: string }) => [
    {
      key: 'experimental',
      title: 'Experimental',
      types: [{ type: 'a', title: 'a', count: regionId === 'Mouse-root' ? 42 : 7 }],
    },
  ],
}));

import { NoData } from '@/features/region-world/components/no-data';

describe('NoData', () => {
  beforeEach(() => {
    spies.open.mockClear();
    spies.change.mockClear();
  });

  it('offers the data of the species a hybrid combines', () => {
    render(<NoData taxonomyId="NA" />);
    expect(screen.getByTestId('parent-data-Human').textContent).toContain('7');
    expect(screen.getByTestId('parent-data-Mouse').textContent).toContain('42');

    fireEvent.click(screen.getByTestId('parent-data-Mouse'));
    expect(spies.change).toHaveBeenCalledWith('Mouse');
    expect(spies.open).toHaveBeenCalledOnce();
  });

  it('only says there is no data for any other species', () => {
    render(<NoData taxonomyId="other" />);
    expect(screen.getByRole('heading', { name: 'No data for this species yet' })).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
