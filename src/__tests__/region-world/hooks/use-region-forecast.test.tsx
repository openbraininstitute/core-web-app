import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { withNuqsTestingAdapter } from 'nuqs/adapters/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const counting = vi.hoisted(() => ({ resolve: vi.fn(async () => 7) }));

vi.mock('@/ui/segments/explore/browse-link-helpers', () => ({
  buildEntityCountQuery: (options: { extendedType: string; brainRegionId: string }) => ({
    query: options,
    queryKey: ['count', options.extendedType, options.brainRegionId],
  }),
  resolveEntityCount: counting.resolve,
}));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));
vi.mock('@/features/feature-flags', async (original) => ({
  ...(await original<object>()),
  useFlags: () => ({}),
}));

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { POINTED_FOR_MS } from '@/features/region-world/constants';
import { useRegionForecast } from '@/features/region-world/hooks/use-region-data';

import type { ReactNode } from 'react';

function point(regionId?: string) {
  const client = new QueryClient();
  const Url = withNuqsTestingAdapter();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Url>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </Url>
  );
  const view = renderHook(
    (props: { regionId?: string }) => useRegionForecast({ ...props, hierarchyId: 'mouse' }),
    { wrapper, initialProps: { regionId } }
  );
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  return { client, wait, ...view };
}

describe('useRegionForecast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    counting.resolve.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it("has the data menu's numbers ready for the region pointed at", async () => {
    const { client, wait } = point('thalamus');
    await wait(POINTED_FOR_MS);
    const key = ['count', ExtendedEntitiesTypeDict.CellMorphology, 'thalamus'];
    expect(client.getQueryData(key)).toBe(7);
  });

  it('asks nothing for a region the pointer only passes over', async () => {
    const { rerender, wait } = point('thalamus');
    await wait(POINTED_FOR_MS - 20);
    rerender({ regionId: undefined });
    await wait(1000);
    expect(counting.resolve).not.toHaveBeenCalled();
  });
});
