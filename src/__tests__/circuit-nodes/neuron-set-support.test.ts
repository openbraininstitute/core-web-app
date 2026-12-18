import { describe, expect, it } from 'vitest';

import {
  neuronSetSupport,
  neuronSetTypesOf,
  noSetWarning,
} from '@/features/circuit-nodes/neuron-set-block';

import type { NodePopulation } from '@/features/circuit-nodes/types';

const BIOPHYSICAL: NodePopulation = { name: 'S1', type: 'biophysical', file: 'nodes.h5' };
const VIRTUAL: NodePopulation = { name: 'POm', type: 'virtual', file: 'pom.h5' };
const POINT: NodePopulation = { name: 'fly', type: 'point_neuron', file: 'fly.h5' };
// A circuit config may leave `type` out.
const UNTYPED = { name: 'S1', type: undefined, file: 'nodes.h5' } as unknown as NodePopulation;

// As circuit extraction takes them: no set of virtual neurons.
const NON_VIRTUAL = [
  'BiophysicalPopulationPropertyNeuronSet',
  'BiophysicalPopulationIDNeuronSet',
  'PointPopulationPropertyNeuronSet',
  'PointPopulationIDNeuronSet',
  'AllBiophysicalNeurons',
];
const ANY_SET = { refusal: null, byProperties: true, byId: true };

describe('neuronSetTypesOf', () => {
  it('names the sets by the kind of population', () => {
    expect(neuronSetTypesOf(BIOPHYSICAL)).toEqual({
      property: 'BiophysicalPopulationPropertyNeuronSet',
      id: 'BiophysicalPopulationIDNeuronSet',
    });
    expect(neuronSetTypesOf(VIRTUAL).id).toBe('VirtualPopulationIDNeuronSet');
    expect(neuronSetTypesOf(POINT).id).toBe('PointPopulationIDNeuronSet');
  });

  it('names the sets of a population with no type biophysical, as SONATA reads it', () => {
    expect(neuronSetTypesOf(UNTYPED).id).toBe('BiophysicalPopulationIDNeuronSet');
    expect(neuronSetTypesOf({ ...UNTYPED, type: '' }).property).toBe(
      'BiophysicalPopulationPropertyNeuronSet'
    );
  });
});

describe('neuronSetSupport', () => {
  it('takes any set while the form says no types', () => {
    expect(neuronSetSupport(VIRTUAL, undefined)).toEqual(ANY_SET);
    expect(neuronSetSupport(VIRTUAL, [])).toEqual(ANY_SET);
  });

  it('takes a set of a population whose types the form lists', () => {
    expect(neuronSetSupport(BIOPHYSICAL, NON_VIRTUAL)).toEqual(ANY_SET);
    expect(neuronSetSupport(POINT, NON_VIRTUAL)).toEqual(ANY_SET);
  });

  it('refuses a set of a population the form takes none of, and says why', () => {
    expect(neuronSetSupport(VIRTUAL, NON_VIRTUAL)).toEqual({
      refusal: 'This workflow takes no sets of virtual neurons',
      byProperties: false,
      byId: false,
    });
  });

  it('says the cells by id where the form takes no property set of them', () => {
    expect(neuronSetSupport(BIOPHYSICAL, ['BiophysicalPopulationIDNeuronSet'])).toEqual({
      refusal: null,
      byProperties: false,
      byId: true,
    });
  });

  it('takes a set by property values where the form takes no id set of them', () => {
    expect(neuronSetSupport(BIOPHYSICAL, ['BiophysicalPopulationPropertyNeuronSet'])).toEqual({
      refusal: null,
      byProperties: true,
      byId: false,
    });
  });

  it('takes a set of a population with no type where the form takes biophysical sets only', () => {
    expect(
      neuronSetSupport(UNTYPED, [
        'BiophysicalPopulationPropertyNeuronSet',
        'BiophysicalPopulationIDNeuronSet',
      ])
    ).toEqual(ANY_SET);
  });
});

describe('noSetWarning', () => {
  it('asks for a filter where the form takes sets by property values only', () => {
    expect(noSetWarning({ byProperties: true, byId: false }, 1200)).toEqual({
      message: 'No property values pick out these neurons',
      description:
        'This workflow takes sets of them by property values only, and none pick out exactly these 1,200 neurons. Filter by property values instead.',
    });
  });

  it('asks for fewer neurons, and no filter, where the form takes sets by id only', () => {
    expect(noSetWarning({ byProperties: false, byId: true }, 300_000).description).toBe(
      'This workflow takes sets of them by ID only, and an ID neuron set holds at most 250,000. Select fewer.'
    );
  });

  it('asks for fewer neurons or a filter where the form takes both kinds', () => {
    expect(noSetWarning({ byProperties: true, byId: true }, 300_000).description).toMatch(
      /Select fewer, or filter by property values instead\.$/
    );
    expect(noSetWarning(null, 300_000).message).toBe('Too many neurons for an ID neuron set');
  });
});
