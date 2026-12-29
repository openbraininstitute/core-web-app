import { render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const shown = vi.hoisted(() => ({ id: 'human' }));
const HIERARCHIES = [
  { id: 'human', atlasId: 'a-human', species: { name: 'Homo sapiens', taxonomyId: 'human' } },
  { id: 'mouse', atlasId: 'a-mouse', species: { name: 'Mus musculus', taxonomyId: 'mouse' } },
  { id: 'hybrid', species: { name: 'Hybrid human-mouse', taxonomyId: 'NA' } },
  { id: 'newt', species: { name: 'Newt', taxonomyId: 'newt' } },
];

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock('@/ui/hooks/use-workspace', () => ({ useWorkspace: () => ({}) }));
vi.mock('@/ui/segments/explore/atlas', () => ({
  AtlasMorph: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@/features/brain-atlas-viewer/use-atlas-viewer', () => ({
  useAtlasViewer: () => ({
    viewer: { BrainAtlasViewerGltf: () => <p>brain of {shown.id}</p> },
    error: null,
  }),
}));
vi.mock('@/features/brain-atlas-viewer/mini-brain-atlas-viewer-gltf', () => ({
  MiniBrainAtlasViewerGltf: ({ origin }: { origin: { atlasId: string } }) => (
    <p>small brain {origin.atlasId}</p>
  ),
}));
vi.mock('@/features/brain-region-hierarchy', () => ({
  BrainRegionHierarchy: () => <p>region field</p>,
}));
vi.mock('@/features/brain-region-hierarchy/components/region-banner', () => ({
  SpeciesBanner: () => <p>species</p>,
}));
vi.mock('@/features/brain-region-hierarchy/context', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useBrainRegionRootHierarchyQuery: () => ({
    result: { workspaceHierarchyId: shown.id, root: { id: 'root' } },
  }),
}));
vi.mock('@/features/brain-region-hierarchy/hooks/use-brain-region-species', () => ({
  useHierarchyRuntimeMetadataQuery: () => ({
    runtimeHierarchies: HIERARCHIES,
    runtimeHierarchyById: new Map(HIERARCHIES.map((one) => [one.id, one])),
  }),
  useParentHierarchies: (taxonomyId: string) =>
    taxonomyId === 'NA' ? HIERARCHIES.slice(0, 2) : [],
}));

import { speciesSelectionModeAtom } from '@/features/brain-region-hierarchy/context';
import { SpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';
import { MiniAtlas } from '@/ui/segments/explore/mini-atlas';

const smallBrains = () => screen.queryAllByText(/^small brain/).map((one) => one.textContent);
const show = (id: string, mode: keyof typeof SpeciesSelectionMode = 'Focused') => {
  shown.id = id;
  const store = createStore();
  store.set(speciesSelectionModeAtom, SpeciesSelectionMode[mode]);
  render(
    <Provider store={store}>
      <MiniAtlas />
    </Provider>
  );
};

describe('MiniAtlas', () => {
  beforeEach(() => {
    shown.id = 'human';
  });

  it('shows the brain of the species, with the region field under it', () => {
    show('human');
    expect(screen.getByText('brain of human')).toBeInTheDocument();
    expect(screen.getByText('region field')).toBeInTheDocument();
  });

  it('shows the brains a hybrid combines, since it has none of its own', () => {
    show('hybrid');
    expect(smallBrains()).toEqual(['small brain a-human', 'small brain a-mouse']);
    expect(screen.getByText('region field')).toBeInTheDocument();
  });

  it('keeps the region field for a species with no brain at all', () => {
    show('newt');
    expect(smallBrains()).toEqual([]);
    expect(screen.queryByTestId('mini-atlas')).not.toBeInTheDocument();
    expect(screen.getByText('region field')).toBeInTheDocument();
  });

  it('shows every brain when all species are shown', () => {
    show('human', 'All');
    expect(smallBrains()).toEqual(['small brain a-human', 'small brain a-mouse']);
    expect(screen.getByText('region field')).toBeInTheDocument();
  });
});
