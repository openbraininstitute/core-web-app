import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const cells = vi.hoisted(() => ({ composition: {} as Record<string, unknown> }));

vi.mock('@/features/brain-region-hierarchy/hooks', () => ({
  useWorkspaceHierarchyRegistry: () => ({ selectedBrainRegion: { id: 'cortex', name: 'Cortex' } }),
}));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));
vi.mock('@/features/cell-composition/context', () => ({
  useAnnotationTypesQuery: () => ({ result: [], loading: false, error: null }),
  useCellCompositionQuery: () => cells.composition,
}));

import { CellCompositionMETypeTree } from '@/features/cell-composition/elements/m-e-type-tree';

const EMPTY = { totalComposition: { neuron: { density: 0, count: 0 } }, neurons: [] };

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CellCompositionMETypeTree />
    </QueryClientProvider>
  );

describe('CellCompositionMETypeTree', () => {
  beforeEach(() => {
    cells.composition = { result: EMPTY, loading: false, error: null };
  });

  it('says that it is counting', () => {
    cells.composition = { result: EMPTY, loading: true, error: null };
    show();
    expect(screen.getByRole('status')).toHaveTextContent('Counting neurons');
  });

  it('offers to try again after a failure', () => {
    cells.composition = { result: EMPTY, loading: false, error: new Error('down') };
    show();
    expect(screen.getByRole('alert')).toHaveTextContent('The neuron counts did not arrive');
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });

  it('says that a region has no counts', () => {
    show();
    expect(screen.getByRole('status')).toHaveTextContent('No neurons counted here');
  });
});
