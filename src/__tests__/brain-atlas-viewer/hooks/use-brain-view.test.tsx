import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  token: 'first' as string | undefined,
  canDraw: true,
  pointAt: vi.fn(),
  showWhole: vi.fn(),
  resetCamera: vi.fn(),
  options: null as IBrainViewOptions | null,
  showBrain: vi.fn(async () => {}),
  createBrainSource: vi.fn((options: { getAccessToken: () => string }) => options),
}));

vi.mock('@/features/brain-atlas-viewer/engine/brain-view', () => ({
  BrainView: class {
    hasShell = false;

    constructor(_container: HTMLElement, options: IBrainViewOptions) {
      if (!mocks.canDraw) throw new Error('no WebGL');
      mocks.options = options;
    }

    setWorld() {}

    setSpin() {}

    pointAt = mocks.pointAt;

    showWhole = mocks.showWhole;

    resetCamera = mocks.resetCamera;

    dispose() {}
  },
}));
vi.mock('@/features/brain-atlas-viewer/load/show-brain', () => ({ showBrain: mocks.showBrain }));
vi.mock('@/features/brain-atlas-viewer/load/source', () => ({
  createBrainSource: mocks.createBrainSource,
}));
vi.mock('@/features/brain-region-hierarchy/hooks/use-brain-region-species', () => {
  const metadata = { runtimeHierarchies: [], loading: false };
  return { useHierarchyRuntimeMetadataQuery: () => metadata };
});
vi.mock('@/hooks/useAccessToken', () => ({ useAccessToken: () => mocks.token }));
vi.mock('@/components/notification', () => {
  const notifier = { warning: vi.fn() };
  return { useAppNotification: () => notifier };
});

import { DetailLevel } from '@/features/brain-atlas-viewer/constants';
import { useBrainView } from '@/features/brain-atlas-viewer/hooks/use-brain-view';

import type { ReactNode } from 'react';
import type { IBrainRegionHierarchy } from '@/api/entitycore/types/entities/brain-region';
import type { IBrainViewOptions } from '@/features/brain-atlas-viewer/engine/brain-view';

const root = {
  id: 'root',
  name: 'Whole brain',
  acronym: 'root',
  annotation_value: 1,
  color_hex_triplet: 'ffffff',
  children: [
    {
      id: 'lobe',
      name: 'Lobe',
      acronym: 'L',
      annotation_value: 2,
      color_hex_triplet: 'ff0000',
      children: [
        {
          id: 'area',
          name: 'Area',
          acronym: 'A',
          annotation_value: 3,
          color_hex_triplet: '00ff00',
          children: [],
        },
      ],
    },
  ],
} as unknown as IBrainRegionHierarchy;

function show(onLoading = vi.fn(), pointedId: string | null = null) {
  const onEnter = vi.fn();
  const client = new QueryClient();
  const containerRef = { current: document.createElement('div') };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return {
    onEnter,
    onLoading,
    ...renderHook(
      (props: { pointedId: string | null }) =>
        useBrainView({
          containerRef,
          origin: { atlasId: 'atlas' },
          root,
          detail: DetailLevel.Preview,
          onEnter,
          onLoading,
          ...props,
        }),
      { wrapper, initialProps: { pointedId } }
    ),
  };
}

afterEach(() => {
  mocks.token = 'first';
  mocks.canDraw = true;
  mocks.options = null;
  vi.clearAllMocks();
});

describe('useBrainView', () => {
  it('keeps the brain as it is when the access token is renewed, and uses the new token', async () => {
    const { rerender } = show();
    await waitFor(() => expect(mocks.showBrain).toHaveBeenCalledTimes(1));

    mocks.token = 'second';
    rerender({ pointedId: null });

    expect(mocks.showBrain).toHaveBeenCalledTimes(1);
    expect(mocks.createBrainSource.mock.calls[0][0].getAccessToken()).toBe('second');
  });

  it('points at a region with everything inside it, and lets go of it again', async () => {
    const { rerender } = show(vi.fn(), 'lobe');
    await waitFor(() =>
      expect(mocks.pointAt).toHaveBeenLastCalledWith({
        part: expect.objectContaining({ id: 'lobe', name: 'Lobe' }),
        within: new Set(['lobe', 'area']),
      })
    );

    rerender({ pointedId: null });

    expect(mocks.pointAt).toHaveBeenLastCalledWith(null);
  });

  it('tells which region the mouse enters, and lets go of it when the brain goes away', async () => {
    const { onEnter, unmount } = show();
    await waitFor(() => expect(mocks.options).not.toBeNull());

    mocks.options?.onEnter({ id: 'area', name: 'Area', color: '#00ff00' });
    expect(onEnter).toHaveBeenLastCalledWith('area');

    unmount();
    expect(onEnter).toHaveBeenLastCalledWith(null);
  });

  it('recenters on the whole brain, not on the selected region', async () => {
    const { result } = show();
    await waitFor(() => expect(result.current.view).not.toBeNull());

    act(() => result.current.actions.recenter());

    expect(mocks.showWhole).toHaveBeenCalledOnce();
    expect(mocks.resetCamera).not.toHaveBeenCalled();
  });

  it('stops loading and says so in a browser that cannot draw', async () => {
    mocks.canDraw = false;
    const { result, onLoading } = show();

    await waitFor(() => expect(result.current.isUnavailable).toBe(true));
    expect(onLoading).toHaveBeenLastCalledWith(false);
    expect(mocks.showBrain).not.toHaveBeenCalled();
  });
});
