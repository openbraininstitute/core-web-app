import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  token: 'first' as string | undefined,
  canDraw: true,
  showBrain: vi.fn(async () => {}),
  createBrainSource: vi.fn((options: { getAccessToken: () => string }) => options),
}));

vi.mock('@/features/brain-atlas-viewer/engine/brain-view', () => ({
  BrainView: class {
    hasShell = false;

    constructor() {
      if (!mocks.canDraw) throw new Error('no WebGL');
    }

    setWorld() {}

    setSpin() {}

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

const root = {
  id: 'root',
  name: 'Whole brain',
  acronym: 'root',
  annotation_value: 1,
  color_hex_triplet: 'ffffff',
  children: [],
} as unknown as IBrainRegionHierarchy;

function show(onLoading = vi.fn()) {
  const client = new QueryClient();
  const containerRef = { current: document.createElement('div') };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return {
    onLoading,
    ...renderHook(
      () =>
        useBrainView({
          containerRef,
          origin: { atlasId: 'atlas' },
          root,
          detail: DetailLevel.Preview,
          onLoading,
        }),
      { wrapper }
    ),
  };
}

afterEach(() => {
  mocks.token = 'first';
  mocks.canDraw = true;
  vi.clearAllMocks();
});

describe('useBrainView', () => {
  it('keeps the brain as it is when the access token is renewed, and uses the new token', async () => {
    const { rerender } = show();
    await waitFor(() => expect(mocks.showBrain).toHaveBeenCalledTimes(1));

    mocks.token = 'second';
    rerender();

    expect(mocks.showBrain).toHaveBeenCalledTimes(1);
    expect(mocks.createBrainSource.mock.calls[0][0].getAccessToken()).toBe('second');
  });

  it('stops loading and says so in a browser that cannot draw', async () => {
    mocks.canDraw = false;
    const { result, onLoading } = show();

    await waitFor(() => expect(result.current.isUnavailable).toBe(true));
    expect(onLoading).toHaveBeenLastCalledWith(false);
    expect(mocks.showBrain).not.toHaveBeenCalled();
  });
});
