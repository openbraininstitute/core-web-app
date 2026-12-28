import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { Activity } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  count: vi.fn(async () => 0),
  start: { activity: 'build', workflow: { targetType: 'me_model' }, inputs: [] as object[] },
}));

vi.mock('@bprogress/next', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('@/components/notification', () => ({ useAppNotification: () => ({ error: vi.fn() }) }));
vi.mock('@/features/feature-flags', () => ({ useFlags: () => mocks }));
vi.mock('@/features/region-world/helpers', async (original) => ({
  ...(await original<object>()),
  listStarts: () => [mocks.start],
}));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));
vi.mock('@/ui/segments/explore/browse-link-helpers', async (original) => ({
  ...(await original<object>()),
  resolveEntityCount: mocks.count,
}));
vi.mock('@/ui/segments/workflows/config', () => ({
  WORKFLOW_WITHIN_REGION_SEARCH_PARAM: 'within',
  buildWorkflowStartingPageUrl: () => '/workflow',
  inferWorkflowStartingPageRemoteSchemaBased: async () => ({}),
}));

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { invalidateEntityListings } from '@/features/data-grid/listing-queries';
import { useRegionStarts } from '@/features/region-world/hooks/use-region-starts';

function Starts() {
  const { starts, start } = useRegionStarts({ regionId: 'thalamus', hierarchyId: 'mouse' });
  const [{ isStarting, isReady, start: first }] = starts;
  return (
    <button type="button" disabled={isStarting || !isReady} onClick={() => void start(first)}>
      start
    </button>
  );
}

function show(client = new QueryClient()) {
  const page = (mode: 'visible' | 'hidden') => (
    <QueryClientProvider client={client}>
      <Activity mode={mode}>
        <Starts />
      </Activity>
    </QueryClientProvider>
  );
  const { rerender } = render(page('visible'));
  return { client, turn: (mode: 'visible' | 'hidden') => rerender(page(mode)) };
}

const button = () => screen.getByRole('button', { hidden: true });

describe('useRegionStarts', () => {
  beforeEach(() => {
    mocks.push.mockClear();
    mocks.start.inputs = [];
  });

  it('can start again after the user comes back from the workflow', async () => {
    const { turn } = show();
    await act(async () => button().click());
    expect(mocks.push).toHaveBeenCalledWith('/workflow');
    expect(button()).toBeDisabled();

    turn('hidden');
    turn('visible');

    await waitFor(() => expect(button()).toBeEnabled());
  });

  it('counts the inputs again once one of that type is added', async () => {
    mocks.start.inputs = [{ type: ExtendedEntitiesTypeDict.CellMorphology }];
    const { client } = show();
    await waitFor(() => expect(mocks.count).toHaveBeenCalledOnce());
    expect(button()).toBeDisabled();

    mocks.count.mockResolvedValue(1);
    await act(() => invalidateEntityListings(client, ExtendedEntitiesTypeDict.CellMorphology));

    await waitFor(() => expect(button()).toBeEnabled());
  });
});
