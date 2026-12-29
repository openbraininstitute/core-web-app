import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render as renderUi,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReactElement } from 'react';

const query = vi.hoisted(() => ({ root: null as unknown, loading: false }));
const reg = vi.hoisted(() => ({ changeBrainRegion: vi.fn(), isUiLoading: false }));
const askedFor = vi.hoisted(() => vi.fn());
const cortex = { id: 'br-cortex', name: 'cortex', acronym: 'CX', color: '#fff', children: [] };
const brain = { ...cortex, id: 'br-root', name: 'root', acronym: 'root', children: [cortex] };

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
  useRegionValues: ({ origin, root }: { origin: unknown; root: unknown }) => {
    askedFor(origin);
    return { tree: root, shapeless: new Set() };
  },
}));
vi.mock('@/features/brain-region-hierarchy/hooks', () => ({
  useWorkspaceHierarchyRegistry: () => ({
    ...reg,
    selectedBrainRegion: cortex,
  }),
}));
vi.mock(
  '@/features/brain-region-hierarchy/hooks/use-brain-region-species',
  async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useHierarchyRuntimeMetadataQuery: () => ({
      runtimeHierarchyById: new Map([['h-mouse', { id: 'h-mouse', atlasId: 'a-mouse' }]]),
    }),
  })
);

import { BrainRegionHierarchy } from '@/features/brain-region-hierarchy';
import { speciesSelectionModeAtom } from '@/features/brain-region-hierarchy/context';
import { SpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';

const render = (
  ui: ReactElement,
  {
    client = new QueryClient(),
    mode = 'Focused',
  }: { client?: QueryClient; mode?: keyof typeof SpeciesSelectionMode } = {}
) => {
  const store = createStore();
  store.set(speciesSelectionModeAtom, SpeciesSelectionMode[mode]);
  return renderUi(ui, {
    wrapper: ({ children }) => (
      <Provider store={store}>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </Provider>
    ),
  });
};
const box = () => screen.getByRole('combobox', { name: 'Brain region' });

describe('BrainRegionHierarchy', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    query.root = brain;
    query.loading = false;
    reg.isUiLoading = false;
    reg.changeBrainRegion.mockClear();
    askedFor.mockClear();
  });

  it.each([
    ['its regions', () => (query.loading = true)],
    ['the saved choice', () => (reg.isUiLoading = true)],
  ])('names no region while waiting for %s', (_, wait) => {
    wait();
    render(<BrainRegionHierarchy />);

    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByTestId('brain-region-locked')).not.toBeInTheDocument();
  });

  it('says that the regions failed and asks for them again', async () => {
    query.root = null;
    const queryFn = vi.fn().mockRejectedValue(new Error('down'));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const observer = new QueryObserver(client, { queryKey: ['test'], queryFn });
    const stop = observer.subscribe(() => undefined);
    await waitFor(() => expect(observer.getCurrentResult().isError).toBe(true));
    render(<BrainRegionHierarchy />, { client });

    expect(screen.getByRole('alert')).toHaveTextContent('The regions did not arrive');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(queryFn).toHaveBeenCalledTimes(2));
    stop();
  });

  it('is named after the region, and changes it from its tree', () => {
    render(<BrainRegionHierarchy />);
    expect(box()).toHaveValue('Cortex');

    act(() => box().focus());
    fireEvent.click(within(screen.getByRole('tree')).getByText('Whole brain'));
    expect(reg.changeBrainRegion).not.toHaveBeenCalled();

    act(() => box().focus());
    fireEvent.click(within(screen.getByRole('tree')).getByText('Cortex'));
    expect(reg.changeBrainRegion).toHaveBeenCalledWith(cortex);
    expect(screen.queryByRole('tree')).not.toBeInTheDocument();
  });

  it('asks for the shapes of the atlas only with a brain next to it', () => {
    render(<BrainRegionHierarchy />);
    expect(askedFor).toHaveBeenLastCalledWith(null);
    render(<BrainRegionHierarchy onPreview={vi.fn()} />);
    expect(askedFor).toHaveBeenLastCalledWith({ atlasId: 'a-mouse' });
  });

  it('says so when there is only the whole brain to choose', () => {
    query.root = cortex;
    render(<BrainRegionHierarchy />);

    expect(screen.getByTestId('brain-region-locked')).toHaveTextContent(
      'Brain regionWhole brainNo data by region yet'
    );
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('asks for a species first when all of them are shown, and for nothing else', () => {
    render(<BrainRegionHierarchy onPreview={vi.fn()} />, { mode: 'All' });

    expect(screen.getByText('Choose a species first')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(askedFor).not.toHaveBeenCalled();
  });
});
