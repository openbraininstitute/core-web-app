import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SYNAPTIC_INPUTS_CONFIGURATION_SESSION_KEY } from '@/ui/segments/workflows/simulate/single-neuron/shared/constant';
import { SynaptomeConfigurationAtomFamily } from '@/ui/segments/workflows/simulate/single-neuron/shared/context';
import { getSessionKey } from '@/ui/segments/workflows/simulate/single-neuron/shared/helpers';
import { SynapticsConfiguration } from '@/ui/segments/workflows/simulate/single-neuron/single-neuron-synaptome/synaptics';

import type { ComponentProps } from 'react';

vi.mock('@/api/small-scale-simulator', () => ({ getSingleNeuronSynaptomePlacement: vi.fn() }));
vi.mock('@/api/entitycore/queries/model/single-neuron-synaptome', () => ({
  getSingleNeuronSynaptomeConfiguration: async () => ({
    synapses: [{ id: 'synapses', name: 'on the soma', target: 'soma', type: 110 }],
  }),
}));
vi.mock('@/components/notification', () => ({ useAppNotification: () => ({}) }));
vi.mock('@/ui/hooks/use-workspace', () => {
  const useWorkspace = () => ({ virtualLabId: 'lab', projectId: 'project' });
  return { useWorkspace, default: useWorkspace };
});

let sessions = 0;
let sessionId = '';
let store = createStore();

const inputs = () =>
  SynaptomeConfigurationAtomFamily(
    getSessionKey(SYNAPTIC_INPUTS_CONFIGURATION_SESSION_KEY, sessionId)
  );
const sent = () => store.get(inputs()).map(({ frequency }) => frequency);

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn();
  HTMLDialogElement.prototype.close = vi.fn();
  sessions += 1;
  sessionId = `inputs-${sessions}`;
  store = createStore();
});

async function open(count: number) {
  store.set(
    inputs(),
    Array.from({ length: count }, (_, i) => ({
      id: 'synapses',
      config_id: `config-${i}`,
      delay: 1,
      duration: 1,
      weight_scalar: 1,
      frequency: 20,
    }))
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Provider store={store}>
        <SynapticsConfiguration
          sessionId={sessionId}
          memodelId="memodel"
          synaptome={
            { id: 'synaptome' } as ComponentProps<typeof SynapticsConfiguration>['synaptome']
          }
        />
      </Provider>
    </QueryClientProvider>
  );
  await waitFor(() => expect(screen.getAllByRole('switch')).toHaveLength(count), { timeout: 4000 });
}

const steps = (index: number) => screen.getAllByRole('switch')[index];
const shown = () =>
  screen
    .getAllByRole<HTMLInputElement>('spinbutton')
    .filter(({ id }) => id.endsWith('_frequency'))
    .map(({ value }) => Number(value));

function remove(index: number) {
  fireEvent.click(screen.getByRole('button', { name: `Delete synaptic input ${index}` }));
  fireEvent.click(document.querySelectorAll('dialog')[index].querySelectorAll('button')[1]);
}

describe('the synaptic inputs', () => {
  it('keeps the range of an input on screen when the one before it is removed', async () => {
    await open(2);
    fireEvent.click(steps(1));
    fireEvent.change(screen.getByPlaceholderText('start'), { target: { value: '10' } });
    expect(sent()).toEqual([20, [10, 15, 20]]);

    remove(0);

    await waitFor(() => expect(sent()).toEqual([[10, 15, 20]]));
    expect(Number(screen.getByPlaceholderText<HTMLInputElement>('start').value)).toBe(10);
    expect(steps(0)).toBeChecked();
  });

  it('keeps an invalid range on screen when the input before it is removed', async () => {
    await open(2);
    fireEvent.click(steps(1));
    fireEvent.change(screen.getByPlaceholderText('start'), { target: { value: '50' } });

    remove(0);

    await waitFor(() => expect(sent()).toEqual([[]]));
    expect(screen.getAllByText('Start frequency must be less than stop frequency')).not.toEqual([]);
  });

  it('shows the frequency it runs after the steps are switched off', async () => {
    await open(1);
    fireEvent.change(screen.getByDisplayValue('20.00'), { target: { value: '30' } });
    expect([sent(), shown()]).toEqual([[30], [30]]);

    fireEvent.click(steps(0));
    fireEvent.click(steps(0));

    await waitFor(() => expect(shown()).toEqual(sent()));
  });
});
