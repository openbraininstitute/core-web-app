import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ start: vi.fn(), starts: [] as object[] }));

vi.mock('@/features/region-world/hooks/use-region-starts', () => ({
  useRegionStarts: () => mocks,
}));

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { RegionStarts } from '@/features/region-world/components/region-starts';
import { Place } from '@/features/region-world/constants';

const { Emodel, Memodel, SingleNeuronCircuit } = ExtendedEntitiesTypeDict;

const shown = (label: string, state: object, activity = 'build') => ({
  start: { activity, workflow: { targetType: label, label } },
  isCounting: false,
  isReady: true,
  isStarting: false,
  missing: [],
  count: 0,
  ...state,
});

describe('RegionStarts', () => {
  it('says how many inputs a workflow has, or which ones are missing', () => {
    mocks.starts = [
      shown('Ion channel', { count: 1922 }),
      shown('Synaptome', { count: 1 }),
      shown('Neuron', { isReady: false, missing: [{ type: Emodel }, { type: Memodel }] }),
      shown('EM mesh', { isReady: false, isCounting: true }),
      shown('Single neuron', {}),
    ];
    render(<RegionStarts regionId="thalamus" hierarchyId="mouse" place={Place.Region} />);

    const buttons = screen.getAllByRole('button');
    expect(buttons.map(({ textContent }) => textContent)).toEqual([
      expect.stringMatching(/^Ion channel1.?922 inputs$/),
      'Synaptome1 input',
      'NeuronMissing: E-model, ME-model',
      'EM mesh',
      'Single neuronInputs could not be counted',
    ]);
    expect(buttons.map((button) => button.hasAttribute('disabled'))).toEqual([
      false,
      false,
      true,
      true,
      false,
    ]);
  });

  it('does not call data missing when it is there but cannot be used', () => {
    const filters = { has_electrical_cell_models: true };
    const missing = [{ type: SingleNeuronCircuit, filters }];
    mocks.starts = [shown('Synaptome', { isReady: false, missing }, 'simulate')];
    render(<RegionStarts regionId="thalamus" hierarchyId="mouse" place={Place.Region} />);

    expect(screen.getByRole('button')).toHaveTextContent('Missing: Synaptome ready to simulate');
  });
});
