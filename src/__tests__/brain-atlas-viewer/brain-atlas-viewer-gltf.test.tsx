import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const root = { id: 'root', name: 'root', acronym: 'root', color: '#fff', children: [] };
const area = { id: 'area', name: 'area', acronym: 'area', color: '#0f0', children: [] };

const mocks = vi.hoisted(() => ({
  view: vi.fn(),
  changeBrainRegion: vi.fn(),
  hierarchies: new Map<string, object>(),
}));

vi.mock('@/features/brain-atlas-viewer/hooks/use-brain-view', () => ({
  useBrainView: (options: object) => {
    mocks.view(options);
    return {
      isUnavailable: false,
      hovered: null,
      isTravelling: false,
      isCameraMoved: false,
      actions: {},
    };
  },
}));
vi.mock('@/features/brain-atlas-viewer/hooks/use-region-values', () => ({
  useRegionValues: () => ({ regions: [root, area], values: null }),
}));
vi.mock('@/features/region-world/hooks/use-region-data', () => ({ useRegionForecast: vi.fn() }));
vi.mock('@/features/brain-region-hierarchy/context', () => ({
  useBrainRegionRootHierarchyQuery: () => ({
    loading: false,
    result: {
      root,
      options: [{ value: area.id, data: area }],
      workspaceHierarchyId: 'human',
    },
  }),
}));
vi.mock('@/features/brain-region-hierarchy/hooks', () => ({
  useWorkspaceHierarchyRegistry: () => ({
    selectedBrainRegion: root,
    changeBrainRegion: mocks.changeBrainRegion,
  }),
}));
vi.mock('@/features/brain-region-hierarchy/hooks/use-brain-region-species', () => ({
  useHierarchyRuntimeMetadataQuery: () => ({ runtimeHierarchyById: mocks.hierarchies }),
}));

import { BrainAtlasViewerGltf } from '@/features/brain-atlas-viewer/brain-atlas-viewer-gltf';
import { BRAIN_LOOK_KEY, BrainLook } from '@/features/brain-atlas-viewer/constants';
import { SPECIES_TAXONOMY_IDS } from '@/features/brain-region-hierarchy/types';

const show = (isWorldOpen: boolean) =>
  render(<BrainAtlasViewerGltf isWorldOpen={isWorldOpen} onLoading={vi.fn()} />);

const drawn = () => mocks.view.mock.lastCall?.[0];

describe('BrainAtlasViewerGltf', () => {
  afterEach(() => {
    window.localStorage.removeItem(BRAIN_LOOK_KEY);
    mocks.hierarchies.clear();
    mocks.changeBrainRegion.mockClear();
  });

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
    expect(
      screen.getByRole('button', { name: 'Brain style: Print', hidden: true })
    ).toBeInTheDocument();
  });

  it('selects a region of an atlas for the whole workspace', () => {
    mocks.hierarchies.set('human', {
      atlasId: 'atlas',
      species: { name: 'Human', taxonomyId: SPECIES_TAXONOMY_IDS.HOMO_SAPIENS },
    });
    show(false);
    act(() => drawn().onPick(area.id));
    expect(mocks.changeBrainRegion).toHaveBeenCalledWith(area);
    expect(drawn().regionId).toBe(root.id);
  });

  it('keeps a part of a stored brain to itself, and lets go of it when the brain is explored', () => {
    mocks.hierarchies.set('human', {
      species: { name: 'Cat', taxonomyId: SPECIES_TAXONOMY_IDS.FELIS_CATUS },
    });
    const { rerender } = show(false);
    act(() => drawn().onPick(area.id));
    expect(drawn().regionId).toBe(area.id);
    expect(mocks.changeBrainRegion).not.toHaveBeenCalled();

    rerender(<BrainAtlasViewerGltf isWorldOpen onLoading={vi.fn()} />);
    expect(drawn().regionId).toBe(root.id);
  });

  it('keeps a pinch on the brain from zooming the page, until the brain goes away', () => {
    const { unmount } = show(false);
    const canvas = drawn().containerRef.current;
    expect(fireEvent.wheel(canvas, { ctrlKey: true })).toBe(false);
    expect(fireEvent.wheel(canvas)).toBe(true);
    for (const gesture of ['gesturestart', 'gesturechange', 'gestureend']) {
      expect(fireEvent(canvas, new Event(gesture, { cancelable: true }))).toBe(false);
    }

    unmount();
    expect(fireEvent.wheel(canvas, { ctrlKey: true })).toBe(true);
    expect(fireEvent(canvas, new Event('gesturestart', { cancelable: true }))).toBe(true);
  });
});
