import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';

const registry = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));

vi.mock('@/features/brain-region-hierarchy/hooks', () => ({
  useWorkspaceHierarchyRegistry: () => registry.value,
}));
vi.mock('@/features/brain-region-hierarchy', () => ({
  BrainRegionHierarchy: () => <p>region field</p>,
}));
vi.mock('@/components/notification', () => ({
  useAppNotification: () => ({ destroy: vi.fn() }),
}));

import { RegionBanner } from '@/features/brain-region-hierarchy/components/region-banner';

const mouse = {
  id: 's-mouse',
  name: 'Mus musculus',
  taxonomyId: 'NCBITaxon:10090',
  hierarchId: 'h-mouse',
  displayName: 'Mouse',
};

const show = (state: Record<string, unknown> = {}) => {
  registry.value = {
    changeBulkStoreHierarchySpecies: vi.fn(),
    displaySpecies: mouse,
    isUiLoading: false,
    speciesSelectionMode: SpeciesSelectionMode.Focused,
    workspaceHierarchyId: 'h-mouse',
    remoteAvailableHierarchies: [{ id: 'h-mouse', name: 'Mouse hierarchy', species: mouse }],
    ...state,
  };
  return render(<RegionBanner />);
};

describe('RegionBanner', () => {
  beforeEach(() => {
    registry.value = {};
  });

  it('shows the species next to the region field', () => {
    show();
    expect(screen.getByText('Mouse')).toBeInTheDocument();
    expect(screen.getByText('region field')).toBeInTheDocument();
  });

  it('keeps the region field when all species are shown', () => {
    show({ speciesSelectionMode: SpeciesSelectionMode.All, displaySpecies: null });
    expect(screen.getByText('All')).toBeInTheDocument();
    expect(screen.getByText('region field')).toBeInTheDocument();
  });

  it('names no species while loading', () => {
    show({ isUiLoading: true });
    expect(screen.getByText('Species')).toBeInTheDocument();
    expect(screen.queryByText('Mouse')).not.toBeInTheDocument();
  });
});
