import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { fireEvent, render as renderUi, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReactElement } from 'react';

const query = vi.hoisted(() => ({ root: null as unknown, loading: false }));
const reg = vi.hoisted(() => ({ changeBrainRegion: vi.fn() }));
const cortex = { id: 'br-cortex', name: 'cortex', acronym: 'CX', color: '#fff', children: [] };

vi.mock('@/features/brain-region-hierarchy/context', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useBrainRegionRootHierarchyQuery: () => ({
    loading: query.loading,
    result: {
      root: query.root,
      options: [{ value: cortex.id, label: 'Cortex', data: cortex }],
      workspaceHierarchyId: 'h-mouse',
    },
  }),
}));
vi.mock('@/features/brain-atlas-viewer/hooks/use-region-values', () => ({
  useRegionValues: ({ root }: { root: unknown }) => ({ tree: root, shapeless: new Set() }),
}));
vi.mock('@/features/brain-region-hierarchy/hooks', () => ({
  useWorkspaceHierarchyRegistry: () => ({
    changeBrainRegion: reg.changeBrainRegion,
    selectedBrainRegion: null,
  }),
}));
vi.mock(
  '@/features/brain-region-hierarchy/hooks/use-brain-region-species',
  async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useHierarchyRuntimeMetadataQuery: () => ({ runtimeHierarchyById: new Map() }),
  })
);

import { BrainRegionHierarchy } from '@/features/brain-region-hierarchy';

const render = (ui: ReactElement, client = new QueryClient()) =>
  renderUi(ui, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });

describe('BrainRegionHierarchy', () => {
  beforeEach(() => {
    query.root = null;
    query.loading = false;
    reg.changeBrainRegion.mockClear();
  });

  it('shows the loading state while the hierarchy is loading', () => {
    query.loading = true;
    render(<BrainRegionHierarchy />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading brain regions');
  });

  it('says that the hierarchy failed and asks for it again', async () => {
    const queryFn = vi.fn().mockRejectedValue(new Error('down'));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const observer = new QueryObserver(client, { queryKey: ['test'], queryFn });
    const stop = observer.subscribe(() => undefined);
    await waitFor(() => expect(observer.getCurrentResult().isError).toBe(true));
    render(<BrainRegionHierarchy />, client);

    expect(screen.getByRole('alert')).toHaveTextContent('The brain regions did not arrive');
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    await waitFor(() => expect(queryFn).toHaveBeenCalledTimes(2));
    stop();
  });

  it('shows the tree without a click, and tells which region was chosen', () => {
    query.root = cortex;
    const onChoose = vi.fn();
    render(<BrainRegionHierarchy onChoose={onChoose} />);

    fireEvent.click(screen.getByRole('button', { name: /cortex/i }));

    expect(reg.changeBrainRegion).toHaveBeenCalledWith(cortex);
    expect(onChoose).toHaveBeenCalledWith(cortex);
    expect(screen.getByRole('tree')).toBeInTheDocument();
  });

  it('says so when there is only the whole brain to choose', () => {
    query.root = cortex;
    render(<BrainRegionHierarchy isUnfolding />);

    expect(screen.getByTestId('brain-region-locked')).toHaveTextContent(
      'Brain regionWhole brainNo data by region yet'
    );
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });
});
