import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GpuError } from '@/features/entities/cell-morphology/morpho-viewer/engine/protocol';

import { neuron } from '../fixtures';

const h = vi.hoisted(() => ({ build: vi.fn(), releaseGpu: vi.fn() }));

vi.mock(
  '@/features/entities/cell-morphology/morpho-viewer/engine/pool',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/features/entities/cell-morphology/morpho-viewer/engine/pool')
    >()),
    defaultPoolSize: () => 1,
    MeshPool: class {
      size = 1;
      isDisposed = false;
      load = async () => ({ summary: { types: [{ type: 3, cableLength: 10 }] } });
      probeGpu = async () => 'test adapter';
      build = h.build;
      releaseGpu = h.releaseGpu;
      dispose = () => {};
    },
  })
);

const mesh = (defects: number) => ({ stats: { defects } });
const backends = () => h.build.mock.calls.map(([, options]) => options.backend);

async function build() {
  // The GPU stays off for the session once it fails: each test starts one of its own.
  vi.resetModules();
  const { buildTube } = await import('@/features/skeletonized-morphology-viewer/engine/tube');
  return buildTube(neuron(), [0, 0, 0], new AbortController().signal);
}

beforeEach(() => vi.resetAllMocks());

describe('buildTube', () => {
  it('builds on the GPU', async () => {
    h.build.mockResolvedValue(mesh(0));
    expect(await build()).toEqual(mesh(0));
    expect(backends()).toEqual(['gpu']);
  });

  it('builds again on the CPU where the GPU leaves open quads', async () => {
    h.build.mockResolvedValueOnce(mesh(3)).mockResolvedValueOnce(mesh(0));
    expect(await build()).toEqual(mesh(0));
    expect(backends()).toEqual(['gpu', 'cpu']);
  });

  it('builds again on the CPU where the GPU fails', async () => {
    h.build.mockRejectedValueOnce(new GpuError('lost')).mockResolvedValueOnce(mesh(0));
    expect(await build()).toEqual(mesh(0));
    expect(backends()).toEqual(['gpu', 'cpu']);
  });
});
