import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { hydrateRoot } from 'react-dom/client';
import { prerender } from 'react-dom/static.browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { DATA_LISTING_PROPS } from '@/constants';
import { speciesSelectionModeAtom } from '@/features/brain-region-hierarchy/context';
import { SpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';
import {
  dataListingKey,
  firstRowsQuery,
} from '@/features/data-grid/bindings/entitycore/first-rows';
import { getEntityGridDefinition } from '@/features/data-grid/bindings/entitycore/registry';
import {
  DATA_BROWSE_ALLOWED_ENTITIES,
  DATA_BROWSE_LISTING_PROPS,
} from '@/features/views/listing/data-browse-entities';
import { DataListing } from '@/features/views/listing/data-listing';
import { useWarmFirstRows } from '@/features/views/listing/hooks/use-warm-first-rows';

import type { PropsWithChildren, ReactNode } from 'react';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { IListingSelection } from '@/features/data-grid/bindings/entitycore/types';

const { All, Focused } = SpeciesSelectionMode;
const WORKSPACE = { virtualLabId: 'vl', projectId: 'pr' };
const SAVED_VIEW = 'data-grid:202611091:state:data/cell_morphology/combined';

vi.mock('@/ui/hooks/use-workspace', () => ({ useWorkspace: () => WORKSPACE }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/data',
}));
vi.mock('@/features/brain-region-hierarchy/hooks', () => ({
  useWorkspaceHierarchyRegistry: () => ({ selectedBrainRegion: undefined }),
}));

const ROW = {
  id: 'm-1',
  type: 'cell_morphology',
  name: 'Purkinje cell 12',
  creation_date: '2026-10-01T23:30:00Z',
  update_date: '2026-10-01T23:30:00Z',
  authorized_public: true,
  authorized_project_id: 'pr',
  assets: [],
  contributions: [],
};

const ALL: IListingSelection = { mode: All };
const FOCUSED: IListingSelection = { mode: Focused, brainRegionId: 'br-1' };

function listing(
  dataType: TExtendedEntitiesTypeDict,
  selection: IListingSelection,
  rows: unknown[] = []
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 60_000, retry: false } },
  });
  const query = firstRowsQuery({ dataType, ...WORKSPACE }, selection);
  if (!query) throw new Error(`no first rows for ${dataType}`);
  queryClient.setQueryData(query.queryKey, { rows, total: rows.length });
  const store = createStore();
  store.set(speciesSelectionModeAtom, selection.mode);
  const address = selection.mode === All ? '?s=all' : `?h_id=h-1&br_id=${selection.brainRegionId}`;
  const page = (
    <NuqsTestingAdapter searchParams={address}>
      <QueryClientProvider client={queryClient}>
        <Provider store={store}>
          <DataListing {...DATA_LISTING_PROPS} dataType={dataType} {...DATA_BROWSE_LISTING_PROPS} />
        </Provider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  );
  return { page, queryClient, query };
}

async function serverHtml(page: ReactNode) {
  const { prelude } = await prerender(page);
  return new Response(prelude).text();
}

function rowQueries(queryClient: QueryClient, dataType: TExtendedEntitiesTypeDict) {
  const queryKey = dataListingKey({ dataType, ...WORKSPACE });
  return queryClient
    .getQueryCache()
    .findAll({ queryKey })
    .filter(
      (query) => !query.queryKey.includes('facets') && !query.queryKey.includes('host-facets')
    );
}

const plainListings = DATA_BROWSE_ALLOWED_ENTITIES.filter(
  (dataType) => !getEntityGridDefinition(dataType)?.plugin
);

