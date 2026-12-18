import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  usePackBuildSeconds,
  useSpinyPackStatus,
} from '@/features/skeletonized-morphology-viewer/hooks';

import type { TSpinyMorphologyPackStatus } from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack';

const h = vi.hoisted(() => ({
  answers: [] as (TSpinyMorphologyPackStatus | Error)[],
  request: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));

vi.mock(
  '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack')
    >()),
    requestSpinyMorphologyPack: h.request,
  })
);

const QUEUED: TSpinyMorphologyPackStatus = { state: 'building', queue_position: 2 };
const RUNNING: TSpinyMorphologyPackStatus = { state: 'building', queue_position: null };
const READY: TSpinyMorphologyPackStatus = {
  state: 'ready',
  size: 1234,
  sha256: 'ab12',
  parts: {} as Extract<TSpinyMorphologyPackStatus, { state: 'ready' }>['parts'],
};

let client: QueryClient;

function render(morphologyId: string) {
  return renderHook(
    () => ({
      status: useSpinyPackStatus(morphologyId),
      seconds: usePackBuildSeconds(morphologyId),
    }),
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    }
  );
}

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  client = new QueryClient();
  h.answers = [];
  h.request.mockImplementation(async () => {
    const answer = h.answers.shift() ?? READY;
    if (answer instanceof Error) throw answer;
    return answer;
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('useSpinyPackStatus and usePackBuildSeconds', () => {
  it('start the build time once the build runs, keep it through each poll, and drop it once the pack is ready', async () => {
    h.answers = [QUEUED, RUNNING, RUNNING, READY];
    const { result } = render('queued-then-ready');
    await waitFor(() => expect(result.current.status).toEqual(QUEUED));
    expect(result.current.seconds).toBeNull();

    await pass(2_000);
    await waitFor(() => expect(result.current.status).toEqual(RUNNING));
    expect(result.current.seconds).not.toBeNull();
    const started = Date.now() - (result.current.seconds ?? 0) * 1000;

    await pass(2_000);
    expect(h.request).toHaveBeenCalledTimes(3);
    expect(result.current.seconds).toBeGreaterThanOrEqual(2);
    expect(Date.now() - (result.current.seconds ?? 0) * 1000).toBeCloseTo(started, -3);

    await pass(2_000);
    await waitFor(() => expect(result.current.status).toEqual(READY));
    expect(result.current.seconds).toBeNull();

    await pass(10_000);
    expect(h.request).toHaveBeenCalledTimes(4);
  });

  it('keep the last status, its build time and the polling when a poll fails while the pack builds', async () => {
    h.answers = [RUNNING, new Error('502'), new Error('502'), RUNNING];
    const { result } = render('a-poll-fails');
    await waitFor(() => expect(result.current.status).toEqual(RUNNING));

    await pass(2_000);
    await pass(1_500);
    expect(h.request).toHaveBeenCalledTimes(3);
    expect(result.current.status).toEqual(RUNNING);
    expect(result.current.seconds).toBeGreaterThanOrEqual(3);

    await pass(2_000);
    expect(h.request).toHaveBeenCalledTimes(4);
    expect(result.current.status).toEqual(RUNNING);
  });
});
