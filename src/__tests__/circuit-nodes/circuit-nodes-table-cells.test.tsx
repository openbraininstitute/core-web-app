import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NodesClosedError } from '@/features/circuit-nodes/hooks/nodes-worker-manager';

import type { ComponentProps } from 'react';
import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type { TableCells } from '@/features/circuit-nodes/circuit-nodes-table';
import type { NodesGrid } from '@/features/circuit-nodes/components/nodes-grid';
import type { FilterModel, NodePopulation } from '@/features/circuit-nodes/types';

type GridProps = ComponentProps<typeof NodesGrid>;

const fixtures = vi.hoisted(() => ({
  grid: vi.fn(),
  // Stable, as the worker's own are: the table asks again whenever they change.
  getFilteredIndices: vi.fn(async (filter: FilterModel) => {
    if ('broken' in filter) throw new Error('worker gone');
    return Object.keys(filter).length > 0 ? Uint32Array.from([1, 3, 4]) : null;
  }),
  getRowIndex: vi.fn(async () => 0),
  neuronSetFilter: vi.fn(),
  notifyError: vi.fn(),
  logError: vi.fn(),
}));

vi.mock('@/features/circuit-nodes/components/nodes-grid', () => ({
  NodesGrid: (props: unknown) => {
    fixtures.grid(props);
    return null;
  },
  withNewColumnsOn: (columns: { name: string }[]) => new Set(columns.map((c) => c.name)),
}));
vi.mock('@/features/circuit-nodes/components/nodes-toolbar', () => ({ NodesToolbar: () => null }));
vi.mock('@/components/notification', () => ({
  useAppNotification: () => ({ error: fixtures.notifyError, warning: vi.fn() }),
}));
vi.mock('@/utils/logger', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/logger')>()),
  logError: fixtures.logError,
}));
vi.mock('@/features/circuit-nodes/hooks/use-circuit-config', () => ({
  useCircuitConfig: () => ({
    config: { nodes: [CORTEX, THALAMUS], circuitAssetId: 'asset' },
    isLoading: false,
    error: null,
  }),
}));
vi.mock('@/features/circuit-nodes/connectivity/use-connectivity', () => ({
  connectivityAsset: () => undefined,
  useConnectivityEntries: () => ({ asset: undefined, isLoading: false, error: null }),
}));
vi.mock('@/features/circuit-nodes/hooks/use-nodes-worker', () => ({
  useNodesWorker: () => ({
    rowCount: 6,
    filteredCount: null,
    columns: [{ name: 'mtype', kind: 'categorical' }],
    datasource: {},
    status: 'ready',
    getFilteredIndices: fixtures.getFilteredIndices,
    getRowIndex: fixtures.getRowIndex,
    neuronSetFilter: fixtures.neuronSetFilter,
    isLoading: false,
    progress: null,
    error: null,
  }),
}));

import CircuitNodesTable from '@/features/circuit-nodes/circuit-nodes-table';

const CORTEX: NodePopulation = { name: 'cortex', type: 'biophysical', file: 'nodes.h5' };
const THALAMUS: NodePopulation = { name: 'thalamus', type: 'biophysical', file: 'nodes.h5' };
const CIRCUIT = { id: 'c1', assets: [] } as unknown as ICircuit;
const OTHER_CIRCUIT = { id: 'c2', assets: [] } as unknown as ICircuit;
const FILTER: FilterModel = { mtype: { filterType: 'set', values: ['L5_MC'] } } as FilterModel;
const BROKEN: FilterModel = { broken: { filterType: 'set', values: ['x'] } } as FilterModel;

/** The props the grid was last rendered with. */
function grid(): GridProps {
  return fixtures.grid.mock.calls.at(-1)?.[0];
}

/** The cells last told to the view beside the table, as a plain list (null for all). */
function shown(onShownCellsChange: ReturnType<typeof vi.fn>) {
  const last = onShownCellsChange.mock.calls.at(-1)?.[0];
  return last && { population: last.population, cells: last.cells && [...last.cells] };
}

beforeEach(() => {
  fixtures.grid.mockClear();
  fixtures.getFilteredIndices.mockClear();
  fixtures.logError.mockClear();
  fixtures.neuronSetFilter.mockReset();
  fixtures.notifyError.mockClear();
});

/** What the grid's header says beside the count. */
function headerText() {
  const { container, unmount } = render(<div>{grid().headerExtra}</div>);
  const text = container.textContent ?? '';
  unmount();
  return text;
}

