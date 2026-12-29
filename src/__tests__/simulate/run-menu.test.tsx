import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  AMPERAGE_CONFIGURATION_SESSION_KEY,
  OVERVIEW_CONFIGURATION_SESSION_KEY,
  SYNAPTIC_INPUTS_CONFIGURATION_SESSION_KEY,
} from '@/ui/segments/workflows/simulate/single-neuron/shared/constant';
import {
  AmperageStateAtomFamily,
  OverviewConfigurationAtomFamily,
  SynaptomeConfigurationAtomFamily,
} from '@/ui/segments/workflows/simulate/single-neuron/shared/context';
import { Menu } from '@/ui/segments/workflows/simulate/single-neuron/shared/elements/menu';
import { getSessionKey } from '@/ui/segments/workflows/simulate/single-neuron/shared/helpers';
import { SimulationType } from '@/ui/segments/workflows/simulate/single-neuron/shared/types';

vi.mock('@/ui/segments/workflows/simulate/single-neuron/shared/runner', async () => ({
  launchSimulationAtom: (await import('jotai')).atom(null, () => undefined),
}));
vi.mock('@/api/small-scale-simulator', () => ({ getSingleNeuronStimuliPlot: vi.fn() }));
vi.mock('@/components/notification', () => ({ useAppNotification: () => ({}) }));
vi.mock('@/features/low-credits', () => ({ useLowCredits: () => ({ creditsModal: null }) }));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

const SESSION = 'run-menu';
let store = createStore();

beforeEach(() => {
  sessionStorage.clear();
  store = createStore();
  store.set(
    OverviewConfigurationAtomFamily(getSessionKey(OVERVIEW_CONFIGURATION_SESSION_KEY, SESSION)),
    { name: 'my simulation' }
  );
});

function runButton(frequency: number | number[]) {
  store.set(
    SynaptomeConfigurationAtomFamily(
      getSessionKey(SYNAPTIC_INPUTS_CONFIGURATION_SESSION_KEY, SESSION)
    ),
    [{ id: 's', config_id: 'c', delay: 1, duration: 1, weight_scalar: 1, frequency }]
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Provider store={store}>
        <Menu
          sessionId={SESSION}
          simulationType={SimulationType.SingleNeuronSynaptome}
          modelId="synaptome"
          memodelId="memodel"
        />
      </Provider>
    </QueryClientProvider>
  );
  return screen.getByRole('button', { name: /run/i });
}

describe('the run button of a synaptome simulation', () => {
  it.each([[20], [[5, 12.5, 20]]])('is enabled for the frequency %j', (frequency) => {
    expect(runButton(frequency)).toBeEnabled();
  });

  it('is disabled while a frequency range is invalid', () => {
    expect(runButton([])).toBeDisabled();
  });

  it('is disabled while the amperages have an error', () => {
    const amperages = AmperageStateAtomFamily(
      getSessionKey(AMPERAGE_CONFIGURATION_SESSION_KEY, SESSION)
    );
    store.set(amperages, { ...store.get(amperages), error: 'too many amperages' });

    expect(runButton(20)).toBeDisabled();
  });
});
