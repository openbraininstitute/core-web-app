import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  genericSingleNeuronSimulationPlotDataAtomFamily,
  neuronSectionNamesAtomFamily,
} from '@/ui/segments/workflows/simulate/single-neuron/shared/context';
import {
  useCleanMorphology,
  useRecordingPlotData,
} from '@/ui/segments/workflows/simulate/single-neuron/shared/steps/hooks';

import type { ReactNode } from 'react';
import type { PlotData } from '@/services/bluenaas-single-cell/types';

const getSingleNeuronMorphology = vi.hoisted(() => vi.fn());

vi.mock('@/api/small-scale-simulator', () => ({ getSingleNeuronMorphology }));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));

const SESSION = 'session';

function setup() {
  const store = createStore();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <Provider store={store}>{children}</Provider>
    </QueryClientProvider>
  );
  return { store, wrapper };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('useRecordingPlotData', () => {
  it('shows the first data at once, then the latest once a second', () => {
    vi.useFakeTimers();
    const { store, wrapper } = setup();
    const { result } = renderHook(() => useRecordingPlotData(SESSION), { wrapper });
    const receive = (y: number) => {
      const data = { soma: [{ x: [0], y: [y] }] as unknown as PlotData };
      act(() => store.set(genericSingleNeuronSimulationPlotDataAtomFamily(SESSION), data));
      return data;
    };

    expect(result.current).toBeNull();
    const first = receive(1);
    expect(result.current).toBe(first);

    receive(2);
    const latest = receive(3);
    expect(result.current).toBe(first);

    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(latest);
  });
});

describe('useCleanMorphology', () => {
  it('leaves out the sections without a diameter, and shares the names of the others', async () => {
    getSingleNeuronMorphology.mockResolvedValue({
      soma: { diam: [10] },
      ghost: { diam: null },
      axon: { diam: [1] },
    });
    const { store, wrapper } = setup();
    const { result } = renderHook(() => useCleanMorphology('memodel', SESSION), { wrapper });

    await waitFor(() => expect(Object.keys(result.current.morphology)).toEqual(['soma', 'axon']));
    expect(store.get(neuronSectionNamesAtomFamily(SESSION))).toEqual(['soma', 'axon']);
    expect(getSingleNeuronMorphology).toHaveBeenCalledWith({
      ctx: { virtualLabId: 'lab', projectId: 'project' },
      meModelId: 'memodel',
    });
  });

  it('gives the error and an empty morphology when it cannot load', async () => {
    const failure = new Error('no morphology');
    getSingleNeuronMorphology.mockRejectedValue(failure);
    const { wrapper } = setup();
    const { result } = renderHook(() => useCleanMorphology('memodel', SESSION), { wrapper });

    await waitFor(() => expect(result.current.error).toBe(failure));
    expect(result.current.morphology).toEqual({});
  });
});