/** The table with a view beside it, telling that view the cells to show. */
function table(
  circuit: ICircuit,
  populationName: string,
  onShownCellsChange: TableCells['onShownCellsChange']
) {
  return (
    <CircuitNodesTable
      circuit={circuit}
      populationName={populationName}
      onPopulationChange={() => {}}
      cells={{ onShownCellsChange, onHoveredCellChange: vi.fn() }}
    />
  );
}

describe('CircuitNodesTable with cells', () => {
  it('shows the filter’s rows, else the ticked ones, and resets to every cell', async () => {
    const onShownCellsChange = vi.fn();
    const cells = { onShownCellsChange, onHoveredCellChange: vi.fn() };
    render(
      <CircuitNodesTable
        circuit={CIRCUIT}
        populationName="cortex"
        onPopulationChange={() => {}}
        cells={cells}
      />
    );
    await waitFor(() =>
      expect(shown(onShownCellsChange)).toEqual({ population: 'cortex', cells: null })
    );
    expect(grid().pickColumn).toBe(true);

    act(() => grid().onFilterModelChange?.(FILTER));
    await waitFor(() => expect(shown(onShownCellsChange)?.cells).toEqual([1, 3, 4]));

    act(() => grid().onRowClick?.(4));
    act(() => grid().onRowClick?.(1));
    expect(shown(onShownCellsChange)?.cells).toEqual([1, 4]);
    expect(grid().pickAll?.state).toBe('some');

    act(() => grid().pickAll?.onToggle());
    expect(grid().pickAll?.state).toBe('all');
    expect(shown(onShownCellsChange)?.cells).toEqual([1, 3, 4]);

    act(() => grid().reset?.onReset());
    expect(grid().selectedNodeIds?.size).toBe(0);
    expect(grid().pickAll?.state).toBe('none');
  });

  it('keeps ticks and filters with the population they were made over', async () => {
    const onShownCellsChange = vi.fn();
    const cells = { onShownCellsChange, onHoveredCellChange: vi.fn() };
    const { rerender } = render(
      <CircuitNodesTable
        circuit={CIRCUIT}
        populationName="cortex"
        onPopulationChange={() => {}}
        cells={cells}
      />
    );
    await waitFor(() => expect(onShownCellsChange).toHaveBeenCalled());
    act(() => grid().onFilterModelChange?.(FILTER));
    act(() => grid().onRowClick?.(3));
    expect(shown(onShownCellsChange)).toEqual({ population: 'cortex', cells: [3] });

    rerender(
      <CircuitNodesTable
        circuit={CIRCUIT}
        populationName="thalamus"
        onPopulationChange={() => {}}
        cells={cells}
      />
    );
    await waitFor(() =>
      expect(shown(onShownCellsChange)).toEqual({ population: 'thalamus', cells: null })
    );
    expect(grid().filterScope).toBe('c1/thalamus');
    expect(grid().initialFilterModel).toEqual({});
    expect(grid().selectedNodeIds?.size).toBe(0);

    rerender(
      <CircuitNodesTable
        circuit={CIRCUIT}
        populationName="cortex"
        onPopulationChange={() => {}}
        cells={cells}
      />
    );
    expect(shown(onShownCellsChange)).toEqual({ population: 'cortex', cells: [3] });
    expect(grid().initialFilterModel).toEqual(FILTER);
  });

  it('starts afresh on another circuit whose population has the same name', async () => {
    const onShownCellsChange = vi.fn();
    const { rerender } = render(table(CIRCUIT, 'cortex', onShownCellsChange));
    await waitFor(() => expect(onShownCellsChange).toHaveBeenCalled());
    act(() => grid().onFilterModelChange?.(FILTER));
    act(() => grid().onRowClick?.(3));
    expect(shown(onShownCellsChange)).toEqual({ population: 'cortex', cells: [3] });

    rerender(table(OTHER_CIRCUIT, 'cortex', onShownCellsChange));
    await waitFor(() =>
      expect(onShownCellsChange.mock.calls.at(-1)?.[0]).toMatchObject({
        circuitId: 'c2',
        population: 'cortex',
        cells: null,
      })
    );
    expect(grid().filterScope).toBe('c2/cortex');
    expect(grid().initialFilterModel).toEqual({});
    expect(grid().selectedNodeIds?.size).toBe(0);
  });

  it('ticks every row as a flag rather than a set of every index', async () => {
    const onShownCellsChange = vi.fn();
    render(table(CIRCUIT, 'cortex', onShownCellsChange));
    await waitFor(() =>
      expect(shown(onShownCellsChange)).toEqual({ population: 'cortex', cells: null })
    );

    act(() => grid().pickAll?.onToggle());
    const ticked = grid().selectedNodeIds;
    expect(ticked).not.toBeInstanceOf(Set);
    expect(ticked?.size).toBe(6);
    expect([0, 5, 6].map((row) => ticked?.has(row))).toEqual([true, true, false]);
    expect(grid().pickAll?.state).toBe('all');
    // Every cell ticked is every cell on show.
    expect(shown(onShownCellsChange)?.cells).toBeNull();

    act(() => grid().onRowClick?.(2));
    expect(grid().pickAll?.state).toBe('some');
    expect(shown(onShownCellsChange)?.cells).toEqual([0, 1, 3, 4, 5]);
  });

  it('says so when the filter’s rows cannot be found, and shows every cell', async () => {
    const onShownCellsChange = vi.fn();
    render(table(CIRCUIT, 'cortex', onShownCellsChange));
    act(() => grid().onFilterModelChange?.(FILTER));
    await waitFor(() => expect(shown(onShownCellsChange)?.cells).toEqual([1, 3, 4]));
    expect(headerText()).not.toMatch(/could not follow/);

    act(() => grid().onFilterModelChange?.(BROKEN));
    await waitFor(() => expect(shown(onShownCellsChange)?.cells).toBeNull());
    expect(headerText()).toMatch(/could not follow this filter/);
    expect(fixtures.logError).toHaveBeenCalledOnce();
  });

  it('leaves the grid as it was without cells', () => {
    render(
      <CircuitNodesTable circuit={CIRCUIT} populationName="cortex" onPopulationChange={() => {}} />
    );
    expect(grid().pickColumn).toBeUndefined();
    expect(grid().onRowClick).toBeUndefined();
    expect(fixtures.getFilteredIndices).not.toHaveBeenCalled();
  });
});

