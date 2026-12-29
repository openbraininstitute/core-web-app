import { describe, expect, it, vi } from 'vitest';

import { type IBrainSource, showBrain } from '@/features/brain-atlas-viewer/load/show-brain';

import type { IPlacedSurface, IRegionNode, IShownPart } from '@/features/brain-atlas-viewer/types';

const region = (id: string, children: IRegionNode[] = []): IRegionNode => ({
  id,
  name: id,
  acronym: id,
  color: `#${id}`,
  annotation: 1,
  children,
});

const TIP = region('tip');
const LEFT = region('left', [TIP, region('base')]);
const ROOT = region('root', [LEFT, region('right')]);
const WHOLE = [LEFT, region('right')];

function setup(changes: Partial<IBrainSource> = {}) {
  const calls: string[] = [];
  let hasShell = false;
  let partIds: string[] = [];
  const view = {
    get hasShell() {
      return hasShell;
    },
    get partIds() {
      return partIds;
    },
    setShell: ({ name, isArriving }: { name: string; isArriving: boolean }) => {
      hasShell = true;
      calls.push(`shell ${name} ${isArriving ? 'arriving' : 'still'}`);
    },
    startRegion: () => void calls.push('start'),
    showParts: (shown: IShownPart[]) => {
      partIds = shown.map(({ part }) => part.id);
      calls.push(`parts ${partIds.join()}`);
    },
    focusRegion: (isWhole: boolean) => void calls.push(`focus ${isWhole ? 'whole' : 'region'}`),
    settleRegion: ({ cells }: { cells: unknown }) =>
      void calls.push(`settle ${cells ? 'cells' : 'no cells'}`),
  };
  const source: IBrainSource = {
    whole: null,
    isReady: () => false,
    measures: async () =>
      new Map(
        ['root', 'left', 'right', 'tip', 'base'].map((id) => [id, { bytes: 2000, volume: 1 }])
      ),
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
  it('shows the whole brain, then all its parts together, then settles', async () => {
    const { calls, show, onShown, onArrived } = setup();
    await show(ROOT);
    expect(calls).toEqual([
      'shell root arriving',
      'parts tip,base,right',
      'focus whole',
      'settle no cells',
    ]);
    expect(onShown).toHaveBeenCalled();
    expect(onArrived).toHaveBeenCalledOnce();
  });

  it('shows a brain that comes in one file at once, without asking for its sizes', async () => {
    const measures = vi.fn();
    const { calls, show } = setup({ whole: WHOLE, measures });
    await show(ROOT);
    expect(calls).toEqual([
      'shell root arriving',
      'parts left,right',
      'focus whole',
      'settle no cells',
    ]);
    expect(measures).not.toHaveBeenCalled();
  });

  it('shows a brain already loaded without its arrival', async () => {
    const { calls, show } = setup({ isReady: () => true });
    await show(ROOT);
    expect(calls[0]).toBe('shell root still');
  });

  it('goes to a chosen region with the part at hand, then shows its finer parts', async () => {
    const { calls, show } = setup({ whole: WHOLE });
    await show(ROOT);
    calls.length = 0;
    await show(LEFT);
    expect(calls).toEqual([
      'start',
      'parts left',
      'focus region',
      'parts tip,base',
      'focus region',
      'settle no cells',
    ]);
  });

  it('stands the part around a region in for it until its own shape is there', async () => {
    const { calls, show } = setup({ whole: WHOLE });
    await show(ROOT);
    calls.length = 0;
    await show(TIP);
    expect(calls).toEqual([
      'start',
      'parts left',
      'focus region',
      'parts tip',
      'focus region',
      'settle no cells',
    ]);
  });

  it('asks for nothing more when a region without parts is already shown', async () => {
    const measures = vi.fn();
    const { calls, show } = setup({ whole: [TIP], measures });
    await show(TIP);
    expect(calls).toEqual(['shell root arriving', 'parts tip', 'focus region', 'settle no cells']);
    expect(measures).not.toHaveBeenCalled();
  });

  it('shows the other parts when one fails, and tells which', async () => {
    const failure = new Error('gone');
    const { calls, show, onMeshError } = setup({
      surface: async (id) => {
        if (id === 'tip') throw failure;
        return { placement: {} } as IPlacedSurface;
      },
    });
    await show(ROOT);
    expect(calls).toContain('parts base,right');
    expect(onMeshError).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ id: 'tip' }),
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
