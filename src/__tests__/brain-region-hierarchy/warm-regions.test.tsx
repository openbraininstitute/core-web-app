import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { useWarmRegions } from '@/features/brain-region-hierarchy/hooks/use-warm-regions';
import { makeQueryClient } from '@/query-provider/query-client';
import { keyBuilderAtlas, keyBuilderHierarchy } from '@/ui/use-query-keys/atlas';

import type { PropsWithChildren } from 'react';

const api = vi.hoisted(() => ({
  hierarchies: vi.fn(async () => ({ data: ['mouse'] })),
  atlases: vi.fn(async () => ({ data: ['mouse atlas'] })),
  preference: vi.fn(async () => ({ data: { preference: null } })),
}));

vi.mock('@/api/entitycore/queries/general/brain-region', () => ({
  getBrainRegionHierarchiesWithSpecies: api.hierarchies,
}));
vi.mock('@/api/entitycore/queries/general/brain-atlas', () => ({ getBrainAtlases: api.atlases }));
vi.mock('@/api/virtual-lab-svc/queries/user', () => ({
  getWorkspaceHierarchySpeciesPreference: api.preference,
}));

it('asks once for what a data page needs first, under the keys its hooks read', async () => {
  const queryClient = makeQueryClient();
  const { result } = renderHook(() => useWarmRegions(), {
    wrapper: ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });

  result.current();
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  result.current();

  expect(queryClient.getQueryData(keyBuilderHierarchy.hierarchies())).toEqual({ data: ['mouse'] });
  expect(queryClient.getQueryData(keyBuilderAtlas.all())).toEqual({ data: ['mouse atlas'] });
  expect(queryClient.getQueryData(keyBuilderHierarchy.hierarchyPreference())).toEqual({
    data: { preference: null },
  });
  expect(
    [api.hierarchies, api.atlases, api.preference].map((ask) => ask.mock.calls.length)
  ).toEqual([1, 1, 1]);
});
