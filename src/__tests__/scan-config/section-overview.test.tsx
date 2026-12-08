import { fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { RootElement } from '@/features/scan-config/components/root-element';
import { showsSectionOverview } from '@/features/scan-config/components/ui-blocks/section-overview';
import { createScanConfigStore } from '@/features/scan-config/store';
import { MiddleColumnContent } from '@/features/scan-config/template/columns';
import {
  ScanConfigErrorsProvider,
  ScanConfigStoreProvider,
} from '@/features/scan-config/use-config-store';
import { expandedRootElementsAtom } from '@/state/config-highlights';

import type { Config, ConfigSchema } from '@/features/scan-config/types';

vi.mock('@/services/ai-agent', () => ({
  useAIConfig: () => ({ isChatReady: true, aiConfig: undefined }),
}));
// The real middle panel is out of scope: it only has to show which block, if any, it was given.
vi.mock('@/features/scan-config/components/ui-columns', () => ({
  Left: () => null,
  Middle: ({ selectedRootElement, selectedEntry }: Record<string, string>) =>
    selectedEntry ? (
      <div data-testid="block-form">{`${selectedRootElement}/${selectedEntry}`}</div>
    ) : (
      <div data-testid="variant-picker">{selectedRootElement}</div>
    ),
}));

const SECTIONS = {
  morphology_locations: { title: 'Morphology locations', singular: 'Morphology Location' },
  synaptic_models: { title: 'Synaptic models', singular: 'Synaptic Model' },
  distributions: { title: 'Distributions', singular: 'Distribution' },
  synapse_groups: { title: 'Synapse groups', singular: 'Synapse Group' },
} as const;
type Key = keyof typeof SECTIONS;
const KEYS = Object.keys(SECTIONS) as Key[];
const description = (key: string) => `Scientific purpose of ${key}.`;

const schema = {
  type: 'object',
  properties: Object.fromEntries(
    KEYS.map((key) => [
      key,
      {
        ui_element: 'block_dictionary',
        title: SECTIONS[key].title,
        description: description(key),
        singular_name: SECTIONS[key].singular,
        reference_types: [],
        additionalProperties: { oneOf: [] },
      },
    ])
  ),
} as unknown as ConfigSchema;

/** A single root block's row, over a store holding `initial`, for rows that are not dictionaries. */
function renderRow(schemaOfRow: ConfigSchema, key: string, handlers: Record<string, unknown> = {}) {
  return render(
    <Provider>
      <ScanConfigStoreProvider store={createScanConfigStore({ [key]: {} })}>
        <ScanConfigErrorsProvider schema={ISSUES_SCHEMA}>
          <RootElement
            schema={schemaOfRow}
            rootElement={key}
            rootElementSchema={schemaOfRow.properties?.[key] as never}
            selectedRootElement=""
            setSelectedRootElement={vi.fn()}
            campaignId=""
            loading={false}
            selectedEntry=""
            setSelectedEntry={vi.fn()}
            setEditing={vi.fn()}
            newKey=""
            setNewKey={vi.fn()}
            isEditingKey={false}
            setIsEditingKey={vi.fn()}
            selectedMechanismsTab=""
            setSelectedMechanismsTab={vi.fn()}
            {...handlers}
          />
        </ScanConfigErrorsProvider>
      </ScanConfigStoreProvider>
    </Provider>
  );
}

/** What the form's issues are checked against: none, the rows' kinds having no blocks to check. */
const ISSUES_SCHEMA = { type: 'object' } as unknown as ConfigSchema;

const spies = { setEditing: vi.fn(), setSelectedEntry: vi.fn(), setSelectedRootElement: vi.fn() };

function Host({
  initial,
  readOnly,
  jotai,
  onClose,
}: {
  initial: Config;
  readOnly?: boolean;
  jotai?: ReturnType<typeof createStore>;
  onClose?: () => void;
}) {
  const [store] = useState(() => createScanConfigStore(initial));
  const [ownJotai] = useState(() => createStore());
  const [root, setRoot] = useState('');
  const [entry, setEntry] = useState('');
  const [editing, setEditing] = useState(false);
  const props = { schema, readOnly } as never;
  const selectRoot = (next: string) => {
    spies.setSelectedRootElement(next);
    setRoot(next);
  };
  const selectEntry = (next: string) => {
    spies.setSelectedEntry(next);
    setEntry(next);
  };
  const edit = (next: boolean | ((previous: boolean) => boolean)) => {
    spies.setEditing(next);
    setEditing(next);
  };
  const state = {
    selectedSchema: root ? schema.properties?.[root] : undefined,
    selectedRootElement: root,
    selectedEntry: entry,
    editing,
    setEditing: edit,
    campaignId: '',
    loading: false,
    openBlock: vi.fn(),
    createEntry: vi.fn(),
    setNewKey: vi.fn(),
    setIsEditingKey: vi.fn(),
  } as never;
  return (
    <Provider store={jotai ?? ownJotai}>
      <ScanConfigStoreProvider store={store}>
        <ScanConfigErrorsProvider schema={ISSUES_SCHEMA}>
          {KEYS.map((key) => (
            <RootElement
              key={key}
              schema={schema}
              rootElement={key}
              rootElementSchema={schema.properties?.[key] as never}
              selectedRootElement={root}
              setSelectedRootElement={selectRoot}
              campaignId=""
              loading={false}
              selectedEntry={entry}
              setSelectedEntry={selectEntry}
              setEditing={edit}
              readOnly={readOnly}
              newKey=""
              setNewKey={vi.fn()}
              isEditingKey={false}
              setIsEditingKey={vi.fn()}
              selectedMechanismsTab=""
              setSelectedMechanismsTab={vi.fn()}
              formShown
            />
          ))}
          <MiddleColumnContent props={props} state={state} onClose={onClose} />
          <output data-testid="config-snapshot">{JSON.stringify(store.getSnapshot())}</output>
        </ScanConfigErrorsProvider>
      </ScanConfigStoreProvider>
    </Provider>
  );
}

const config = (): Config => ({
  morphology_locations: { loc_a: { type: 'RandomLocations' } },
  synaptic_models: {},
  distributions: {},
  synapse_groups: {},
});

describe('section overview', () => {
  it.each(KEYS)('shows the schema description when %s is selected', (key) => {
    render(<Host initial={config()} />);
    fireEvent.click(screen.getByTestId(`scan-config-root-element-${key}`));
    const overview = screen.getByTestId(`scan-config-section-overview-${key}`);
    expect(overview).toHaveTextContent(SECTIONS[key].title);
    expect(overview).toHaveTextContent(description(key));
    expect(screen.queryByTestId('block-form')).toBeNull();
  });

  it('guides an empty section to its first block', () => {
    render(<Host initial={config()} />);
    fireEvent.click(screen.getByTestId('scan-config-root-element-synaptic_models'));
    expect(
      screen.getByTestId('scan-config-section-overview-guidance-synaptic_models')
    ).toHaveTextContent('Add a synaptic model to begin');
  });

  it('opens the variant picker from the overview Add button', () => {
    render(<Host initial={config()} />);
    fireEvent.click(screen.getByTestId('scan-config-root-element-synapse_groups'));
    fireEvent.click(screen.getByTestId('scan-config-section-overview-add-synapse_groups'));
    expect(screen.getByTestId('variant-picker')).toHaveTextContent('synapse_groups');
    expect(screen.queryByTestId('scan-config-section-overview-synapse_groups')).toBeNull();
  });

  it('offers no Add button when editing is not allowed', () => {
    render(<Host initial={config()} readOnly />);
    fireEvent.click(screen.getByTestId('scan-config-root-element-synapse_groups'));
    expect(screen.queryByTestId('scan-config-section-overview-add-synapse_groups')).toBeNull();
  });

  it('shows a block form for a block, and the overview again for its section name', () => {
    render(<Host initial={config()} />);
    fireEvent.click(screen.getByTestId('scan-config-root-element-morphology_locations'));
    fireEvent.click(screen.getByTestId('scan-config-root-element-toggle-morphology_locations'));
    fireEvent.click(screen.getByText('loc_a'));
    expect(screen.getByTestId('block-form')).toHaveTextContent('morphology_locations/loc_a');
    fireEvent.click(screen.getByTestId('scan-config-root-element-morphology_locations'));
    expect(screen.queryByTestId('block-form')).toBeNull();
    expect(
      screen.getByTestId('scan-config-section-overview-morphology_locations')
    ).toBeInTheDocument();
  });

  it('keeps an active block form when sections are expanded or collapsed', () => {
    render(<Host initial={config()} />);
    fireEvent.click(screen.getByTestId('scan-config-root-element-toggle-morphology_locations'));
    fireEvent.click(screen.getByText('loc_a'));
    const toggle = (key: Key) =>
      fireEvent.click(screen.getByTestId(`scan-config-root-element-toggle-${key}`));
    toggle('synaptic_models');
    toggle('morphology_locations');
    toggle('morphology_locations');
    expect(screen.getByTestId('block-form')).toHaveTextContent('morphology_locations/loc_a');
    expect(screen.getByTestId('scan-config-root-element-toggle-synaptic_models')).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });

  it('never changes the config while navigating', () => {
    const initial = config();
    render(<Host initial={initial} />);
    for (const key of KEYS) {
      fireEvent.click(screen.getByTestId(`scan-config-root-element-${key}`));
      fireEvent.click(screen.getByTestId(`scan-config-root-element-toggle-${key}`));
    }
    expect(screen.getByTestId('config-snapshot')).toHaveTextContent(JSON.stringify(config()));
  });

  it('shows nothing for a section whose schema has no description', () => {
    const bare = structuredClone(schema) as unknown as { properties: Record<string, object> };
    delete (bare.properties.distributions as { description?: string }).description;
    const original = schema.properties;
    (schema as { properties: unknown }).properties = bare.properties;
    try {
      render(<Host initial={config()} />);
      fireEvent.click(screen.getByTestId('scan-config-root-element-distributions'));
      expect(screen.queryByTestId('scan-config-section-overview-distributions')).toBeNull();
    } finally {
      (schema as { properties: unknown }).properties = original;
    }
  });

  it('keeps single-block roots as they were: click selects and opens the form', () => {
    const singleSchema = {
      type: 'object',
      properties: {
        info: { ui_element: 'block_single', title: 'Info', description: 'About the run.' },
      },
    } as unknown as ConfigSchema;
    const setSelectedRootElement = vi.fn();
    const setEditing = vi.fn();
    renderRow(singleSchema, 'info', { setSelectedRootElement, setEditing });
    expect(screen.queryByTestId('scan-config-root-element-toggle-info')).toBeNull();
    fireEvent.click(screen.getByTestId('scan-config-root-element-info'));
    expect(setSelectedRootElement).toHaveBeenCalledWith('info');
    expect(setEditing).toHaveBeenCalledWith(true);
  });

  it('expands and collapses only through the chevron, never touching the selection', () => {
    const jotai = createStore();
    render(<Host initial={config()} jotai={jotai} />);
    spies.setEditing.mockClear();
    spies.setSelectedEntry.mockClear();
    spies.setSelectedRootElement.mockClear();
    const toggle = screen.getByTestId('scan-config-root-element-toggle-synaptic_models');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveAttribute('aria-label', 'Expand Synaptic models');
    fireEvent.click(toggle);
    expect(jotai.get(expandedRootElementsAtom).has('synaptic_models')).toBe(true);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveAttribute('aria-label', 'Collapse Synaptic models');
    fireEvent.click(toggle);
    expect(jotai.get(expandedRootElementsAtom).has('synaptic_models')).toBe(false);
    expect(spies.setEditing).not.toHaveBeenCalled();
    expect(spies.setSelectedEntry).not.toHaveBeenCalled();
    expect(spies.setSelectedRootElement).not.toHaveBeenCalled();
  });
  it('selects the section from its name, without expanding it', () => {
    const jotai = createStore();
    render(<Host initial={config()} jotai={jotai} />);
    spies.setEditing.mockClear();
    fireEvent.click(screen.getByTestId('scan-config-root-element-synaptic_models'));
    expect(spies.setSelectedRootElement).toHaveBeenLastCalledWith('synaptic_models');
    expect(spies.setSelectedEntry).toHaveBeenLastCalledWith('');
    expect(spies.setEditing).toHaveBeenLastCalledWith(false);
    expect(jotai.get(expandedRootElementsAtom).has('synaptic_models')).toBe(false);
  });
  it('folds away with its close button', () => {
    const onClose = vi.fn();
    render(<Host initial={config()} onClose={onClose} />);
    fireEvent.click(screen.getByTestId('scan-config-root-element-synaptic_models'));
    fireEvent.click(screen.getByTestId('scan-config-close-form'));
    expect(onClose).toHaveBeenCalledOnce();
  });
  it('offers no Add button for a section the config does not have', () => {
    const { synapse_groups: _removed, ...without } = config();
    render(<Host initial={without} />);
    fireEvent.click(screen.getByTestId('scan-config-root-element-synapse_groups'));
    expect(screen.getByTestId('scan-config-section-overview-synapse_groups')).toBeInTheDocument();
    expect(screen.queryByTestId('scan-config-section-overview-add-synapse_groups')).toBeNull();
  });
  describe('showsSectionOverview', () => {
    const picked = { ui_element: 'block_dictionary', description: 'About.' };
    it('is true for a described dictionary picked without a block and not editing', () => {
      expect(
        showsSectionOverview({ editing: false, selectedEntry: '', selectedSchema: picked })
      ).toBe(true);
    });
    it.each([
      ['editing', { editing: true, selectedEntry: '', selectedSchema: picked }],
      ['a block picked', { editing: false, selectedEntry: 'a', selectedSchema: picked }],
      [
        'no description',
        { editing: false, selectedEntry: '', selectedSchema: { ui_element: 'block_dictionary' } },
      ],
      [
        'another kind of root',
        {
          editing: false,
          selectedEntry: '',
          selectedSchema: { ui_element: 'block_single', description: 'x' },
        },
      ],
      ['no schema', { editing: false, selectedEntry: '', selectedSchema: undefined }],
    ])('is false with %s', (_name, input) => {
      expect(showsSectionOverview(input)).toBe(false);
    });
  });
  describe('section tooltip', () => {
    const hover = (testId: string) => {
      const trigger = screen.getByTestId(testId).parentElement as HTMLElement;
      fireEvent.pointerMove(trigger, { pointerType: 'mouse' });
    };

    it('is hidden for a section that shows an overview', async () => {
      render(<Host initial={config()} />);
      hover('scan-config-root-element-synaptic_models');
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(screen.queryByRole('tooltip')).toBeNull();
    });

    it('still shows the description for a section without an overview', async () => {
      const bareSchema = {
        type: 'object',
        properties: {
          info: { ui_element: 'block_single', title: 'Info', description: 'About the run.' },
        },
      } as unknown as ConfigSchema;
      renderRow(bareSchema, 'info');
      hover('scan-config-root-element-info');
      expect(await screen.findByRole('tooltip')).toHaveTextContent('About the run.');
    });
  });
});
