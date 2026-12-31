import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { WorkspaceScope, WorkspaceSection } from '@/constants';
import {
  selectedBrainRegionAtom,
  speciesSelectionModeAtom,
} from '@/features/brain-region-hierarchy/context';
import { SpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';
import { getEntityGridDefinition } from '@/features/data-grid/bindings/entitycore';
import { EntityDataGrid } from '@/features/data-grid/host/browse-entity-grid';
import { SESSION_NAMESPACE } from '@/features/data-grid/react/persistence/storage-persistence';
import { defaultFlags } from '@/features/feature-flags/config';
import { FlagsProvider } from '@/features/feature-flags/provider';

import type { BrainRegionHierarchyBase } from '@/api/entitycore/types/entities/brain-region';
import type { EntityCoreIdentifiableNamed } from '@/api/entitycore/types/shared/global';
import type { IGridPage, IGridQuery } from '@/features/data-grid/core';

vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'vl', projectId: 'pr' }),
}));
vi.mock('@/features/brain-region-hierarchy/hooks', async () => {
  const { useAtomValue } = await import('jotai');
  const context = await import('@/features/brain-region-hierarchy/context');
  return {
    useWorkspaceHierarchyRegistry: () => ({
      selectedBrainRegion: useAtomValue(context.selectedBrainRegionAtom),
    }),
  };
});
vi.mock('@/features/data-grid/renderers/aggrid', () => ({ AgGridRenderer: () => null }));
vi.mock('@/ui/segments/mini-detail-view', () => ({ MiniDetailView: () => null }));
vi.mock('@/ui/segments/explore/circuit/elements/download-panel', () => ({
  DownloadPanel: () => null,
}));
vi.mock('@/features/brain-region-hierarchy/components/region-banner', () => ({
  PortalRegionBanner: () => null,
}));

const DATA_TYPE = ExtendedEntitiesTypeDict.IonChannelRecording;
const SAVED_STATE_KEY = `${SESSION_NAMESPACE}data/${DATA_TYPE}/${WorkspaceScope.Public}`;

afterEach(() => vi.unstubAllGlobals());

function region(id: string) {
  return { id, name: id } as BrainRegionHierarchyBase;
}

function openOnSavedPage(
  page: number,
  {
    selected = null,
    ...props
  }: { selected?: BrainRegionHierarchyBase | null; requireBrainRegion?: boolean } = {}
) {
  const saved = new Map([[SAVED_STATE_KEY, JSON.stringify({ page })]]);
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key),
  });

  const definition = getEntityGridDefinition(DATA_TYPE);
  if (!definition) throw new Error(`no grid definition for ${DATA_TYPE}`);
  const store = createStore();
  store.set(speciesSelectionModeAtom, SpeciesSelectionMode.Focused);
  store.set(selectedBrainRegionAtom, selected);
  const fetch = vi.fn(
    async (_query: IGridQuery): Promise<IGridPage<EntityCoreIdentifiableNamed>> => ({
      rows: [],
      total: 900,
    })
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Provider store={store}>
        <FlagsProvider flags={defaultFlags}>
          <EntityDataGrid
            definition={definition}
            dataType={DATA_TYPE}
            section={WorkspaceSection.Data}
            scope={WorkspaceScope.Public}
            requireMiniDetailView={false}
            requireBrainRegion
            dataSourceOverride={{ fetch }}
            {...props}
          />
        </FlagsProvider>
      </Provider>
    </QueryClientProvider>
  );
  return {
    pickRegion: (id: string) => act(async () => store.set(selectedBrainRegionAtom, region(id))),
    lastRequest: () => {
      const query = fetch.mock.lastCall?.[0];
      return { page: query?.page, region: query?.params?.within_brain_region_brain_region_id };
    },
    askedPages: () => fetch.mock.calls.map(([query]) => query.page),
  };
}

async function findCurrentPage() {
  const pager = await screen.findByTestId('data-grid-pagination');
  return pager.querySelector('.ant-pagination-item-active')?.textContent;
}

describe('the page of a listing when the brain region changes', () => {
  it('goes back to page 1', async () => {
    const { pickRegion, lastRequest } = openOnSavedPage(5, { selected: region('cortex') });
    await waitFor(() => expect(lastRequest()).toEqual({ page: 5, region: 'cortex' }));

    await pickRegion('thalamus');

    await waitFor(() => expect(lastRequest()).toEqual({ page: 1, region: 'thalamus' }));
    expect(await findCurrentPage()).toBe('1');
  });

  it('keeps the saved page when the listing opens and its region arrives late', async () => {
    const { pickRegion, lastRequest, askedPages } = openOnSavedPage(5);

    await pickRegion('cortex');

    await waitFor(() => expect(lastRequest()).toEqual({ page: 5, region: 'cortex' }));
    expect(await findCurrentPage()).toBe('5');
    expect(askedPages()).toEqual([5]);
  });

  it('keeps the page of a listing that does not filter by region', async () => {
    const { pickRegion, askedPages } = openOnSavedPage(5, {
      selected: region('cortex'),
      requireBrainRegion: false,
    });
    await waitFor(() => expect(askedPages()).toEqual([5]));

    await pickRegion('thalamus');

    expect(await findCurrentPage()).toBe('5');
    expect(askedPages()).toEqual([5]);
  });
});
