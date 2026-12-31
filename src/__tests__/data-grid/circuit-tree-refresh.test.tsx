import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import {
  CIRCUIT_VIEW_PARAM,
  createCircuitDataSource,
} from '@/features/data-grid/bindings/circuit/data-source';
import { circuitSchema } from '@/features/data-grid/bindings/entitycore/schemas/circuit';
import { gridQueryKey, invalidateEntityListings } from '@/features/data-grid/listing-queries';
import { makeQueryClient } from '@/query-provider/query-client';
import { CircuitRepresentationView } from '@/ui/segments/explore/circuit/helpers';
import { useFullRawHierarchy } from '@/ui/segments/explore/circuit/use-hierarchy';

import type { QueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type { IGridPage } from '@/features/data-grid/core';

const server = vi.hoisted(() => ({
  ids: [] as string[],
  getCircuitHierarchyByDerivation: vi.fn(),
  getCircuits: vi.fn(),
}));

vi.mock('@/api/entitycore/queries/model/circuit', () => ({
  getCircuit: vi.fn(),
  getCircuits: server.getCircuits,
  getCircuitHierarchyByDerivation: server.getCircuitHierarchyByDerivation,
}));

vi.mock('@/ui/hooks/use-workspace', () => {
  const workspace = { virtualLabId: 'vl', projectId: 'pr' };
  return { useWorkspace: () => workspace };
});

const WORKSPACE = { virtualLabId: 'vl', projectId: 'pr' };
const LISTING = gridQueryKey(ExtendedEntitiesTypeDict.Circuit, 'listing');

function openListing(client: QueryClient) {
  const source = createCircuitDataSource({
    schema: circuitSchema,
    workspace: WORKSPACE,
    queryClient: client,
  });
  return client.fetchQuery({
    queryKey: LISTING,
    queryFn: () =>
      source.fetch({
        page: 1,
        pageSize: 20,
        sort: [],
        filters: {},
        params: { [CIRCUIT_VIEW_PARAM]: CircuitRepresentationView.Hierarchy },
      }),
  });
}

function listedIds(client: QueryClient) {
  return client.getQueryData<IGridPage<ICircuit>>(LISTING)?.rows.map(({ id }) => id);
}

function openRelatedCircuits(client: QueryClient) {
  return renderHook(() => useFullRawHierarchy({ view: CircuitRepresentationView.Hierarchy }), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

describe('circuit tree after a circuit is created', () => {
  beforeEach(() => {
    server.ids = ['A'];
    server.getCircuitHierarchyByDerivation.mockReset().mockImplementation(async () => ({
      data: server.ids.map((id) => ({ id, name: id, children: [] })),
    }));
    server.getCircuits
      .mockReset()
      .mockImplementation(async ({ filters }: { filters: { id__in?: string[] } }) => {
        const ids = server.ids.filter((id) => filters.id__in?.includes(id) ?? true);
        return {
          data: ids.map((id) => ({ id, name: id })),
          pagination: { page: 1, page_size: 20, total_items: ids.length },
        };
      });
  });

  it('lists the new circuit', async () => {
    const client = makeQueryClient();
    await openListing(client);
    expect(listedIds(client)).toEqual(['A']);

    server.ids = ['A', 'B'];
    await invalidateEntityListings(client, ExtendedEntitiesTypeDict.Circuit);

    expect(listedIds(client)).toEqual(['A', 'B']);
    expect(server.getCircuitHierarchyByDerivation).toHaveBeenCalledTimes(2);
  });

  it('keeps the cached tree when another type changes', async () => {
    const client = makeQueryClient();
    await openListing(client);

    await invalidateEntityListings(client, ExtendedEntitiesTypeDict.CellMorphology);
    client.removeQueries({ queryKey: LISTING });
    await openListing(client);

    expect(server.getCircuitHierarchyByDerivation).toHaveBeenCalledTimes(1);
  });

  it('gives the new circuit to the related circuits the next time they open', async () => {
    const client = makeQueryClient();
    const first = openRelatedCircuits(client);
    await waitFor(() => expect(first.result.current.circuitHierarchy?.data).toHaveLength(1));
    first.unmount();
    const requests = server.getCircuits.mock.calls.length;

    server.ids = ['A', 'B'];
    await invalidateEntityListings(client, ExtendedEntitiesTypeDict.Circuit);
    expect(server.getCircuitHierarchyByDerivation).toHaveBeenCalledTimes(1);
    expect(server.getCircuits).toHaveBeenCalledTimes(requests);

    const second = openRelatedCircuits(client);
    await waitFor(() =>
      expect(second.result.current.circuitHierarchy?.data.map(({ id }) => id)).toEqual(['A', 'B'])
    );
  });
});
