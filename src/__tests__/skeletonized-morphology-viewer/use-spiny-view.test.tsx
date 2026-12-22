import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { useSpinyViewLoad } from '@/features/skeletonized-morphology-viewer/use-spiny-view';
import { keyBuilderSkeletonizedMorphology } from '@/ui/use-query-keys/skeletonized-morphology';

import { morphology, READY } from './fixtures';

import type { SpinyMorphologyViewer } from '@/features/skeletonized-morphology-viewer/engine/spiny-viewer';
import type { TReadyPack } from '@/features/skeletonized-morphology-viewer/types';

vi.mock('next/navigation', () => ({
  useParams: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));

vi.mock(
  '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack')
    >()),
    buildSpinyMorphologyPackRequest: async () => ({ url: 'https://pack.test', headers: {} }),
  })
);

vi.mock('@/features/viewer-3d/load/worker-handle', () => ({
  wrapWorker: vi.fn(),
  keepWorker: () => ({ call: () => Promise.reject(new Error('HTTP 409')) }),
}));

vi.mock('@/features/skeletonized-morphology-viewer/engine/tube', () => ({
  buildTube: () => new Promise(() => {}),
}));

it('asks for the pack status again when the spines cannot be read', async () => {
  const client = new QueryClient();
  const queryKey = keyBuilderSkeletonizedMorphology.packStatus({
    morphologyId: 'm1',
    virtualLabId: 'lab',
    projectId: 'project',
  });
  client.setQueryData(queryKey, READY);
  const viewer = { setMorphology: vi.fn() } as unknown as SpinyMorphologyViewer;
  const shown = morphology();
  const { result } = renderHook(() => useSpinyViewLoad(viewer, 'm1', shown, READY as TReadyPack), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });

  await waitFor(() => expect(result.current.view).toBe('failed'));
  expect(client.getQueryState(queryKey)?.isInvalidated).toBe(true);
});
