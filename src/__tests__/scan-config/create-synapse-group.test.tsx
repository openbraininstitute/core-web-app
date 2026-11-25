import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { buildBlockDefaults } from '@/features/scan-config/components/hooks/block-defaults';
import { CreateEntryProvider } from '@/features/scan-config/components/hooks/create-entry';
import { nextEntryName } from '@/features/scan-config/components/hooks/entry-name';
import { CreateSynapseGroup } from '@/features/scan-config/components/ui-blocks/create-synapse-group';
import { createScanConfigStore } from '@/features/scan-config/store';
import { useScanConfigTemplate } from '@/features/scan-config/template/use-scan-config-template';
import { ScanConfigStoreProvider } from '@/features/scan-config/use-config-store';

import type { Config, ConfigSchema } from '@/features/scan-config/types';

vi.mock('@/features/scan-config/bridge/editor-context', () => ({
  useScanConfigWorkflowEditorField: () => ({}),
}));
vi.mock('@/features/scan-config/bridge/entity-preview', () => ({
  useSetScanConfigEntityPreview: () => vi.fn(),
}));
vi.mock('@/features/scan-config/hooks/use-config-editing-locked', () => ({
  useScanConfigEditingLocked: () => false,
}));
vi.mock('@/features/scan-config/hooks/use-default-validation-targets', () => ({
  useDefaultValidationTargets: () => undefined,
}));
vi.mock('@/features/scan-config/hooks/use-scan-config-tab', () => ({
  useScanConfigTab: () => ['config', vi.fn()],
}));
vi.mock('@/services/ai-agent', () => ({
  useAgentState: () => ({}),
  useAIConfig: () => ({}),
}));
vi.mock('@/features/ai-assistant/chat/use-last-message-diff-bar', async () => {
  const { atom } = await import('jotai');
  return { diffBarDataAtom: atom(null) };
});
vi.mock(
  '@/features/ai-assistant/message-item/collapsible-message/collapsible-message',
  async () => {
    const { atom } = await import('jotai');
    return { showRestoreAtom: atom(false) };
  }
);

const GROUP_VARIANT = {
  type: 'object',
  title: 'Synapse group',
  properties: {
    type: { const: 'SynapticModelPlacer' },
    placement_strategy: {
      ui_element: 'reference',
      reference_types: ['MorphologyLocationsReference'],
    },
    synaptic_model: { ui_element: 'reference', reference_types: ['SynapticModelReference'] },
  },
};
const schema = {
  type: 'object',
  properties: {
    morphology_locations: {
      ui_element: 'block_dictionary',
      singular_name: 'Morphology Location',
      additionalProperties: { oneOf: [{ type: 'object' }] },
    },
    synapse_groups: {
      ui_element: 'block_dictionary',
      singular_name: 'Synapse Group',
      additionalProperties: { oneOf: [GROUP_VARIANT] },
    },
  },
} as unknown as ConfigSchema;

const SWEEP = {
  type: 'RandomMorphologyLocations',
  number_of_locations: [5, 10],
  random_seed: [1, 2],
};
const EXPLICIT = { type: 'ExplicitLocations', rows: [{ section_index: 1, offset: 0.5 }] };
const baseConfig = (): Config =>
  ({
    initialize: { circuit: 'c' },
    morphology_locations: { 'Gen 0': SWEEP, 'Explicit 0': EXPLICIT },
    synapse_groups: {
      'Synapse group 0': {
        type: 'SynapticModelPlacer',
        placement_strategy: null,
        synaptic_model: null,
      },
    },
  }) as unknown as Config;

const reference = (name: string) => ({ block_name: name, block_dict_name: 'morphology_locations' });

function mountTemplate(config: Config) {
  const hook = renderHook(() =>
    useScanConfigTemplate({ schema, schemaName: 'build', initialConfig: config } as never)
  );
  return { hook, config: () => hook.result.current.configStore.getSnapshot() };
}

/** `CreateSynapseGroup` inside the template's providers. */
function Group({
  hook,
  entry,
  disabled = false,
  schema: groupSchema = schema,
}: {
  hook: { result: { current: ReturnType<typeof useScanConfigTemplate> } };
  entry: string;
  disabled?: boolean;
  schema?: ConfigSchema;
}) {
  return (
    <ScanConfigStoreProvider store={hook.result.current.configStore}>
      <CreateEntryProvider value={hook.result.current.createEntry}>
        <CreateSynapseGroup schema={groupSchema} entry={entry} disabled={disabled} />
      </CreateEntryProvider>
    </ScanConfigStoreProvider>
  );
}

