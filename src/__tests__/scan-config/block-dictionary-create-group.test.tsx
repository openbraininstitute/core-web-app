import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CreateEntryProvider } from '@/features/scan-config/components/hooks/create-entry';
import BlockDictionary from '@/features/scan-config/components/ui-blocks/block-dictionary';
import { createScanConfigStore } from '@/features/scan-config/store';
import { ScanConfigStoreProvider } from '@/features/scan-config/use-config-store';

import type { Config, ConfigSchema, IBlockDictionary } from '@/features/scan-config/types';

vi.mock('@/features/scan-config/components/ui-blocks/block', () => ({
  default: () => <div data-testid="block-stub" />,
}));
vi.mock('@/features/scan-config/hooks/use-config-editing-locked', () => ({
  resolveScanConfigEditingLocked: () => false,
}));
vi.mock('@/features/feature-flags', () => ({ useFlag: () => false }));
vi.mock('@/services/ai-agent', () => ({ useAIConfig: () => ({}) }));

const variant = (type: string) => ({ type: 'object', properties: { type: { const: type } } });
const GROUP = {
  type: 'object',
  properties: {
    type: { const: 'SynapticModelPlacer' },
    placement_strategy: { ui_element: 'reference' },
    synaptic_model: { ui_element: 'reference' },
  },
};
const dict = (oneOf: unknown[]) =>
  ({
    ui_element: 'block_dictionary',
    singular_name: 'x',
    additionalProperties: { oneOf },
  }) as unknown as IBlockDictionary;
const schema = {
  type: 'object',
  properties: {
    morphology_locations: dict([
      variant('RandomMorphologyLocations'),
      variant('ExplicitLocations'),
    ]),
    synapse_groups: dict([GROUP]),
  },
} as unknown as ConfigSchema;
const config = {
  morphology_locations: {
    'Gen 0': { type: 'RandomMorphologyLocations', random_seed: [1, 2] },
    'Explicit 0': { type: 'ExplicitLocations' },
  },
  synapse_groups: {
    'Synapse group 0': {
      type: 'SynapticModelPlacer',
      placement_strategy: null,
      synaptic_model: null,
    },
  },
} as unknown as Config;

function mount(root: string, entry: string, cfg: Config = config, sch: ConfigSchema = schema) {
  return render(
    <ScanConfigStoreProvider store={createScanConfigStore(cfg)}>
      <CreateEntryProvider value={vi.fn()}>
        <BlockDictionary
          schema={sch}
          blockDictionarySchema={sch.properties[root] as unknown as IBlockDictionary}
          selectedRootElement={root}
          selectedEntry={entry}
          setSelectedEntry={vi.fn()}
          campaignId="c"
          loading={false}
          entity={null}
          schemaMappingConfig={undefined}
        />
      </CreateEntryProvider>
    </ScanConfigStoreProvider>
  );
}

describe('BlockDictionary create synapse group action', () => {
  it.each(['Gen 0', 'Explicit 0'])('shows the action for morphology-location block %s', (entry) => {
    mount('morphology_locations', entry);
    expect(screen.getByTestId('scan-config-create-synapse-group')).toBeInTheDocument();
  });
  it('is absent for synapse groups and other dictionaries', () => {
    mount('synapse_groups', 'Synapse group 0');
    expect(screen.queryByTestId('scan-config-create-synapse-group')).toBeNull();
  });
  it('is absent when the form has no synapse_groups dictionary', () => {
    const { synapse_groups: _g, ...rest } = config as Record<string, unknown>;
    const sch = {
      properties: { morphology_locations: schema.properties.morphology_locations },
    } as unknown as ConfigSchema;
    mount('morphology_locations', 'Gen 0', rest as unknown as Config, sch);
    expect(screen.queryByTestId('scan-config-create-synapse-group')).toBeNull();
  });
});
