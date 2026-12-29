import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import superjson from 'superjson';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useBuildSingleNeuronSynaptomeSessionState } from '@/ui/segments/workflows/build/single-neuron-synaptome/helpers';
import { useBuildSynaptome } from '@/ui/segments/workflows/build/single-neuron-synaptome/sections/section-build-synaptome-button/hooks';
import {
  useClickWrapper,
  useValidSetCount,
} from '@/ui/segments/workflows/build/single-neuron-synaptome/sections/section-synapse-sets/synaptic-set-button/hooks';
import { useApplyChangesHandler } from '@/ui/segments/workflows/build/single-neuron-synaptome/synapse-set-item/hooks';
import { SynapsesPlacementAtomFamily } from '@/ui/segments/workflows/simulate/single-neuron/shared/context';

import type { ReactNode } from 'react';
import type { TSingleNeuronSynaptomeConfiguration } from '@/api/entitycore/types/entities/single-neuron-synaptome';

const h = vi.hoisted(() => ({
  create: vi.fn(),
  place: vi.fn(),
  validateFormula: vi.fn(),
  navigate: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  reportLowCredits: vi.fn(),
}));

vi.mock('@/api/small-scale-simulator', () => ({
  createSingleNeuronSynaptome: h.create,
  getSingleNeuronSynaptomePlacement: h.place,
  validateSingleNeuronSynapseGenerationFormula: h.validateFormula,
}));
vi.mock('@bprogress/next', () => ({ useRouter: () => ({ push: h.navigate }) }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/notification', () => ({
  useAppNotification: () => ({ success: h.success, error: h.error, destroy: vi.fn() }),
}));
vi.mock('@/features/low-credits', () => ({
  useLowCredits: () => ({ reportError: h.reportLowCredits, creditsModal: null }),
}));
vi.mock('@/ui/hooks/use-workspace', () => {
  const useWorkspace = () => ({ virtualLabId: 'lab', projectId: 'project' });
  return { useWorkspace, default: useWorkspace };
});

const SESSION = 'synaptome';
const MEMODEL = '0198f7f5-3bd0-7a2a-9c6f-1f6f2b1c9a11';
const SET = '0198f7f5-3bd0-7a2a-9c6f-1f6f2b1c9a22';

const synapseSet = (changes: Partial<TSingleNeuronSynaptomeConfiguration> = {}) =>
  ({
    id: SET,
    name: 'on the soma',
    target: 'soma',
    type: 110,
    seed: 1,
    soma_synapse_count: 5,
    ...changes,
  }) as TSingleNeuronSynaptomeConfiguration;
const session = (sets: TSingleNeuronSynaptomeConfiguration[]) => ({
  name: 'my synaptome',
  description: 'mine',
  seed: 100,
  memodel: { id: MEMODEL, brain_region: { id: 'region' } },
  synapseSets: new Map(sets.map((set, i) => [`${i}`, set])),
});
const saveSession = (value: object) => sessionStorage.setItem(SESSION, superjson.stringify(value));

let store = createStore();

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <Provider store={store}>{children}</Provider>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  store = createStore();
});

describe('useBuildSynaptome', () => {
  const build = async () => {
    const { result } = renderHook(() => useBuildSynaptome(SESSION), { wrapper });
    await act(() => result.current.buildSynaptome().catch(() => undefined));
  };

  it('sends the session with its valid synapse sets, then opens the new synaptome', async () => {
    h.create.mockResolvedValue({ data: { id: 'created' } });
    h.validateFormula.mockResolvedValue(false);
    saveSession(session([synapseSet(), synapseSet({ target: 'dend', formula: 'not a formula' })]));

    await build();

    expect(h.create).toHaveBeenCalledWith({
      ctx: { virtualLabId: 'lab', projectId: 'project' },
      modelInfo: {
        name: 'my synaptome',
        description: 'mine',
        seed: 100,
        memodel_id: MEMODEL,
        brain_region_id: 'region',
        config: { synapses: [synapseSet()] },
      },
    });
    expect(h.success).toHaveBeenCalledOnce();
    await waitFor(
      () =>
        expect(h.navigate).toHaveBeenCalledWith(
          expect.stringMatching(/\/lab\/project\/data\/view\/single-neuron-synaptome\/created$/)
        ),
      { timeout: 3000 }
    );
  });

  it('says so when the build fails', async () => {
    h.create.mockRejectedValue(new Error('server error'));
    saveSession(session([synapseSet()]));

    await build();

    expect(h.error).toHaveBeenCalledOnce();
    expect(h.success).not.toHaveBeenCalled();
  });

  it('leaves the message to the credits dialog when credits ran out', async () => {
    h.create.mockRejectedValue(new Error('no credits'));
    h.reportLowCredits.mockReturnValue(true);
    saveSession(session([synapseSet()]));

    await build();

    expect(h.error).not.toHaveBeenCalled();
  });
});

