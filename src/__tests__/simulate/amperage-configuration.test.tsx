import { fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AmperageConfiguration } from '@/ui/segments/workflows/simulate/single-neuron/shared/amperage-configuration';
import {
  STIMULATION_PROTOCOL_CONFIGURATION_SESSION_KEY,
  SYNAPTIC_INPUTS_CONFIGURATION_SESSION_KEY,
} from '@/ui/segments/workflows/simulate/single-neuron/shared/constant';
import {
  SimulationStatus,
  StimulationConfigurationAtomFamily,
  SynaptomeConfigurationAtomFamily,
  simulationStatusAtomFamily,
} from '@/ui/segments/workflows/simulate/single-neuron/shared/context';
import { getSessionKey } from '@/ui/segments/workflows/simulate/single-neuron/shared/helpers';

vi.mock('@/ui/segments/workflows/simulate/single-neuron/shared/stimuli-preview-plot', () => ({
  StimuliPreviewPlot: () => null,
}));

const DEFAULTS = [0.05, 0.1625, 0.275, 0.3875, 0.5];

let sessions = 0;
let sessionId = '';
let store = createStore();

beforeEach(() => {
  sessions += 1;
  sessionId = `session-${sessions}`;
  store = createStore();
});

const renderForm = () =>
  render(
    <Provider store={store}>
      <AmperageConfiguration sessionId={sessionId} memodelId="memodel" />
    </Provider>
  );

const savedAmplitudes = () =>
  store.get(
    StimulationConfigurationAtomFamily(
      getSessionKey(STIMULATION_PROTOCOL_CONFIGURATION_SESSION_KEY, sessionId)
    )
  ).stimulus.amplitudes;

const start = () => screen.getByPlaceholderText('start');
const end = () => screen.getByPlaceholderText('end');
const steps = () => screen.getByPlaceholderText('number of steps');

function type(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
}

describe('AmperageConfiguration', () => {
  it('starts with the amperages of the default protocol', () => {
    renderForm();

    expect(start()).toHaveValue('0.05');
    expect(end()).toHaveValue('0.5');
    expect(savedAmplitudes()).toEqual(DEFAULTS);
  });

  it('takes the amperages of the chosen protocol', () => {
    const key = getSessionKey(STIMULATION_PROTOCOL_CONFIGURATION_SESSION_KEY, sessionId);
    const configuration = StimulationConfigurationAtomFamily(key);
    const current = store.get(configuration);
    store.set(configuration, {
      ...current,
      stimulus: { ...current.stimulus, stimulus_protocol: 'iv' },
    });
    renderForm();

    expect(start()).toHaveValue('-0.5');
    expect(savedAmplitudes()).toEqual([-0.5, -0.35, -0.2, -0.05, 0.1]);
  });

  it('saves the amperages spread evenly over the typed range', () => {
    renderForm();
    type(start(), '0');
    type(end(), '1');
    type(steps(), '3');

    expect(savedAmplitudes()).toEqual([0, 0.5, 1]);
  });

  it.each([
    ['start', start, 'Start value is required'],
    ['end', end, 'End value is required'],
    ['number of steps', steps, 'Step value is required'],
  ])('asks for the %s when it is emptied, and keeps the last amperages', (_, input, message) => {
    renderForm();
    type(input(), '');

    expect(screen.getByText(message)).toBeInTheDocument();
    expect(savedAmplitudes()).toEqual(DEFAULTS);
  });

  it('refuses a start above the end', () => {
    renderForm();
    type(start(), '2');

    expect(screen.getByText('Start should be less than end')).toBeInTheDocument();
    expect(savedAmplitudes()).toEqual(DEFAULTS);
  });

  it('refuses more amperages than one simulation can run', () => {
    renderForm();
    type(steps(), '16');

    expect(
      screen.getByText(/maximum of 15 amperages .* Currently there are 16/)
    ).toBeInTheDocument();
    expect(savedAmplitudes()).toEqual(DEFAULTS);
  });

  it('uses one amperage when a synaptic input already varies its frequency', () => {
    store.set(
      SynaptomeConfigurationAtomFamily(
        getSessionKey(SYNAPTIC_INPUTS_CONFIGURATION_SESSION_KEY, sessionId)
      ),
      [{ id: 's', config_id: 'c', delay: 1, duration: 1, weight_scalar: 1, frequency: [5, 10] }]
    );
    renderForm();

    expect(screen.queryByPlaceholderText('number of steps')).toBeNull();
    expect(savedAmplitudes()).toBe(0.05);

    type(screen.getByLabelText('constant amplitude'), '0.7');
    expect(savedAmplitudes()).toBe(0.7);

    type(screen.getByLabelText('constant amplitude'), '');
    expect(screen.getByText('Amperage value is required')).toBeInTheDocument();
    expect(savedAmplitudes()).toBe(0.7);
  });

  it.each([
    SimulationStatus.LAUNCHED,
    SimulationStatus.SAVING,
  ])('cannot be edited while the simulation is %s', (status) => {
    store.set(simulationStatusAtomFamily(sessionId), { status });
    renderForm();

    for (const input of [start(), end(), steps()]) expect(input).toBeDisabled();
  });
});
