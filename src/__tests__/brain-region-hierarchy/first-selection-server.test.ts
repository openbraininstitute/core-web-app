import { beforeEach, describe, expect, it, vi } from 'vitest';

import { savedSelectionQuery } from '@/features/brain-region-hierarchy/queries';
import { getFirstSelection } from '@/features/brain-region-hierarchy/server';
import { SpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';
import { makeQueryClient } from '@/query-provider/query-client';

import type { QueryClient } from '@tanstack/react-query';

const { All, Focused } = SpeciesSelectionMode;

const server = vi.hoisted(() => ({
  queryClient: undefined as unknown as QueryClient,
  getPreference: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/query-provider/server', () => ({ getQueryClient: async () => server.queryClient }));
vi.mock('@/api/virtual-lab-svc/queries/user', () => ({
  getWorkspaceHierarchySpeciesPreference: server.getPreference,
}));

const answer = (preference: unknown) => ({ data: { preference } });
const cortex = answer({
  hierarchy_id: 'h-mouse',
  brain_region_id: 'br-cortex',
  species_selection_mode: Focused,
});

describe('getFirstSelection', () => {
  beforeEach(() => {
    server.queryClient = makeQueryClient();
    server.getPreference.mockReset();
  });

  it.each([
    [{ s: 'all' }, { mode: All, brainRegionId: null }],
    [
      { h_id: 'h-1', br_id: 'br-1' },
      { mode: Focused, brainRegionId: 'br-1' },
    ],
  ])('takes the address %o without a request', async (address, expected) => {
    expect(await getFirstSelection(Promise.resolve(address))).toEqual(expected);
    expect(server.getPreference).not.toHaveBeenCalled();
  });

  it.each([
    [cortex, { mode: Focused, brainRegionId: 'br-cortex' }],
    [answer(null), { mode: All, brainRegionId: null }],
    [null, { mode: All, brainRegionId: null }],
  ])('takes the saved choice %o when the address has none', async (saved, expected) => {
    server.getPreference.mockResolvedValue(saved);

    expect(await getFirstSelection(Promise.resolve({}))).toEqual(expected);
  });

  it('shares the request of the layout', async () => {
    server.getPreference.mockResolvedValue(cortex);

    await Promise.all([
      server.queryClient.prefetchQuery(savedSelectionQuery()),
      getFirstSelection(Promise.resolve({})),
    ]);

    expect(server.getPreference).toHaveBeenCalledOnce();
  });
});
