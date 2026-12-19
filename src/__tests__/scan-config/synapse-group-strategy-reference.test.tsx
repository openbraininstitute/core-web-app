import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { morphologyLocationsColor } from '@/features/scan-config/components/color-by/palette';
import { emphasizedLocationEntry } from '@/features/scan-config/components/model-preview/morphology-locations-block';
import { Reference } from '@/features/scan-config/components/ui-elements/reference';
import { createScanConfigStore } from '@/features/scan-config/store';
import { ScanConfigStoreProvider } from '@/features/scan-config/use-config-store';

import type {
  Config,
  ConfigSchema,
  Reference as ReferenceSchema,
} from '@/features/scan-config/types';

vi.mock('@/features/scan-config/components/hooks/schema', () => ({
  useReferenceTypeDict: () => ({ PlacementReference: [{ configKey: 'morphology_locations' }] }),
  useAllowedBlockTypesByReferenceType: () => ({}),
  useBlockTypeToConfigKey: () => ({}),
}));

const schema = {
  properties: {},
  default_block_reference_labels: { PlacementReference: 'Default placement' },
} as unknown as ConfigSchema;
const referenceSchema = { reference_types: ['PlacementReference'] } as unknown as ReferenceSchema;
const config = {
  morphology_locations: { apical_strategy: { type: 'x' }, basal_strategy: { type: 'x' } },
} as unknown as Config;

function renderReference(value: string | null) {
  return render(
    <ScanConfigStoreProvider store={createScanConfigStore(config)}>
      <Reference
        schema={schema}
        referenceSchema={referenceSchema}
        value={value}
        onChange={() => {}}
        disabled={false}
      />
    </ScanConfigStoreProvider>
  );
}

describe('placement strategy reference in a synapse group', () => {
  it('shows the strategy colour beside its name', () => {
    renderReference('apical_strategy');
    const dot = screen.getByTestId('scan-config-strategy-colour-apical_strategy');
    expect(dot).toHaveStyle({ backgroundColor: morphologyLocationsColor('apical_strategy') });
  });
  it('shows no colour with the default selected', () => {
    renderReference(null);
    expect(screen.queryByTestId(/scan-config-strategy-colour-/)).toBeNull();
  });
});

describe('emphasizedLocationEntry for synapse groups', () => {
  const groups = {
    synapse_groups: {
      g1: { placement_strategy: { block_name: 'apical_strategy' } },
      g2: { placement_strategy: { block_name: 'apical_strategy' } },
      g3: { placement_strategy: { block_name: 'basal_strategy' } },
    },
  };
  const entry = (selectedEntry: string) =>
    emphasizedLocationEntry({
      config: groups,
      selectedRootElement: 'synapse_groups',
      selectedEntry,
    });

  it('gives groups sharing a strategy the same highlighted entry and colour', () => {
    expect(entry('g1')).toBe('apical_strategy');
    expect(entry('g2')).toBe(entry('g1'));
    expect(morphologyLocationsColor(entry('g1') as string)).toBe(
      morphologyLocationsColor(entry('g2') as string)
    );
    expect(entry('g3')).toBe('basal_strategy');
  });
});
