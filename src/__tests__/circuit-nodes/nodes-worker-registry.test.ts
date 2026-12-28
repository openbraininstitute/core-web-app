import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { nodesWorkerRegistry } from '@/features/circuit-nodes/hooks/nodes-worker-manager';
import { RemoteReadError } from '@/utils/h5/download';

import type { NodesOpenParams } from '@/features/circuit-nodes/hooks/nodes-worker-manager';
import type { NodeGeometry } from '@/features/circuit-nodes/types';

const h = vi.hoisted(() => ({
  open: vi.fn(),
  getPositions: vi.fn(),
  getRows: vi.fn(),
  getGeometry: vi.fn(),
  getColumn: vi.fn(),
  wrapped: [] as unknown[],
}));

vi.mock('comlink', () => ({
  wrap: (worker: unknown) => {
    h.wrapped.push(worker);
    return h;
  },
  proxy: (value: unknown) => value,
  releaseProxy: Symbol('releaseProxy'),
}));

const REQUEST = { url: 'https://nodes', headers: { Authorization: 'token' } };
const GEOMETRY: NodeGeometry = {
  count: 1,
  positions: Float32Array.of(1, 2, 3),
  orientations: null,
  morphologies: null,
};

class FakeWorker {
  static readonly made: FakeWorker[] = [];
  onerror: (() => void) | null = null;
  terminate = vi.fn();

  constructor() {
    FakeWorker.made.push(this);
  }
}

let keys: string[] = [];

function acquire(key: string): NodesOpenParams {
  const params = { populationKey: 'population', buildRequest: vi.fn(async () => REQUEST) };
  keys.push(key);
  nodesWorkerRegistry.acquire(key, params);
  return params;
}

const isNow = (key: string, status: string) =>
  vi.waitFor(() => expect(nodesWorkerRegistry.getState(key).status).toBe(status));

async function ready(key: string): Promise<NodesOpenParams> {
  const params = acquire(key);
  await isNow(key, 'ready');
  return params;
}

beforeEach(() => {
  vi.stubGlobal('Worker', FakeWorker);
  h.open.mockResolvedValue({ rowCount: 1, columns: [] });
});

afterEach(async () => {
  vi.useFakeTimers();
  for (const key of keys) nodesWorkerRegistry.release(key);
  await vi.runAllTimersAsync();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  keys = [];
  FakeWorker.made.length = 0;
  h.wrapped.length = 0;
});

describe('the positions of a session', () => {
  it('can be asked for while the file is opening', async () => {
    h.open.mockReturnValue(new Promise(() => {}));
    h.getPositions.mockImplementation(async (onPart: (geometry: NodeGeometry) => void) =>
      onPart(GEOMETRY)
    );
    acquire('opening');
    expect(nodesWorkerRegistry.getState('opening').status).toBe('loading');
    const onPart = vi.fn();
    await nodesWorkerRegistry.getPositions('opening', onPart);
    expect(onPart).toHaveBeenCalledWith(GEOMETRY);
  });

  it('are refused where no session is open', async () => {
    await expect(nodesWorkerRegistry.getPositions('unknown', () => {})).rejects.toThrow(
      'not ready'
    );
  });
});

describe('a file read in parts', () => {
  it('has a new link asked for with the request of the session', async () => {
    const { buildRequest } = await ready('links');
    const [, , request] = h.open.mock.calls[0];
    expect(buildRequest).toHaveBeenCalledTimes(1);
    await expect(request()).resolves.toEqual(REQUEST);
    expect(buildRequest).toHaveBeenCalledTimes(2);
  });

  it('ends the session where it can no longer be read, until it is tried again', async () => {
    await ready('lost');
    const lost = new RemoteReadError(404, 'Asset fetch failed (404)');
    h.getRows.mockRejectedValueOnce(lost);
    await expect(
      nodesWorkerRegistry.getRows('lost', { start: 0, end: 1, columns: ['x'] })
    ).rejects.toBe(lost);
    expect(nodesWorkerRegistry.getState('lost')).toMatchObject({ status: 'error', error: lost });
    expect(FakeWorker.made[0].terminate).toHaveBeenCalled();

    nodesWorkerRegistry.retry('lost');
    await isNow('lost', 'ready');
    expect(FakeWorker.made).toHaveLength(2);
  });

  it('tells every call under way why the file can no longer be read', async () => {
    await ready('why');
    const lost = new RemoteReadError(404, 'Asset fetch failed (404)');
    h.getColumn.mockReturnValueOnce(new Promise(() => {}));
    h.getGeometry.mockRejectedValueOnce(lost);
    const column = nodesWorkerRegistry.getColumn('why', 'mtype');
    await expect(nodesWorkerRegistry.getGeometry('why')).rejects.toBe(lost);
    await expect(column).rejects.toBe(lost);
  });

  it('keeps the session through any other failure', async () => {
    await ready('kept');
    h.getRows.mockRejectedValueOnce(new Error('no such column'));
    await expect(
      nodesWorkerRegistry.getRows('kept', { start: 0, end: 1, columns: ['x'] })
    ).rejects.toThrow('no such column');
    expect(nodesWorkerRegistry.getState('kept').status).toBe('ready');
  });

  it('has no progress to show once its geometry is in', async () => {
    await ready('geometry');
    const [, onProgress] = h.open.mock.calls[0];
    h.getGeometry.mockImplementationOnce(async () => {
      onProgress({ received: 1, total: 2 });
      return GEOMETRY;
    });
    await expect(nodesWorkerRegistry.getGeometry('geometry')).resolves.toBe(GEOMETRY);
    expect(nodesWorkerRegistry.getState('geometry').progress).toBeNull();
  });
});

describe('a worker started ahead', () => {
  it('is one, and the next session takes it', async () => {
    nodesWorkerRegistry.prepareWorker();
    nodesWorkerRegistry.prepareWorker();
    expect(FakeWorker.made).toHaveLength(1);

    await ready('first');
    expect(h.wrapped).toEqual([FakeWorker.made[0]]);
    await ready('second');
    expect(FakeWorker.made).toHaveLength(2);
    expect(h.wrapped[1]).toBe(FakeWorker.made[1]);
  });

  it('is replaced where it could not start', async () => {
    nodesWorkerRegistry.prepareWorker();
    FakeWorker.made[0].onerror?.();
    await ready('after');
    expect(FakeWorker.made).toHaveLength(2);
    expect(h.wrapped).toEqual([FakeWorker.made[1]]);
  });
});
