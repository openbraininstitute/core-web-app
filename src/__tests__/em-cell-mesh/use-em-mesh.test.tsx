import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useEmMesh } from '@/features/entities/em-cell-mesh/viewer/use-em-mesh';

import type { IEmMeshTarget } from '@/features/entities/em-cell-mesh/viewer/engine/types';

const h = vi.hoisted(() => ({ load: vi.fn() }));

vi.mock('@/features/entities/em-cell-mesh/viewer/engine/load', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/entities/em-cell-mesh/viewer/engine/load')>()),
  loadEmMesh: h.load,
}));

vi.mock('@/api/entitycore/queries/assets', () => ({
  buildAssetDownloadRequest: async () => ({ url: 'https://entitycore.test/glb', headers: {} }),
}));

const SOURCE = { entityId: 'cell', asset: { id: 'glb', size: 8e6 }, ctx: null };

function makeViewer() {
  const rebuild = new Set<() => void>();
  const viewer: IEmMeshTarget = {
    setStandIn: vi.fn(),
    setFull: vi.fn(),
    clear: vi.fn(),
    seen: async () => {},
    onContextChange: () => () => {},
    onRebuildNeeded: (listener) => {
      rebuild.add(listener);
      return () => rebuild.delete(listener);
    },
  };
  return { viewer, loseFullMesh: () => rebuild.forEach((listener) => void listener()) };
}

beforeEach(() => {
  h.load.mockReset().mockReturnValue(new Promise(() => {}));
});

describe('useEmMesh', () => {
  it('stops loading the full mesh into the viewer made after a second lost context, until asked', async () => {
    let made = makeViewer();
    const { result, rerender } = renderHook(({ viewer }) => useEmMesh(viewer, SOURCE, 1000), {
      initialProps: { viewer: made.viewer },
    });
    await waitFor(() => expect(h.load).toHaveBeenCalledTimes(1));

    const remount = async () => {
      const next = makeViewer();
      await act(async () => {
        made.loseFullMesh();
        rerender({ viewer: next.viewer });
      });
      made = next;
    };

    await remount();
    await waitFor(() => expect(h.load).toHaveBeenCalledTimes(2));
    expect(result.current.fullDropped).toBe(false);

    await remount();
    expect(result.current.fullDropped).toBe(true);
    await act(async () => {});
    expect(h.load).toHaveBeenCalledTimes(2);

    act(() => result.current.loadAgain());
    await waitFor(() => expect(h.load).toHaveBeenCalledTimes(3));
    expect(result.current.fullDropped).toBe(false);
  });
});
