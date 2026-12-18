import { describe, expect, it } from 'vitest';

import { neuronSetSupport, neuronSetTypesOf } from '@/features/circuit-nodes/neuron-set-block';

import type { NodePopulation } from '@/features/circuit-nodes/types';

const BIOPHYSICAL: NodePopulation = { name: 'S1', type: 'biophysical', file: 'nodes.h5' };
const VIRTUAL: NodePopulation = { name: 'POm', type: 'virtual', file: 'pom.h5' };
const POINT: NodePopulation = { name: 'fly', type: 'point_neuron', file: 'fly.h5' };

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
});