/** A promise and the hands that settle it. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('CircuitNodesTable creating a neuron set', () => {
  const onShownCellsChange = vi.fn();
  const onHoveredCellChange = vi.fn();

  function setTable(
    circuit: ICircuit,
    populationName: string,
    onCreateNeuronSet: TableCells['onCreateNeuronSet'],
    neuronSetTypes?: readonly string[]
  ) {
    return (
      <CircuitNodesTable
        circuit={circuit}
        populationName={populationName}
        onPopulationChange={() => {}}
        cells={{
          onShownCellsChange,
          onHoveredCellChange,
          onCreateNeuronSet,
          neuronSetProperties: { cortex: { mtype: ['L5_TPC'] } },
          neuronSetTypes,
        }}
      />
    );
  }

  /** Filters on a value the form can't show, clicks "Create neuron set", and hands back the worker's pending answer. */
  async function clickCreate() {
    const answer = deferred<Record<string, string[]> | null>();
    fixtures.neuronSetFilter.mockReturnValueOnce(answer.promise);
    act(() => grid().onFilterModelChange?.(FILTER));
    fireEvent.click(await screen.findByRole('button', { name: /create neuron set/i }));
    expect(fixtures.neuronSetFilter).toHaveBeenCalledOnce();
    return answer;
  }

  it('leaves full screen, where the set’s form and warnings would be hidden', async () => {
    const exit = vi.fn(() => Promise.resolve());
    Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exit });
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      value: document.body,
    });
    try {
      render(setTable(CIRCUIT, 'cortex', vi.fn()));
      await clickCreate();
      expect(exit).toHaveBeenCalledOnce();
    } finally {
      Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: null });
      Reflect.deleteProperty(document, 'exitFullscreen');
    }
  });

  it('asks nothing of the browser when nothing is full screen', async () => {
    const exit = vi.fn(() => Promise.resolve());
    Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exit });
    try {
      render(setTable(CIRCUIT, 'cortex', vi.fn()));
      await clickCreate();
      expect(exit).not.toHaveBeenCalled();
    } finally {
      Reflect.deleteProperty(document, 'exitFullscreen');
    }
  });

  it('makes ticked rows an ID set, asking the worker nothing', async () => {
    const onCreateNeuronSet = vi.fn();
    render(setTable(CIRCUIT, 'cortex', onCreateNeuronSet));
    act(() => grid().onRowClick?.(1));
    act(() => grid().onRowClick?.(3));
    fireEvent.click(await screen.findByRole('button', { name: /create neuron set/i }));

    await waitFor(() =>
      expect(onCreateNeuronSet).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'BiophysicalPopulationIDNeuronSet',
          neuron_ids: expect.objectContaining({ elements: [1, 3] }),
        })
      )
    );
    expect(fixtures.neuronSetFilter).not.toHaveBeenCalled();
  });

  it('adds the set the worker found', async () => {
    const onCreateNeuronSet = vi.fn();
    render(setTable(CIRCUIT, 'cortex', onCreateNeuronSet));
    const answer = await clickCreate();

    await act(async () => answer.resolve({ mtype: ['L5_TPC'] }));
    expect(onCreateNeuronSet).toHaveBeenCalledWith(
      expect.objectContaining({
        population: 'cortex',
        property_filter: expect.objectContaining({ filter_dict: { mtype: ['L5_TPC'] } }),
      })
    );
  });

  it('drops a set that comes after a switch of population', async () => {
    const onCreateNeuronSet = vi.fn();
    const { rerender } = render(setTable(CIRCUIT, 'cortex', onCreateNeuronSet));
    const answer = await clickCreate();

    rerender(setTable(CIRCUIT, 'thalamus', onCreateNeuronSet));
    await act(async () => answer.resolve({ mtype: ['L5_TPC'] }));
    expect(onCreateNeuronSet).not.toHaveBeenCalled();
  });

  it('drops a set that comes after a switch to a population of the same name elsewhere', async () => {
    const onCreateNeuronSet = vi.fn();
    const { rerender } = render(setTable(CIRCUIT, 'cortex', onCreateNeuronSet));
    const answer = await clickCreate();

    rerender(setTable(OTHER_CIRCUIT, 'cortex', onCreateNeuronSet));
    await act(async () => answer.resolve({ mtype: ['L5_TPC'] }));
    expect(onCreateNeuronSet).not.toHaveBeenCalled();
  });

  it('says nothing when the nodes close mid-call, and frees the button', async () => {
    const onCreateNeuronSet = vi.fn();
    const { rerender } = render(setTable(CIRCUIT, 'cortex', onCreateNeuronSet));
    const answer = await clickCreate();

    rerender(setTable(CIRCUIT, 'thalamus', onCreateNeuronSet));
    await act(async () => answer.reject(new NodesClosedError()));
    expect(fixtures.notifyError).not.toHaveBeenCalled();
    expect(fixtures.logError).not.toHaveBeenCalled();

    rerender(setTable(CIRCUIT, 'cortex', onCreateNeuronSet));
    expect(await screen.findByRole('button', { name: /create neuron set/i })).toBeEnabled();
  });

  describe('for a form that takes only some neuron set types', () => {
    it('offers no set of a population whose sets it does not take, and says why', async () => {
      const onCreateNeuronSet = vi.fn();
      render(
        setTable(CIRCUIT, 'cortex', onCreateNeuronSet, [
          'VirtualPopulationPropertyNeuronSet',
          'VirtualPopulationIDNeuronSet',
        ])
      );
      act(() => grid().onRowClick?.(1));
      const button = await screen.findByRole('button', { name: /create neuron set/i });
      expect(button).toHaveAttribute('aria-disabled', 'true');

      fireEvent.click(button);
      fireEvent.focus(button);
      expect(fixtures.neuronSetFilter).not.toHaveBeenCalled();
      expect(onCreateNeuronSet).not.toHaveBeenCalled();
      expect(
        (await screen.findAllByText('This workflow takes no sets of biophysical neurons')).length
      ).toBeGreaterThan(0);
    });

    it('says the cells by id where it takes no property set of them', async () => {
      const onCreateNeuronSet = vi.fn();
      render(setTable(CIRCUIT, 'cortex', onCreateNeuronSet, ['BiophysicalPopulationIDNeuronSet']));
      act(() => grid().onRowClick?.(1));
      act(() => grid().onRowClick?.(3));
      fireEvent.click(await screen.findByRole('button', { name: /create neuron set/i }));

      await waitFor(() =>
        expect(onCreateNeuronSet).toHaveBeenCalledWith(
          expect.objectContaining({
            type: 'BiophysicalPopulationIDNeuronSet',
            neuron_ids: expect.objectContaining({ elements: [1, 3] }),
          })
        )
      );
      expect(fixtures.neuronSetFilter).not.toHaveBeenCalled();
    });
  });
});
