import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { WorkspaceScope, WorkspaceSection } from '@/constants';
import { getEntityGridDefinition } from '@/features/data-grid/bindings/entitycore';
import { GridActionType } from '@/features/data-grid/core';
import { EntityDataGrid } from '@/features/data-grid/host/browse-entity-grid';
import { defaultFlags } from '@/features/feature-flags/config';
import { FlagsProvider } from '@/features/feature-flags/provider';
import { downloadArchive } from '@/services/entity-download';
import sessionAtom from '@/state/session';

import type { Session } from 'next-auth';
import type { EntityCoreIdentifiableNamed } from '@/api/entitycore/types/shared/global';
import type { IGridRendererProps } from '@/features/data-grid/react/renderer';

let grid: IGridRendererProps<EntityCoreIdentifiableNamed> | undefined;

vi.mock('@/services/entity-download', () => ({ downloadArchive: vi.fn(async () => undefined) }));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'vl', projectId: 'pr' }),
}));
vi.mock('@/features/brain-region-hierarchy/hooks', () => ({
  useWorkspaceHierarchyRegistry: () => ({ selectedBrainRegion: undefined }),
}));
vi.mock('@/features/data-grid/renderers/aggrid', () => ({
  AgGridRenderer: (props: IGridRendererProps<EntityCoreIdentifiableNamed>) => {
    grid = props;
    return null;
  },
}));
vi.mock('@/ui/segments/mini-detail-view', () => ({ MiniDetailView: () => null }));
vi.mock('@/ui/segments/explore/circuit/elements/download-panel', () => ({
  DownloadPanel: () => null,
}));
vi.mock('@/features/brain-region-hierarchy/components/region-banner', () => ({
  PortalRegionBanner: () => null,
}));

const DATA_TYPE = ExtendedEntitiesTypeDict.CellMorphology;

async function openListing(ids: string[]) {
  const definition = getEntityGridDefinition(DATA_TYPE);
  if (!definition) throw new Error(`no grid definition for ${DATA_TYPE}`);
  const rows = ids.map((id) => ({ id, name: `Morph ${id}` }) as EntityCoreIdentifiableNamed);
  const store = createStore();
  store.set(sessionAtom, { user: { name: 'tester' } } as Session);
  grid = undefined;
  const view = render(
    <QueryClientProvider client={new QueryClient()}>
      <Provider store={store}>
        <FlagsProvider flags={defaultFlags}>
          <EntityDataGrid
            definition={definition}
            dataType={DATA_TYPE}
            section={WorkspaceSection.Data}
            scope={WorkspaceScope.Public}
            requireMiniDetailView={false}
            requireBrainRegion={false}
            allowDownload
            dataSourceOverride={{ fetch: async () => ({ rows, total: rows.length }) }}
          />
        </FlagsProvider>
      </Provider>
    </QueryClientProvider>
  );
  await waitFor(() => expect(grid?.rows.map((row) => row.id)).toEqual(ids));
  return view;
}

function alsoSelect(...ids: string[]) {
  const store = grid?.controller.store;
  const selection = store?.getSnapshot().selection ?? [];
  act(() => store?.dispatch({ type: GridActionType.SetSelection, ids: [...selection, ...ids] }));
}

describe('bulk download of a data listing', () => {
  it('downloads every selected row after the listing is left and reopened on another page', async () => {
    const { unmount } = await openListing(['a', 'b']);
    alsoSelect('a', 'b');
    unmount();

    await openListing(['c']);
    alsoSelect('c');
    fireEvent.click(await screen.findByTestId('bulk-download-button'));

    await waitFor(() =>
      expect(downloadArchive).toHaveBeenCalledWith(
        EntityTypeDict.CellMorphology,
        ['a', 'b', 'c'],
        { virtualLabId: 'vl', projectId: 'pr' },
        undefined
      )
    );
  });
});