describe('Create synapse group from a morphology-location block', () => {
  it('is labelled as the next step, not as a creation', () => {
    const { hook } = mountTemplate(baseConfig());
    render(
      <CreateEntryProvider value={hook.result.current.createEntry}>
        <CreateSynapseGroup
          schema={schema}
          config={hook.result.current.config}
          entry="Gen 0"
          disabled={false}
        />
      </CreateEntryProvider>
    );
    const button = screen.getByTestId('scan-config-create-synapse-group');
    expect(button).toHaveTextContent('Assign synaptic model…');
    expect(button).toHaveAttribute('title', 'Assign a synaptic model to these locations');
  });

  it.each([
    'Gen 0',
    'Explicit 0',
  ])('creates a group referencing %s, opened, leaving the rest alone', (entry) => {
    const { hook, config: current } = mountTemplate(baseConfig());
    const before = structuredClone(current());
    const view = render(<Group hook={hook} entry={entry} />);
    fireEvent.click(screen.getByTestId('scan-config-create-synapse-group'));
    view.unmount();

    const config = current();
    const { selectedRootElement, selectedEntry, editing } = hook.result.current;
    const groups = config.synapse_groups as Record<string, Record<string, unknown>>;
    expect(Object.keys(groups)).toEqual(['Synapse group 0', 'Synapse group 1']);
    const created = groups['Synapse group 1'];
    expect(created.placement_strategy).toEqual(reference(entry));
    expect(created.synaptic_model).toBeNull();
    expect(selectedRootElement).toBe('synapse_groups');
    expect(selectedEntry).toBe('Synapse group 1');
    expect(editing).toBe(true);
    // nothing else changed, sweep lists included
    expect(config.morphology_locations).toEqual(before.morphology_locations);
    expect(config.initialize).toEqual(before.initialize);
    expect(groups['Synapse group 0']).toEqual(
      (before.synapse_groups as Record<string, unknown>)['Synapse group 0']
    );
    expect(
      (config.morphology_locations as Record<string, typeof SWEEP>)['Gen 0'].random_seed
    ).toEqual([1, 2]);
  });

  it('serialises like a manual group once the block is picked', () => {
    const { hook, config: current } = mountTemplate(baseConfig());
    // manual: the variant picker builds defaults and names with the same helper, then the
    // reference select writes `{ block_name, block_dict_name }`
    const manualName = nextEntryName(
      schema,
      'synapse_groups',
      new Set(['Synapse group 0', 'Gen 0', 'Explicit 0']),
      GROUP_VARIANT as never
    );
    const manual = {
      ...buildBlockDefaults(GROUP_VARIANT as never),
      placement_strategy: reference('Gen 0'),
    };
    const view = render(<Group hook={hook} entry="Gen 0" />);
    fireEvent.click(screen.getByTestId('scan-config-create-synapse-group'));
    view.unmount();
    const groups = current().synapse_groups as Record<string, unknown>;
    expect(hook.result.current.selectedEntry).toBe(manualName);
    expect(groups[manualName]).toEqual(manual);
  });

  it('skips a name already taken, as manual creation does', () => {
    const { hook, config: current } = mountTemplate(baseConfig());
    const click = () => {
      const view = render(<Group hook={hook} entry="Gen 0" />);
      fireEvent.click(screen.getByTestId('scan-config-create-synapse-group'));
      view.unmount();
    };
    click();
    click();
    expect(Object.keys(current().synapse_groups as object)).toEqual([
      'Synapse group 0',
      'Synapse group 1',
      'Synapse group 2',
    ]);
  });

  it('is absent without a synapse_groups dictionary, when locked, or outside the template', () => {
    const noGroupsSchema = {
      properties: { morphology_locations: schema.properties.morphology_locations },
    } as unknown as ConfigSchema;
    const withStore = (ui: React.ReactNode, config: Config, provide = true) => (
      <ScanConfigStoreProvider store={createScanConfigStore(config)}>
        {provide ? <CreateEntryProvider value={vi.fn()}>{ui}</CreateEntryProvider> : ui}
      </ScanConfigStoreProvider>
    );
    const { container, rerender } = render(
      withStore(<CreateSynapseGroup schema={noGroupsSchema} entry="a" disabled={false} />, {
        morphology_locations: {},
      } as Config)
    );
    expect(container).toBeEmptyDOMElement();
    rerender(withStore(<CreateSynapseGroup schema={schema} entry="a" disabled />, baseConfig()));
    expect(container).toBeEmptyDOMElement();
    rerender(
      withStore(
        <CreateSynapseGroup schema={schema} entry="a" disabled={false} />,
        baseConfig(),
        false
      )
    );
    expect(container).toBeEmptyDOMElement();
  });
  it('is absent when the config has no synapse_groups dictionary', () => {
    const { container } = render(
      <ScanConfigStoreProvider
        store={createScanConfigStore({ morphology_locations: {} } as Config)}
      >
        <CreateEntryProvider value={vi.fn()}>
          <CreateSynapseGroup schema={schema} entry="a" disabled={false} />
        </CreateEntryProvider>
      </ScanConfigStoreProvider>
    );
    expect(container).toBeEmptyDOMElement();
  });
});
