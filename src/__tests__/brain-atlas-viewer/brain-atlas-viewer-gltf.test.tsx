import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const root = { id: 'root', name: 'root', acronym: 'root', color: '#fff', children: [] };

vi.mock('@/features/brain-atlas-viewer/hooks/use-brain-view', () => ({
  useBrainView: () => ({
    isUnavailable: false,
    hovered: null,
    isTravelling: false,
    isCameraMoved: false,
    actions: {},
  }),
}));
vi.mock('@/features/brain-atlas-viewer/hooks/use-region-values', () => ({
  useRegionValues: () => ({ regions: [], values: null }),
}));
vi.mock('@/features/region-world/hooks/use-region-data', () => ({ useRegionForecast: vi.fn() }));
vi.mock('@/features/brain-region-hierarchy/context', () => ({
  useBrainRegionRootHierarchyQuery: () => ({
    loading: false,
    result: { root, options: [], workspaceHierarchyId: 'human' },
  }),
}));
vi.mock('@/features/brain-region-hierarchy/hooks', () => ({
  useWorkspaceHierarchyRegistry: () => ({ selectedBrainRegion: root, changeBrainRegion: vi.fn() }),
}));
vi.mock('@/features/brain-region-hierarchy/hooks/use-brain-region-species', () => ({
  useHierarchyRuntimeMetadataQuery: () => ({ runtimeHierarchyById: new Map() }),
}));

import { BrainAtlasViewerGltf } from '@/features/brain-atlas-viewer/brain-atlas-viewer-gltf';
import { BRAIN_LOOK_KEY, BrainLook } from '@/features/brain-atlas-viewer/constants';

const show = (isWorldOpen: boolean) =>
  render(<BrainAtlasViewerGltf isWorldOpen={isWorldOpen} onLoading={vi.fn()} />);

describe('BrainAtlasViewerGltf', () => {
  afterEach(() => window.localStorage.removeItem(BRAIN_LOOK_KEY));

  it.each([false, true])('offers every control when a region is open: %s', (isWorldOpen) => {
    show(isWorldOpen);
    for (const control of ['brain-background-menu', 'brain-view-menu', 'brain-actions']) {
      expect(screen.getByTestId(control)).toBeVisible();
    }
  });

  it('changes the style while a region is open', () => {
    show(true);
    fireEvent.click(screen.getByTestId('brain-view-menu'));
    fireEvent.click(screen.getByTestId(`brain-look-${BrainLook.Print}`));
    expect(screen.getByRole('button', { name: 'View: Print', hidden: true })).toBeInTheDocument();
  });
});
