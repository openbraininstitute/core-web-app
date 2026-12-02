import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { WorkspaceScope } from '@/constants';
import { BrowseLink } from '@/ui/segments/explore/browse-link';
import { DataNavContext } from '@/ui/segments/explore/data-nav-context';
import { ExploreDataTypeTabs } from '@/ui/segments/explore/helpers';

import type { IDataNav } from '@/ui/segments/explore/data-nav-context';

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/virtual-lab/lab/project/data/browse/entity/cell-morphology',
  useParams: () => ({ type: 'cell-morphology' }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));

const row = (dataType: string, nav: IDataNav | null) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DataNavContext value={nav}>
        <BrowseLink
          enabled={false}
          scope={WorkspaceScope.Public}
          extendedType={dataType as never}
        />
      </DataNavContext>
    </QueryClientProvider>
  );

test('without a host, a nav row is a link to its Data route', async () => {
  row(ExtendedEntitiesTypeDict.CellMorphology, null);
  const link = await screen.findByTestId('entity-link-counter-cell_morphology');
  expect(link.tagName).toBe('A');
  expect(link.getAttribute('href')).toContain('/data/browse/entity/cell-morphology');
});

test('with a host holding the nav, a row is a button that tells the host and links nowhere', async () => {
  const onListingChange = vi.fn();
  row(ExtendedEntitiesTypeDict.Circuit, {
    scope: WorkspaceScope.Public,
    group: ExploreDataTypeTabs.Models,
    dataType: ExtendedEntitiesTypeDict.CellMorphology,
    onGroupChange: vi.fn(),
    onListingChange,
  });
  const button = await screen.findByTestId('entity-link-counter-circuit');
  expect(button.tagName).toBe('BUTTON');
  expect(button.hasAttribute('href')).toBe(false);
  fireEvent.click(button);
  expect(onListingChange).toHaveBeenCalledWith(ExtendedEntitiesTypeDict.Circuit, undefined);
});