describe('useApplyChangesHandler', () => {
  const placement = SynapsesPlacementAtomFamily(SESSION);
  const setLoading = vi.fn();
  const section = (...coordinates: number[][]) => ({
    section_id: 'soma',
    synapses: coordinates.map((c) => ({ coordinates: c })),
  });

  const apply = async (config: TSingleNeuronSynaptomeConfiguration | undefined) => {
    saveSession({
      ...session([]),
      synapseSets: new Map([['earlier', synapseSet({ id: 'earlier' })]]),
      synapseCount: new Map([['earlier', 7]]),
    });
    const { result } = renderHook(
      () => {
        const state = useBuildSingleNeuronSynaptomeSessionState({ sessionId: SESSION });
        const handler = useApplyChangesHandler(
          SESSION,
          config,
          state.sessionValue,
          state.setSessionValue,
          setLoading
        );
        return { ...state, handler };
      },
      { wrapper }
    );
    await act(() => result.current.handler());
    return result.current.sessionValue;
  };

  it('places the synapses, saves the set next to the earlier ones and shows it', async () => {
    h.place.mockResolvedValue({ synapses: [section([0, 0, 0], [1, 1, 1]), section([2, 2, 2])] });

    const set = synapseSet({
      target: 'dend',
      formula: '0.1*x',
      color: '#ff0000',
      exclusion_rules: [{ id: 'rule', distance_soma_gte: 10 }],
    });

    const saved = await apply(set);

    expect(h.place).toHaveBeenCalledExactlyOnceWith({
      modelId: MEMODEL,
      ctx: { virtualLabId: 'lab', projectId: 'project' },
      payload: { seed: 1, config: set },
    });
    expect([...(saved?.synapseSets ?? [])]).toEqual([
      ['earlier', synapseSet({ id: 'earlier' })],
      [SET, set],
    ]);
    expect([...(saved?.synapseCount ?? [])]).toEqual([
      ['earlier', 7],
      [SET, 3],
    ]);
    expect(store.get(placement)?.[SET]).toMatchObject({ count: 3, visible: true });
    expect(setLoading.mock.calls).toEqual([[true], [false]]);
  });

  it('hides the old synapses and saves nothing when the placement fails', async () => {
    h.place.mockRejectedValue(new Error('server error'));
    store.set(placement, {
      [SET]: { sectionSynapses: [], count: 9, synapsePlacementConfigId: SET, visible: true },
    });

    const saved = await apply(synapseSet());

    expect(h.error).toHaveBeenCalledOnce();
    expect([...(saved?.synapseSets?.keys() ?? [])]).toEqual(['earlier']);
    expect(store.get(placement)?.[SET]).toMatchObject({ count: undefined, visible: false });
    expect(setLoading).toHaveBeenLastCalledWith(false);
  });

  it('does nothing without a set', async () => {
    await apply(undefined);

    expect(h.place).not.toHaveBeenCalled();
  });
});

describe('the synapse sets step', () => {
  const open = (onClick: () => void) => {
    const { result } = renderHook(
      () => ({
        click: useClickWrapper(SESSION, onClick),
        ...useBuildSingleNeuronSynaptomeSessionState({ sessionId: SESSION }),
      }),
      { wrapper }
    );
    act(() => result.current.click());
    return superjson.parse<ReturnType<typeof session>>(sessionStorage.getItem(SESSION) ?? '{}');
  };

  it('opens with a first set to fill in', () => {
    const onClick = vi.fn();
    saveSession(session([]));

    const saved = open(onClick);

    expect(saved.name).toBe('my synaptome');
    expect([...saved.synapseSets.entries()].map(([id, set]) => id === set.id)).toEqual([true]);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('keeps the sets that are there', () => {
    saveSession(session([synapseSet()]));

    expect([...open(vi.fn()).synapseSets.values()]).toEqual([synapseSet()]);
  });

  it('counts only the sets that are filled in', () => {
    const { synapseSets } = session([synapseSet(), synapseSet({ name: '' })]);

    expect(renderHook(() => useValidSetCount(synapseSets)).result.current).toBe(1);
    expect(renderHook(() => useValidSetCount(undefined)).result.current).toBe(0);
  });
});
