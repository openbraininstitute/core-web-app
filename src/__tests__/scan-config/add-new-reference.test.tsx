import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AddNewEntryProvider } from '@/features/scan-config/components/hooks/create-entry';
import { Reference } from '@/features/scan-config/components/ui-elements/reference';
import { createScanConfigStore } from '@/features/scan-config/store';
import { MiddleColumnContent } from '@/features/scan-config/template/columns';
import { useScanConfigTemplate } from '@/features/scan-config/template/use-scan-config-template';
import {
  ScanConfigErrorsProvider,
  ScanConfigStoreProvider,
} from '@/features/scan-config/use-config-store';

import type {
  Config,
  ConfigSchema,
  Reference as ReferenceSchema,
} from '@/features/scan-config/types';

vi.mock('@/features/scan-config/bridge/editor-context', () => ({
  useScanConfigWorkflowEditorField: () => ({}),
}));
vi.mock('@/features/scan-config/bridge/entity-preview', () => ({
  useSetScanConfigEntityPreview: () => vi.fn(),
}));
vi.mock('@/features/scan-config/hooks/use-config-editing-locked', () => ({
  useScanConfigEditingLocked: () => false,
  resolveScanConfigEditingLocked: () => false,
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

const variant = (type: string, title: string, properties: Record<string, unknown> = {}) => ({
  type: 'object',
  title,
  description: `${title} description`,
  properties: { type: { const: type, default: type }, ...properties },
});
const ref = (title: string, referenceTypes: string[]) => ({
  title,
  ui_element: 'reference',
  reference_types: referenceTypes,
});
const dict = (title: string, singular: string, referenceTypes: string[], oneOf: unknown[]) => ({
  title,
  singular_name: singular,
  ui_element: 'block_dictionary',
  reference_types: referenceTypes,
  additionalProperties: { oneOf },
});

const schema = {
  type: 'object',
  default_block_reference_labels: {
    LocationsReference: 'Default locations',
    SynapticModelReference: 'No model',
    DistributionReference: 'Use model default',
    TimestampsReference: 'Default timestamps',
  },
  properties: {
    type: { const: 'BuildScanConfig' },
    morphology_locations: dict(
      'Morphology locations',
      'Morphology location',
      ['LocationsReference'],
      [variant('RandomLocations', 'Random locations')]
    ),
    synaptic_models: dict(
      'Synaptic models',
      'Synaptic model',
      ['SynapticModelReference'],
      [
        variant('ModelA', 'Model A', {
          distribution: ref('Distribution', ['DistributionReference']),
        }),
      ]
    ),
    distributions: dict(
      'Distributions',
      'Distribution',
      ['DistributionReference'],
      [variant('Gamma', 'Gamma'), variant('Normal', 'Normal')]
    ),
    synapse_groups: dict(
      'Synapse groups',
      'Synapse group',
      [],
      [
        variant('Group', 'Group', {
          placement_strategy: ref('Place synapses at', ['LocationsReference']),
          synaptic_model: ref('Using synaptic model', ['SynapticModelReference']),
        }),
      ]
    ),
    timestamps: dict(
      'Timestamps',
      'Timestamps',
      ['TimestampsReference'],
      [variant('Single', 'Single')]
    ),
    stimuli: dict(
      'Stimuli',
      'Stimulus',
      [],
      [variant('Pulse', 'Pulse', { timestamps: ref('Timestamps', ['TimestampsReference']) })]
    ),
  },
} as unknown as ConfigSchema;

const baseConfig = (): Config =>
  ({
    morphology_locations: { 'Loc 0': { type: 'RandomLocations' } },
    synaptic_models: { 'Model 0': { type: 'ModelA', distribution: null } },
    distributions: { 'Dist 0': { type: 'Gamma' } },
    synapse_groups: {
      'Synapse group 0': { type: 'Group', placement_strategy: null, synaptic_model: null },
    },
    timestamps: {},
    stimuli: { 'Stim 0': { type: 'Pulse', timestamps: null } },
  }) as unknown as Config;

const reference = (name: string, dict: string) => ({ block_name: name, block_dict_name: dict });

function mount(initialConfig: Config = baseConfig()) {
  const hook = renderHook(() =>
    useScanConfigTemplate({ schema, schemaName: 'build', initialConfig } as never)
  );
  const view = render(<Form hook={hook} />);
  return { hook, view };
}

/** The real middle column, re-rendered from the template state on every change. */
function Form({
  hook,
}: {
  hook: { result: { current: ReturnType<typeof useScanConfigTemplate> } };
}) {
  // re-read the hook's latest state each render
  return <FormInner hook={hook} />;
}
function FormInner({
  hook,
}: {
  hook: { result: { current: ReturnType<typeof useScanConfigTemplate> } };
}) {
  const state = hook.result.current;
  return (
    <ScanConfigStoreProvider store={state.configStore}>
      <ScanConfigErrorsProvider schema={schema}>
        <MiddleColumnContent props={{ schema, schemaName: 'build' } as never} state={state} />
      </ScanConfigErrorsProvider>
    </ScanConfigStoreProvider>
  );
}

function open(hook: ReturnType<typeof mount>['hook'], root: string, entry: string) {
  act(() => {
    const s = hook.result.current;
    s.setSelectedRootElement(root);
    s.setSelectedEntry(entry);
    s.setEditing(true);
  });
}
function rerender(m: ReturnType<typeof mount>) {
  m.view.rerender(<Form hook={m.hook} />);
}
/** The select of the field titled `title` in the open form. */
function field(title: string) {
  const label = screen.getAllByText(title).at(-1) as HTMLElement;
  let node: HTMLElement | null = label;
  while (node && !node.querySelector('[data-scan-config-block-element="reference"]')) {
    node = node.parentElement;
  }
  return within(node as HTMLElement).getByRole('combobox');
}
function choose(m: ReturnType<typeof mount>, title: string, option: string) {
  rerender(m);
  const select = field(title);
  fireEvent.mouseDown(select);
  const options = document.querySelectorAll('[data-scan-config-option-of]');
  const hit = [...options].find(
    (o) => o.getAttribute('data-testid') === `scan-config-option-${option}`
  );
  fireEvent.click(hit as Element);
  rerender(m);
}
const optionTexts = (title: string) => {
  fireEvent.mouseDown(field(title));
  return [...document.querySelectorAll('[data-scan-config-option-of]')].map((o) => o.textContent);
};
const group = (hook: ReturnType<typeof mount>['hook'], name = 'Synapse group 0') =>
  (
    hook.result.current.configStore.getSnapshot().synapse_groups as Record<
      string,
      Record<string, unknown>
    >
  )[name];

describe('Add new… in a reference dropdown', () => {
  it('is the last option of a block-dictionary reference, with the default first', () => {
    const m = mount();
    open(m.hook, 'synapse_groups', 'Synapse group 0');
    rerender(m);
    const texts = optionTexts('Place synapses at');
    expect(texts[0]).toBe('Default locations');
    expect(texts.at(-1)).toBe('Add new…');
    expect(texts).toContain('Loc 0');
  });

  it('opens the variant picker of the referenced section', () => {
    const m = mount();
    open(m.hook, 'synapse_groups', 'Synapse group 0');
    choose(m, 'Using synaptic model', '__add_new__');
    expect(m.hook.result.current.selectedRootElement).toBe('synaptic_models');
    expect(m.hook.result.current.selectedEntry).toBe('');
    expect(screen.getByTestId('scan-config-variant-ModelA')).toBeInTheDocument();
    // nothing written yet
    expect(group(m.hook).synaptic_model).toBeNull();
  });

  it.each([
    [
      'Place synapses at',
      'morphology_locations',
      'RandomLocations',
      'placement_strategy',
      'Morphology location 1',
    ],
    ['Using synaptic model', 'synaptic_models', 'ModelA', 'synaptic_model', 'Synaptic model 1'],
  ])('%s: picking a variant creates the block, fills the field and stays on the new block', (title, root, type, key, _name) => {
    const m = mount();
    const before = structuredClone(baseConfig());
    open(m.hook, 'synapse_groups', 'Synapse group 0');
    choose(m, title, '__add_new__');
    fireEvent.click(screen.getByTestId(`scan-config-variant-${type}`));
    rerender(m);
    const { selectedRootElement, selectedEntry, editing } = m.hook.result.current;
    const config = m.hook.result.current.configStore.getSnapshot();
    const created = Object.keys(config[root] as object).filter(
      (k) => !(k in (before[root] as object))
    );
    expect(created).toHaveLength(1);
    expect((config[root] as Record<string, { type: string }>)[created[0]].type).toBe(type);
    expect(group(m.hook)[key]).toEqual(reference(created[0], root));
    expect(selectedRootElement).toBe(root);
    expect(selectedEntry).toBe(created[0]);
    expect(editing).toBe(true);
    // the other field and every other block are untouched
    const other = key === 'synaptic_model' ? 'placement_strategy' : 'synaptic_model';
    expect(group(m.hook)[other]).toBeNull();
    for (const k of Object.keys(before).filter((k) => k !== root && k !== 'synapse_groups')) {
      expect(config[k]).toEqual(before[k]);
    }
  });

  it('works for a distribution reference in a synaptic model', () => {
    const m = mount();
    open(m.hook, 'synaptic_models', 'Model 0');
    choose(m, 'Distribution', '__add_new__');
    expect(m.hook.result.current.selectedRootElement).toBe('distributions');
    fireEvent.click(screen.getByTestId('scan-config-variant-Normal'));
    rerender(m);
    const { selectedEntry } = m.hook.result.current;
    const config = m.hook.result.current.configStore.getSnapshot();
    const model = (config.synaptic_models as Record<string, Record<string, unknown>>)['Model 0'];
    expect(model.distribution).toEqual(reference(selectedEntry, 'distributions'));
    expect((config.distributions as Record<string, { type: string }>)[selectedEntry].type).toBe(
      'Normal'
    );
    expect(
      (config.distributions as object) && Object.keys(config.distributions as object)
    ).toHaveLength(2);
  });

  it('works in another workflow (a stimulus pointing at timestamps)', () => {
    const m = mount();
    open(m.hook, 'stimuli', 'Stim 0');
    choose(m, 'Timestamps', '__add_new__');
    expect(m.hook.result.current.selectedRootElement).toBe('timestamps');
    // a single variant still shows the picker, as the section's Add does
    fireEvent.click(screen.getByTestId('scan-config-variant-Single'));
    rerender(m);
    const { selectedEntry } = m.hook.result.current;
    const config = m.hook.result.current.configStore.getSnapshot();
    expect(
      (config.stimuli as Record<string, Record<string, unknown>>)['Stim 0'].timestamps
    ).toEqual(reference(selectedEntry, 'timestamps'));
  });

  it('leaves the reference alone when the user navigates away from the picker', () => {
    const m = mount();
    const before = structuredClone(m.hook.result.current.configStore.getSnapshot());
    open(m.hook, 'synapse_groups', 'Synapse group 0');
    choose(m, 'Using synaptic model', '__add_new__');
    open(m.hook, 'synapse_groups', 'Synapse group 0');
    expect(m.hook.result.current.configStore.getSnapshot()).toEqual(before);
    // a later, unrelated visit to that section does not pick up the abandoned request
    open(m.hook, 'synaptic_models', 'Model 0');
    expect(m.hook.result.current.configStore.getSnapshot()).toEqual(before);
    expect(group(m.hook).synaptic_model).toBeNull();
  });
});

describe('the pending Add new… request', () => {
  it('is handed out once, and only to the picker of the dictionary it asked for', () => {
    const m = mount();
    const onCreated = vi.fn();
    act(() => m.hook.result.current.addNewEntry('synaptic_models', onCreated));
    expect(m.hook.result.current.takeAddNewRequest('distributions')).toBeNull();
    expect(m.hook.result.current.takeAddNewRequest('synaptic_models')?.onCreated).toBe(onCreated);
    expect(m.hook.result.current.takeAddNewRequest('synaptic_models')).toBeNull();
  });
  it('is dropped when the form moves off its picker', () => {
    const m = mount();
    act(() => m.hook.result.current.addNewEntry('synaptic_models', vi.fn()));
    open(m.hook, 'synapse_groups', 'Synapse group 0');
    expect(m.hook.result.current.takeAddNewRequest('synaptic_models')).toBeNull();
  });
});

describe('Add new… availability', () => {
  const referenceSchema = {
    reference_types: ['SynapticModelReference'],
  } as unknown as ReferenceSchema;
  const renderRef = ({
    disabled = false,
    provider = true,
    sch = schema,
  }: {
    disabled?: boolean;
    provider?: boolean;
    sch?: ConfigSchema;
  } = {}) => {
    const select = (
      <Reference
        schema={sch}
        referenceSchema={referenceSchema}
        value={null}
        onChange={() => {}}
        disabled={disabled}
      />
    );
    return render(
      <ScanConfigStoreProvider store={createScanConfigStore(baseConfig())}>
        {provider ? <AddNewEntryProvider value={vi.fn()}>{select}</AddNewEntryProvider> : select}
      </ScanConfigStoreProvider>
    );
  };
  const options = () => {
    fireEvent.mouseDown(screen.getByRole('combobox'));
    return [...document.querySelectorAll('[data-scan-config-option-of]')].map((o) => o.textContent);
  };

  it('is offered when editable and creation is available', () => {
    renderRef();
    expect(options()).toEqual(['No model', 'Model 0', 'Add new…']);
  });
  it('is not offered without a creation provider', () => {
    renderRef({ provider: false });
    expect(options()).toEqual(['No model', 'Model 0']);
  });
  it('is not offered when the form is locked', () => {
    renderRef({ disabled: true });
    // a disabled select does not open; the option is simply not part of its options
    fireEvent.mouseDown(screen.getByRole('combobox'));
    expect(document.querySelector('[data-testid="scan-config-option-__add_new__"]')).toBeNull();
  });
  it('is not offered when the referenced section is not a block dictionary', () => {
    const flat = {
      ...schema,
      properties: { ...schema.properties, synaptic_models: { ui_element: 'block_single' } },
    } as unknown as ConfigSchema;
    renderRef({ sch: flat });
    expect(options().join()).not.toContain('Add new…');
  });
  it('is not offered when the field can point at several sections', () => {
    const several = { reference_types: ['SynapticModelReference', 'DistributionReference'] };
    render(
      <ScanConfigStoreProvider store={createScanConfigStore(baseConfig())}>
        <AddNewEntryProvider value={vi.fn()}>
          <Reference
            schema={schema}
            referenceSchema={several as unknown as ReferenceSchema}
            value={null}
            onChange={() => {}}
            disabled={false}
          />
        </AddNewEntryProvider>
      </ScanConfigStoreProvider>
    );
    expect(options().join()).not.toContain('Add new…');
  });
});
