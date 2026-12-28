import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { isEqual } from 'es-toolkit';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReactNode } from 'react';
import type { resolveEntityCount } from '@/ui/segments/explore/browse-link-helpers';

type TCountRequest = Parameters<typeof resolveEntityCount>[0];

const mocks = vi.hoisted(() => ({ count: vi.fn(async (_request: unknown) => 3) }));

vi.mock('@bprogress/next', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/components/notification', () => ({ useAppNotification: () => ({ error: vi.fn() }) }));
vi.mock('@/features/feature-flags', async (original) => ({
  ...(await original<object>()),
  useFlags: () => defaultFlags,
}));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));
vi.mock('@/ui/segments/explore/browse-link-helpers', async (original) => ({
  ...(await original<object>()),
  resolveEntityCount: mocks.count,
}));

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { defaultFlags } from '@/features/feature-flags/config';
import { isAllCounted } from '@/features/region-world/helpers';
import { useRegionData } from '@/features/region-world/hooks/use-region-data';
import { useRegionStarts } from '@/features/region-world/hooks/use-region-starts';

const place = { regionId: 'thalamus', hierarchyId: 'mouse' };
const requests = () => mocks.count.mock.calls.map(([request]) => request as TCountRequest);

function withClient() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

function Starts() {
  const { starts } = useRegionStarts(place);
  return <p>{starts.every(({ isReady, isCounting }) => isReady && !isCounting) && 'ready'}</p>;
}

function RegionPage() {
  return isAllCounted(useRegionData(place)) && <Starts />;
}

describe('the counts of a region page', () => {
  beforeEach(() => {
    mocks.count.mockReset().mockResolvedValue(3);
  });

  it('are asked only once each', async () => {
    const { result } = renderHook(
      () => ({ groups: useRegionData(place), ...useRegionStarts(place) }),
      { wrapper: withClient() }
    );
    await waitFor(() => expect(result.current.starts.every(({ isReady }) => isReady)).toBe(true));

    const repeated = requests().filter(
      (one, at, all) =>
        all.findIndex(
          (other) =>
            other.entity?.api.query.list === one.entity?.api.query.list &&
            isEqual(other.query.filters, one.query.filters)
        ) !== at
    );
    expect(repeated.map(({ extendedType }) => extendedType)).toEqual([]);
  });

  it('tell which of the inputs of a workflow is missing', async () => {
    const { Memodel, EmSynapseMappingCampaign } = ExtendedEntitiesTypeDict;
    mocks.count.mockImplementation(async (request) =>
      (request as TCountRequest).extendedType === Memodel ? 0 : 3
    );
    const { result } = renderHook(() => useRegionStarts(place), { wrapper: withClient() });
    const circuit = () =>
      result.current.starts.find(
        ({ start }) => start.workflow.targetType === EmSynapseMappingCampaign
      );
    await waitFor(() => expect(circuit()?.isCounting).toBe(false));

    expect(circuit()?.isReady).toBe(false);
    expect(circuit()?.missing.map(({ type }) => type)).toEqual([Memodel]);
  });

  it('do not go round in circles when one of them fails', async () => {
    const { EMCellMesh } = ExtendedEntitiesTypeDict;
    mocks.count.mockImplementation(async (request) => {
      if ((request as TCountRequest).extendedType === EMCellMesh) throw new Error('down');
      return 3;
    });
    const meshRequests = () => requests().filter(({ extendedType }) => extendedType === EMCellMesh);
    render(<RegionPage />, { wrapper: withClient() });

    await screen.findByText('ready');
    await act(() => new Promise((done) => setTimeout(done, 100)));

    expect(screen.getByText('ready')).toBeInTheDocument();
    expect(meshRequests()).toHaveLength(2);
  });
});