class NoIntersections {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => {}))
  );
  vi.stubGlobal('IntersectionObserver', NoIntersections);
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('the first rows of a Data listing', () => {
  it.each(
    plainListings.flatMap((dataType) => [[dataType, ALL] as const, [dataType, FOCUSED] as const])
  )('%s asks for them with the key of the server, %o', async (dataType, selection) => {
    const { page, queryClient, query } = listing(dataType, selection);
    render(page);

    await waitFor(() => expect(rowQueries(queryClient, dataType)).toHaveLength(1));
    const [asked] = rowQueries(queryClient, dataType);
    expect(asked.queryKey).toEqual(query.queryKey);
    expect(asked.getObserversCount()).toBe(1);
  });

  it('has none for a listing with a body of its own, or without the region it needs', () => {
    const circuit = { dataType: ExtendedEntitiesTypeDict.Circuit, ...WORKSPACE };
    const morphology = { dataType: ExtendedEntitiesTypeDict.CellMorphology, ...WORKSPACE };

    expect(firstRowsQuery(circuit, ALL)).toBeNull();
    expect(firstRowsQuery(morphology, { mode: Focused, brainRegionId: null })).toBeNull();
  });

  it.each([
    ALL,
    FOCUSED,
  ])('come with the page, and the grid draws them without asking again, %o', async (selection) => {
    const { CellMorphology } = ExtendedEntitiesTypeDict;
    const container = document.body.appendChild(document.createElement('div'));
    container.innerHTML = await serverHtml(listing(CellMorphology, selection, [ROW]).page);
    expect(screen.getByTestId('data-grid-result-count')).toHaveTextContent('1 results');

    const onRecoverableError = vi.fn();
    const { page, queryClient, query } = listing(CellMorphology, selection, [ROW]);
    const root = await act(async () => hydrateRoot(container, page, { onRecoverableError }));

    expect(await screen.findByTestId('data-grid-row-Purkinje cell 12')).toBeInTheDocument();
    expect(queryClient.getQueryState(query.queryKey)).toMatchObject({
      dataUpdateCount: 1,
      fetchStatus: 'idle',
    });
    expect(onRecoverableError).not.toHaveBeenCalled();
    await act(async () => root.unmount());
  });

  it('give way to the view this browser saved', async () => {
    const { CellMorphology } = ExtendedEntitiesTypeDict;
    const container = document.body.appendChild(document.createElement('div'));
    container.innerHTML = await serverHtml(listing(CellMorphology, ALL, [ROW]).page);
    sessionStorage.setItem(
      SAVED_VIEW,
      JSON.stringify({ filters: {}, sort: [], page: 1, pageSize: 30, freeTextSearch: 'basket' })
    );

    const onRecoverableError = vi.fn();
    const { page, queryClient } = listing(CellMorphology, ALL, [ROW]);
    const root = await act(async () => hydrateRoot(container, page, { onRecoverableError }));

    expect(container).not.toHaveTextContent('Purkinje cell 12');
    expect(
      rowQueries(queryClient, CellMorphology).map(({ queryKey }) => queryKey.at(-1))
    ).toContainEqual(expect.objectContaining({ freeTextSearch: 'basket' }));
    expect(onRecoverableError).not.toHaveBeenCalled();
    await act(async () => root.unmount());
  });
});

describe('useWarmFirstRows', () => {
  const savedView = { filters: {}, sort: [], page: 3, pageSize: 30, freeTextSearch: 'basket' };

  function warm(queryClient: QueryClient) {
    return renderHook(() => useWarmFirstRows(), {
      wrapper: ({ children }: PropsWithChildren) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    }).result.current;
  }

  it.each([
    [ALL, null],
    [FOCUSED, null],
    [FOCUSED, savedView],
  ])('asks with the key of the grid that opens next, %o %o', async (selection, saved) => {
    const { CellMorphology } = ExtendedEntitiesTypeDict;
    if (saved) sessionStorage.setItem(SAVED_VIEW, JSON.stringify(saved));
    const { page, queryClient } = listing(CellMorphology, selection);
    queryClient.clear();

    void warm(queryClient)(CellMorphology, selection);
    await waitFor(() => expect(rowQueries(queryClient, CellMorphology)).toHaveLength(1));
    const [asked] = rowQueries(queryClient, CellMorphology);
    render(page);
    await waitFor(() => expect(asked.getObserversCount()).toBe(1));

    expect(rowQueries(queryClient, CellMorphology)).toEqual([asked]);
    expect(asked.queryKey.at(-1)).toMatchObject(
      saved ? { page: 3, freeTextSearch: 'basket' } : { page: 1 }
    );
  });

  it('asks for nothing when the listing draws its own body', async () => {
    const queryClient = new QueryClient();
    await warm(queryClient)(ExtendedEntitiesTypeDict.Circuit, ALL);

    expect(queryClient.getQueryCache().getAll()).toEqual([]);
  });
});
