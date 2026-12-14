import { describe, expect, it } from 'vitest';

import { SynapseGroupClashKind } from '@/features/scan-config/constants';
import {
  findSynapseGroupClashes,
  inputPopulations,
  isSynapseGroupNameReserved,
  synapseGroupPopulationNames,
} from '@/features/scan-config/helpers';

import type { ParsedCircuitConfig } from '@/features/circuit-nodes/types';

/** a synaptome built by Build Synaptome from an ME-model, with its default group kept */
const synaptomeConfig: ParsedCircuitConfig = {
  nodes: [
    { name: 'neuron', type: 'biophysical', file: 'nodes.h5' },
    { name: 'Synapse_group_0_sources', type: 'virtual', file: 'sources.h5' },
  ],
  edges: [
    {
      name: 'Synapse_group_0_sources__neuron__chemical',
      type: 'chemical',
      file: 'edges.h5',
    },
  ],
  circuitAssetId: 'asset',
  raw: {} as ParsedCircuitConfig['raw'],
};

describe('synapseGroupPopulationNames', () => {
  it.each([
    ['Synapse group 0', 'Synapse_group_0'],
    ['  exc / L5 (proximal)!', 'exc_L5_proximal'],
    ['__a__', 'a'],
    ['***', 'group'],
    ['café 1', 'caf_1'],
  ])('names the populations of %j as obi-one does', (groupKey, safe) => {
    expect(synapseGroupPopulationNames(groupKey, 'neuron')).toEqual({
      source: `${safe}_sources`,
      edge: `${safe}_sources__neuron__chemical`,
    });
  });
});

describe('inputPopulations', () => {
  it('targets the single biophysical population and lists every node and edge population', () => {
    const populations = inputPopulations(synaptomeConfig);

    expect(populations?.target).toBe('neuron');
    expect([...(populations?.existing ?? [])]).toEqual([
      'neuron',
      'Synapse_group_0_sources',
      'Synapse_group_0_sources__neuron__chemical',
    ]);
  });

  it('reads a node population without a type as biophysical, as libsonata does', () => {
    const untyped = {
      ...synaptomeConfig,
      nodes: [
        { name: 'neuron', type: undefined as unknown as string, file: 'nodes.h5' },
        synaptomeConfig.nodes[1],
      ],
    };

    expect(inputPopulations(untyped)?.target).toBe('neuron');
  });

  it('gives nothing when the circuit does not have exactly one biophysical population', () => {
    expect(
      inputPopulations({
        ...synaptomeConfig,
        nodes: synaptomeConfig.nodes.map((node) => ({ ...node, type: 'virtual' })),
      })
    ).toBeUndefined();
  });
});

describe('findSynapseGroupClashes', () => {
  // biome-ignore lint/style/noNonNullAssertion: the fixture has one biophysical population
  const populations = inputPopulations(synaptomeConfig)!;

  it('flags a group whose source population the synaptome already has', () => {
    expect(findSynapseGroupClashes(['Synapse group 0', 'Synapse group 1'], populations)).toEqual([
      { group: 'Synapse group 0', kind: SynapseGroupClashKind.Existing },
    ]);
  });

  it('flags a group whose edge population the synaptome already has', () => {
    const edgeOnly = {
      target: populations.target,
      existing: new Set(['Synapse_group_0_sources__neuron__chemical']),
    };

    expect(findSynapseGroupClashes(['Synapse group 0'], edgeOnly)).toEqual([
      { group: 'Synapse group 0', kind: SynapseGroupClashKind.Existing },
    ]);
  });

  it('flags the second of two groups that map to the same population', () => {
    expect(findSynapseGroupClashes(['exc 1', 'exc_1'], populations)).toEqual([
      { group: 'exc_1', kind: SynapseGroupClashKind.Duplicate },
    ]);
  });

  it('only checks duplicates for an ME-model input, which has no populations yet', () => {
    expect(findSynapseGroupClashes(['Synapse group 0'], undefined)).toEqual([]);
    expect(findSynapseGroupClashes(['a b', 'a_b'], undefined)).toEqual([
      { group: 'a_b', kind: SynapseGroupClashKind.Duplicate },
    ]);
  });

  it('reserves the names whose populations exist', () => {
    expect(isSynapseGroupNameReserved('Synapse group 0', populations)).toBe(true);
    expect(isSynapseGroupNameReserved('Synapse group 1', populations)).toBe(false);
  });
});
