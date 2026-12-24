import { describe, expect, it, vi } from 'vitest';

import { type IBrainSource, showBrain } from '@/features/brain-atlas-viewer/load/show-brain';

import type { IPlacedSurface, IRegionNode } from '@/features/brain-atlas-viewer/types';

const region = (id: string, children: IRegionNode[] = []): IRegionNode => ({
  id,
  name: id,
  acronym: id,
  color: `#${id}`,
  annotation: 1,
  children,
});

const LEFT = region('left');
const ROOT = region('root', [LEFT, region('right')]);

function setup(changes: Partial<IBrainSource> = {}) {
  const calls: string[] = [];
  let hasShell = false;
  const view = {
    get hasShell() {
      return hasShell;
    },
    setShell: (_surface: unknown, name: string, isArriving: boolean) => {
      hasShell = true;
      calls.push(`shell ${name} ${isArriving ? 'arriving' : 'still'}`);
    },
    startRegion: () => void calls.push('start'),
    addPart: ({ id }: { id: string }) => void calls.push(`part ${id}`),
    focusRegion: (isWhole: boolean) => void calls.push(`focus ${isWhole ? 'whole' : 'region'}`),
    settleRegion: ({ cells }: { cells: unknown }) =>
      void calls.push(`settle ${cells ? 'cells' : 'no cells'}`),
  };
  const source: IBrainSource = {
    isReady: () => false,
    measures: async () =>
      new Map(['root', 'left', 'right'].map((id) => [id, { bytes: 2000, volume: 1 }])),
    surface: async () => ({ placement: {} }) as IPlacedSurface,
    cells: async () => null,
    ...changes,
  };
  const controller = new AbortController();
  const callbacks = {
    onShown: vi.fn(),
    onArrived: vi.fn(),
    onMeshError: vi.fn(),
    onCellsError: vi.fn(),
  };
  const show = (shown: IRegionNode) =>
    showBrain(view, source, {
      root: ROOT,
      region: shown,
      budget: { parts: 10, bytes: 100_000 },
      signal: controller.signal,
      ...callbacks,
    });
  return { calls, show, controller, ...callbacks };
}

describe('showBrain', () => {
  it('shows the whole brain, then its parts, then settles', async () => {
    const { calls, show, onShown, onArrived } = setup();
    await show(ROOT);
    expect(calls).toEqual([
      'shell root arriving',
      'part left',
      'part right',
      'focus whole',
      'settle no cells',
    ]);
    expect(onShown).toHaveBeenCalled();
    expect(onArrived).toHaveBeenCalledOnce();
  });

  it('shows a brain already loaded without its arrival', async () => {
    const { calls, show } = setup({ isReady: () => true });
    await show(ROOT);
    expect(calls[0]).toBe('shell root still');
  });

  it('keeps the brain when another region is chosen', async () => {
    const { calls, show } = setup();
    await show(ROOT);
    calls.length = 0;
    await show(LEFT);
    expect(calls).toEqual(['start', 'part left', 'focus region', 'settle no cells']);
  });

  it('shows the other parts when one fails, and tells which', async () => {
    const failure = new Error('gone');
    const { calls, show, onMeshError } = setup({
      surface: async (id) => {
        if (id === 'left') throw failure;
        return { placement: {} } as IPlacedSurface;
      },
    });
    await show(ROOT);
    expect(calls).toContain('part right');
    expect(onMeshError).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ id: 'left' }),
      failure
    );
  });

  it('settles without the cells when they fail', async () => {
    const { calls, show, onCellsError } = setup({
      cells: async () => {
        throw new Error('offline');
      },
    });
    await show(ROOT);
    expect(calls.at(-1)).toBe('settle no cells');
    expect(onCellsError).toHaveBeenCalledOnce();
  });

  it('stops waiting when the whole brain cannot be loaded', async () => {
    const { calls, show, onShown, onArrived, onMeshError } = setup({
      surface: async () => {
        throw new Error('offline');
      },
    });
    await show(ROOT);
    expect(calls).toEqual([]);
    expect(onMeshError).toHaveBeenCalledOnce();
    expect(onShown).toHaveBeenCalledOnce();
    expect(onArrived).toHaveBeenCalledOnce();
  });

  it('draws nothing more once it is aborted', async () => {
    const { calls, show, controller, onMeshError } = setup({
      surface: async (id) => {
        if (id !== 'root') controller.abort();
        return { placement: {} } as IPlacedSurface;
      },
    });
    await show(ROOT);
    expect(calls).toEqual(['shell root arriving']);
    expect(onMeshError).not.toHaveBeenCalled();
  });
});
