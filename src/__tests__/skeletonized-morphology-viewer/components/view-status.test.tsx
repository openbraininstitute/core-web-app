import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { GpuContext } from '@/features/entities/em-cell-mesh/viewer/use-em-mesh';
import { viewerTheme } from '@/features/scan-config/components/color-by/contrast';
import { ViewStatus } from '@/features/skeletonized-morphology-viewer/components/view-status';
import { LoadState } from '@/features/skeletonized-morphology-viewer/helpers';

import type { EmMeshLoad, TGpuContext } from '@/features/entities/em-cell-mesh/viewer/use-em-mesh';

const READY = { view: LoadState.Ready, tube: LoadState.Ready };

const LOADING = {
  received: 0,
  total: 0,
  fullReady: false,
  refused: null,
  error: null,
  stopped: null,
  fullDropped: false,
  meshes: { standIn: null, full: null },
} as unknown as EmMeshLoad;

const show = (
  mesh: EmMeshLoad | null,
  { context = GpuContext.Drawn, meshMissing = false } = {} as {
    context?: TGpuContext;
    meshMissing?: boolean;
  }
) =>
  render(
    <ViewStatus
      context={context}
      load={READY}
      mesh={mesh}
      meshMissing={meshMissing}
      theme={viewerTheme(false)}
    />
  );

describe('ViewStatus', () => {
  it('warns of an EM mesh that crashed the page last time, and loads it only when asked', () => {
    const loadAgain = vi.fn();
    show({ ...LOADING, stopped: 'decode', loadAgain });

    expect(screen.queryByText('Loading the EM mesh…')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('The EM mesh may not fit in memory');
    fireEvent.click(screen.getByRole('button', { name: 'Load anyway' }));
    expect(loadAgain).toHaveBeenCalledOnce();
  });

  it('offers to load an EM mesh over the memory budget all the same', () => {
    const loadAnyway = vi.fn();
    const refused = { kind: 'over-budget', peakBytes: 3e9, allowedBytes: 1e9 } as const;
    show({ ...LOADING, refused, loadAnyway });

    expect(screen.getByRole('status')).toHaveTextContent('The EM mesh may not fit in memory');
    fireEvent.click(screen.getByRole('button', { name: 'Load anyway' }));
    expect(loadAnyway).toHaveBeenCalledOnce();
  });

  it('offers nothing for an EM mesh the browser cannot decode', () => {
    show({ ...LOADING, refused: { kind: 'too-large', triangles: 1e9 } });

    expect(screen.getByRole('status')).toHaveTextContent('The EM mesh could not be shown');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('tells a full EM mesh that failed over its coarse copy from one not shown at all', () => {
    const { unmount } = show({ ...LOADING, error: 'HTTP 502' });
    expect(screen.getByRole('status')).toHaveTextContent('The EM mesh could not be shown');
    unmount();

    const meshes = { standIn: {}, full: null } as EmMeshLoad['meshes'];
    show({ ...LOADING, error: 'HTTP 502', meshes });
    expect(screen.getByRole('status')).toHaveTextContent('The full EM mesh could not be loaded');
  });

  it('offers to load the full EM mesh that was let go of', () => {
    const loadAgain = vi.fn();
    show({ ...LOADING, fullDropped: true, loadAgain });

    fireEvent.click(screen.getByRole('button', { name: 'Load it' }));
    expect(loadAgain).toHaveBeenCalledOnce();
  });

  it('says that a lost context is being restored, and to reload once it is gone, with no EM mesh too', () => {
    const { unmount } = show(null, { context: GpuContext.Lost, meshMissing: true });
    expect(screen.getByRole('status')).toHaveTextContent('restoring');
    unmount();

    show(null, { context: GpuContext.Gone, meshMissing: true });
    expect(screen.queryByText(/restoring/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Reload the page' })).toBeInTheDocument();
  });
});
