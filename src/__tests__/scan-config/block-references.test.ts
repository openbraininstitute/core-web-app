import { describe, expect, it } from 'vitest';

import { deleteEntry, renameEntry } from '@/features/scan-config/commands';
import {
  blockLabel,
  blockReferenceIndex,
  blocksReferencing,
  referencedBlocks,
} from '@/features/scan-config/components/block-references';
import { ScanConfigUIElementDict } from '@/features/scan-config/types';

import type { Config, ConfigSchema } from '@/features/scan-config/types';

const dictionary = { ui_element: ScanConfigUIElementDict.BlockDictionary };

const schema = {
  properties: {
    initialize: {
      ui_element: ScanConfigUIElementDict.BlockSingle,
      title: 'Initialization',
      properties: {},
    },
    neuron_sets: dictionary,
    timestamps: dictionary,
    stimuli: dictionary,
    recordings: dictionary,
  },
} as unknown as ConfigSchema;

const ref = (block_name: string, block_dict_name = 'neuron_sets') => ({
  block_dict_name,
  block_name,
});

const at = (dictionary: string, name: string) => ({ dictionary, name });

function config(): Config {
  return {
    initialize: { node_set: ref('All'), nested: { inner: ref('Excitatory') } },
    neuron_sets: {
      All: { type: 'PredefinedNeuronSet' },
      Excitatory: { type: 'PredefinedNeuronSet' },
      Combined: {
        combined_with: [
          [ref('All'), 'union'],
          [null, 'difference'],
        ],
      },
      Self: { combined_with: [[ref('Self'), 'union']] },
    },
    timestamps: { T0: { type: 'SingleTimestamp' } },
    stimuli: {
      Clamp: { neuron_set: ref('All'), timestamps: ref('T0', 'timestamps') },
      Pulse: { neuron_set: { block_name: 'Excitatory' }, timestamps: null },
      Twice: { neuron_set: ref('All'), targeted: ref('All') },
      Dangling: { neuron_set: ref('Gone'), timestamps: ref('All', 'timestamps') },
    },
    recordings: { Soma: { config: { neuron_set: ref('Excitatory') } } },
  } as unknown as Config;
}

describe('blocksReferencing', () => {
  it('finds references nested in objects and in combination arrays, in config order', () => {
    expect(blocksReferencing(config(), schema, at('neuron_sets', 'All'))).toEqual([
      at('initialize', ''),
      at('neuron_sets', 'Combined'),
      at('stimuli', 'Clamp'),
      at('stimuli', 'Twice'),
    ]);
  });

  it('matches a reference without block_dict_name on the name', () => {
    expect(blocksReferencing(config(), schema, at('neuron_sets', 'Excitatory'))).toEqual([
      at('initialize', ''),
      at('stimuli', 'Pulse'),
      at('recordings', 'Soma'),
    ]);
  });

  it('keeps dictionaries apart', () => {
    expect(blocksReferencing(config(), schema, at('timestamps', 'T0'))).toEqual([
      at('stimuli', 'Clamp'),
    ]);
  });

  it('never lists a block as using itself', () => {
    expect(blocksReferencing(config(), schema, at('neuron_sets', 'Self'))).toEqual([]);
    expect(referencedBlocks(config(), schema, at('neuron_sets', 'Self'))).toEqual([]);
  });

  it('is empty for an unused block and for a single block', () => {
    expect(blocksReferencing(config(), schema, at('stimuli', 'Clamp'))).toEqual([]);
    expect(blocksReferencing(config(), schema, at('initialize', ''))).toEqual([]);
  });

  it('tolerates a schema without properties', () => {
    expect(blocksReferencing(config(), {} as ConfigSchema, at('neuron_sets', 'All'))).toEqual([]);
  });
});

describe('referencedBlocks', () => {
  it('lists each block referenced, once, in the order of the references', () => {
    expect(referencedBlocks(config(), schema, at('stimuli', 'Clamp'))).toEqual([
      at('neuron_sets', 'All'),
      at('timestamps', 'T0'),
    ]);
    expect(referencedBlocks(config(), schema, at('stimuli', 'Twice'))).toEqual([
      at('neuron_sets', 'All'),
    ]);
  });

  it('lists what a single block references', () => {
    expect(referencedBlocks(config(), schema, at('initialize', ''))).toEqual([
      at('neuron_sets', 'All'),
      at('neuron_sets', 'Excitatory'),
    ]);
  });

  it('skips null and dangling references', () => {
    expect(referencedBlocks(config(), schema, at('neuron_sets', 'Combined'))).toEqual([
      at('neuron_sets', 'All'),
    ]);
    expect(referencedBlocks(config(), schema, at('stimuli', 'Dangling'))).toEqual([]);
  });
});

describe('blockReferenceIndex', () => {
  it('is built once per config snapshot', () => {
    const snapshot = config();
    expect(blockReferenceIndex(snapshot, schema)).toBe(blockReferenceIndex(snapshot, schema));
    expect(blockReferenceIndex(config(), schema)).not.toBe(blockReferenceIndex(snapshot, schema));
  });

  it('has no users left for a deleted block', () => {
    const next = deleteEntry(config(), schema, { dictionary: 'neuron_sets', name: 'All' });
    expect(blocksReferencing(next, schema, at('neuron_sets', 'All'))).toEqual([]);
    expect(referencedBlocks(next, schema, at('stimuli', 'Clamp'))).toEqual([
      at('timestamps', 'T0'),
    ]);
  });

  it('moves the users of a renamed block to its new name', () => {
    const before = blocksReferencing(config(), schema, at('neuron_sets', 'All'));
    const next = renameEntry(config(), schema, {
      dictionary: 'neuron_sets',
      from: 'All',
      to: 'Everyone',
    });
    expect(blocksReferencing(next, schema, at('neuron_sets', 'Everyone'))).toEqual(before);
    expect(blocksReferencing(next, schema, at('neuron_sets', 'All'))).toEqual([]);
  });
});

describe('blockLabel', () => {
  it("is an entry's name, else its root's title, else the root key", () => {
    expect(blockLabel(schema, at('stimuli', 'Clamp'))).toBe('Clamp');
    expect(blockLabel(schema, at('initialize', ''))).toBe('Initialization');
    expect(blockLabel(schema, at('info', ''))).toBe('info');
  });
});
