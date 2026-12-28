import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const world = vi.hoisted(() => ({ isOpen: false }));
vi.mock('@/features/brain-atlas-viewer/hooks/use-region-world', () => ({
  useRegionWorld: () => world,
}));

import { menuWidthAt, useDataMenu } from '@/ui/segments/explore/use-data-menu';

const show = () => {
  const view = renderHook((props) => useDataMenu(props), {
    initialProps: { isAtlasShowing: true },
  });
  const openRegion = (isOpen: boolean) => {
    world.isOpen = isOpen;
    view.rerender({ isAtlasShowing: true });
  };
  return { ...view, openRegion };
};

describe('menuWidthAt', () => {
  it('follows the drag between its limits, then shuts under half', () => {
    expect(menuWidthAt(424)).toBe(400);
    expect(menuWidthAt(900)).toBe(480);
    expect(menuWidthAt(200)).toBe(336);
    expect(menuWidthAt(180)).toBeNull();
  });
});

describe('useDataMenu', () => {
  beforeEach(() => {
    world.isOpen = false;
  });

  it('shuts by a drag and opens again as wide as before', () => {
    const { result } = show();
    act(() => result.current.onDrag(424));
    act(() => result.current.onDragChange(true));
    act(() => result.current.onDrag(300));
    act(() => result.current.onDrag(100));
    act(() => result.current.onDragChange(false));
    expect(result.current).toMatchObject({ isShut: true, columns: '42px 1fr' });
    act(() => result.current.open());
    expect(result.current).toMatchObject({ isShut: false, columns: '400px 1fr' });
  });

  it('makes room for a region page, and comes back after it', () => {
    const { result, openRegion } = show();
    openRegion(true);
    expect(result.current.isShut).toBe(true);
    act(() => result.current.open());
    expect(result.current.isShut).toBe(false);
    openRegion(false);
    openRegion(true);
    expect(result.current.isShut).toBe(true);
    openRegion(false);
    expect(result.current.isShut).toBe(false);
  });

  it('stays shut after a region page if it was shut before', () => {
    const { result, openRegion } = show();
    act(() => result.current.onDrag(100));
    openRegion(true);
    openRegion(false);
    expect(result.current.isShut).toBe(true);
  });
});
