import { fireEvent, render, screen } from '@testing-library/react';
import { Provider as JotaiProvider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import BlockDictionaryEntries from '@/features/scan-config/components/block-dictionary-entries';
import { createScanConfigStore } from '@/features/scan-config/store';
import {
  ScanConfigErrorsProvider,
  ScanConfigStoreProvider,
} from '@/features/scan-config/use-config-store';

import type { ReactNode } from 'react';
import type { Config, ConfigSchema, IBlockDictionary } from '@/features/scan-config/types';

// the component only reads `additionalProperties.oneOf` off the schema, so a stub does
const ROOT_ELEMENT_SCHEMA = {
  additionalProperties: { oneOf: [] },
} as unknown as IBlockDictionary;

const ROOT_ELEMENT = 'stimuli';
const ENTRY = 'entry_a';

const SCHEMA = { properties: {} } as ConfigSchema;

function renderEntries({
  config = { [ROOT_ELEMENT]: { [ENTRY]: { type: 'block_type' } } },
  ...overrides
}: { config?: Config } & Record<string, unknown> = {}) {
  const store = createScanConfigStore(config);
  const withProviders = (children: ReactNode) => (
    <ScanConfigStoreProvider store={store}>
      <ScanConfigErrorsProvider schema={SCHEMA}>
        <input data-testid="outside" />
        {children}
      </ScanConfigErrorsProvider>
    </ScanConfigStoreProvider>
  );

  const props = {
    schema: SCHEMA,
    rootElementSchema: ROOT_ELEMENT_SCHEMA,
    rootElement: ROOT_ELEMENT,
    selectedEntry: ENTRY,
    selectedRootElement: ROOT_ELEMENT,
    formShown: true,
    handleEntryClick: vi.fn(),
    campaignId: '',
    loading: false,
    readOnly: false,
    isChatReady: true,
    setEditing: vi.fn(),
    setSelectedEntry: vi.fn(),
    setSelectedRootElement: vi.fn(),
    newKey: ENTRY,
    setNewKey: vi.fn(),
    isEditingKey: false,
    setIsEditingKey: vi.fn(),
    highlights: [],
    visible: true,
    ...overrides,
  } as React.ComponentProps<typeof BlockDictionaryEntries>;

  const utils = render(withProviders(<BlockDictionaryEntries {...props} />));

  return {
    ...utils,
    store,
    rerenderWith: (next: Record<string, unknown> = {}) =>
      utils.rerender(
        withProviders(<BlockDictionaryEntries {...({ ...props, ...next } as typeof props)} />)
      ),
  };
}

describe('BlockDictionaryEntries', () => {
  it('focuses the rename input when edit mode opens, and does not steal focus back on later renders', () => {
    const { rerenderWith } = renderEntries({ isEditingKey: true });

    const renameInput = document.querySelector<HTMLInputElement>(
      `#${ENTRY.replace(/_/g, '-')}-menu-block-dictionary-sub-entry__item input`
    );
    expect(renameInput).not.toBeNull();
    expect(document.activeElement).toBe(renameInput);

    // regression: an inline `ref` callback re-ran `.focus()` on every commit
    const outside = screen.getByTestId('outside');
    outside.focus();
    expect(document.activeElement).toBe(outside);

    rerenderWith({ loading: true });
    expect(document.activeElement).toBe(outside);

    rerenderWith({ loading: false });
    expect(document.activeElement).toBe(outside);
  });

  it('renames every reference to the entry, in `initialize` and in every section', () => {
    const ref = (name: string) => ({ block_dict_name: 'neuron_sets', block_name: name });
    const config: Config = {
      neuron_sets: { BioAll: { type: 'PredefinedNeuronSet' }, Other: { type: 'IDNeuronSet' } },
      initialize: {
        circuit: { id_str: 'circuit-1' },
        node_set: ref('BioAll'),
        neuron_set: ref('BioAll'),
        include_virtual_populations: true,
      },
      stimuli: {
        s1: {
          neuron_set: ref('BioAll'),
          targeted: ref('Other'),
          timestamps: { block_dict_name: 'timestamps', block_name: 'BioAll' },
        },
        s2: {
          combined_with: [
            [ref('BioAll'), 'union'],
            [null, 'difference'],
          ],
        },
      },
    };
    const before = structuredClone(config);

    const { store } = renderEntries({
      config,
      rootElement: 'neuron_sets',
      selectedRootElement: 'neuron_sets',
      selectedEntry: 'BioAll',
      newKey: 'AllBio123',
      isEditingKey: true,
    });

    fireEvent.keyDown(screen.getByDisplayValue('AllBio123'), { key: 'Enter' });

    expect(store.getSnapshot()).toEqual({
      neuron_sets: { AllBio123: { type: 'PredefinedNeuronSet' }, Other: { type: 'IDNeuronSet' } },
      initialize: {
        circuit: { id_str: 'circuit-1' },
        node_set: ref('AllBio123'),
        neuron_set: ref('AllBio123'),
        include_virtual_populations: true,
      },
      stimuli: {
        s1: {
          neuron_set: ref('AllBio123'),
          targeted: ref('Other'),
          timestamps: { block_dict_name: 'timestamps', block_name: 'BioAll' },
        },
        s2: {
          combined_with: [
            [ref('AllBio123'), 'union'],
            [null, 'difference'],
          ],
        },
      },
    });
    expect(config).toEqual(before);
  });

  it('renders the tooltip trigger as the tab itself, without nesting a button', () => {
    const { container } = renderEntries();

    const tab = container.querySelector(
      `#${ENTRY.replace(/_/g, '-')}-menu-block-dictionary-sub-entry__item`
    );
    expect(tab).not.toBeNull();
    expect(tab).toHaveAttribute('data-slot', 'tooltip-trigger');
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });

  it.each([
    ['its form shows', { formShown: true }, 'true'],
    ['its form is folded away', { formShown: false }, 'false'],
    ['it is renamed with the form folded away', { formShown: false, isEditingKey: true }, 'true'],
  ])('lights the picked entry only while %s', (_, props, lit) => {
    renderEntries(props);
    expect(screen.getByTestId(`scan-config-entry-${ROOT_ELEMENT}-${ENTRY}`)).toHaveAttribute(
      'data-active',
      lit
    );
  });

  describe('the used-by count', () => {
    const dictionary = { ui_element: 'block_dictionary' };
    const schema = {
      properties: { neuron_sets: dictionary, stimuli: dictionary, recordings: dictionary },
    } as unknown as ConfigSchema;
    const ref = (name: string) => ({ block_dict_name: 'neuron_sets', block_name: name });
    const config: Config = {
      neuron_sets: { All: { type: 'PredefinedNeuronSet' }, Unused: { type: 'IDNeuronSet' } },
      initialize: { node_set: ref('All') },
      stimuli: { s1: { neuron_set: ref('All') } },
      recordings: { r1: { neuron_set: ref('All') } },
    };
    const renderNeuronSets = () =>
      renderEntries({
        config,
        schema,
        rootElement: 'neuron_sets',
        selectedRootElement: 'neuron_sets',
        selectedEntry: 'All',
        newKey: '',
      });

    it('shows how many blocks use an entry', () => {
      renderNeuronSets();
      const count = screen.getByTestId('scan-config-entry-used-by-neuron_sets-All');
      expect(count).toHaveTextContent('3');
      expect(count).toHaveAccessibleName('Used by 3 blocks');
    });

    it('is absent on an entry nothing uses', () => {
      renderNeuronSets();
      expect(screen.queryByTestId('scan-config-entry-used-by-neuron_sets-Unused')).toBeNull();
    });
  });

  describe('highlighting linked blocks', () => {
    const dictionary = { ui_element: 'block_dictionary' };
    const schema = {
      properties: { neuron_sets: dictionary, stimuli: dictionary },
    } as unknown as ConfigSchema;
    const config: Config = {
      neuron_sets: { All: { type: 'PredefinedNeuronSet' }, Other: { type: 'IDNeuronSet' } },
      stimuli: {
        s1: { neuron_set: { block_dict_name: 'neuron_sets', block_name: 'All' } },
        s2: { type: 'block_type' },
      },
    };
    const pill = (root: string, entry: string) =>
      screen.getByTestId(`scan-config-entry-${root}-${entry}`);
    const linkedPills = () =>
      Array.from(document.querySelectorAll('[data-linked="true"]'), (el) =>
        el.getAttribute('data-testid')
      );

    function renderBothLists() {
      const list = (rootElement: string) => (
        <BlockDictionaryEntries
          {...({
            schema,
            rootElementSchema: ROOT_ELEMENT_SCHEMA,
            rootElement,
            selectedEntry: '',
            selectedRootElement: '',
            formShown: false,
            handleEntryClick: vi.fn(),
            campaignId: '',
            loading: false,
            readOnly: false,
            isChatReady: true,
            setEditing: vi.fn(),
            setSelectedEntry: vi.fn(),
            setSelectedRootElement: vi.fn(),
            newKey: '',
            setNewKey: vi.fn(),
            isEditingKey: false,
            setIsEditingKey: vi.fn(),
            highlights: [],
            visible: true,
          } as React.ComponentProps<typeof BlockDictionaryEntries>)}
        />
      );
      render(
        <JotaiProvider>
          <ScanConfigStoreProvider store={createScanConfigStore(config)}>
            <ScanConfigErrorsProvider schema={SCHEMA}>
              {list('neuron_sets')}
              {list('stimuli')}
            </ScanConfigErrorsProvider>
          </ScanConfigStoreProvider>
        </JotaiProvider>
      );
    }

    it('marks the blocks a hovered block uses while the pointer is over it', () => {
      renderBothLists();

      fireEvent.pointerEnter(pill('stimuli', 's1'));
      expect(linkedPills()).toEqual(['scan-config-entry-neuron_sets-All']);

      fireEvent.pointerLeave(pill('stimuli', 's1'));
      expect(linkedPills()).toEqual([]);
    });

    it('marks them while the block has keyboard focus', () => {
      renderBothLists();

      fireEvent.focus(pill('stimuli', 's1'));
      expect(linkedPills()).toEqual(['scan-config-entry-neuron_sets-All']);

      fireEvent.blur(pill('stimuli', 's1'));
      expect(linkedPills()).toEqual([]);
    });

    it('marks the blocks that use a hovered block', () => {
      renderBothLists();

      fireEvent.pointerEnter(pill('neuron_sets', 'All'));
      expect(linkedPills()).toEqual(['scan-config-entry-stimuli-s1']);
    });

    it('marks nothing for a block with no links', () => {
      renderBothLists();

      fireEvent.pointerEnter(pill('neuron_sets', 'Other'));
      expect(linkedPills()).toEqual([]);
    });
  });

  describe('deleting a block', () => {
    const dictionary = { ui_element: 'block_dictionary' };
    const schema = {
      properties: {
        neuron_sets: dictionary,
        stimuli: dictionary,
        initialize: { ui_element: 'block_single', title: 'Initialize', properties: {} },
      },
    } as unknown as ConfigSchema;
    const ref = (name: string) => ({ block_dict_name: 'neuron_sets', block_name: name });
    const config = (): Config => ({
      neuron_sets: {
        All: { type: 'PredefinedNeuronSet' },
        Unused: { type: 'IDNeuronSet' },
        Combined: { combined_with: [[ref('All'), 'union']] },
      },
      initialize: { node_set: ref('All') },
      stimuli: { s1: { neuron_set: ref('All') } },
    });
    const renderNeuronSets = (overrides: Record<string, unknown> = {}) =>
      renderEntries({
        config: config(),
        schema,
        rootElement: 'neuron_sets',
        selectedRootElement: 'neuron_sets',
        selectedEntry: 'All',
        newKey: '',
        ...overrides,
      });
    const dialog = () => screen.queryByTestId('scan-config-delete-block-dialog');

    it('deletes an unused block at once, without asking', () => {
      const { store } = renderNeuronSets();

      fireEvent.click(screen.getByTestId('scan-config-entry-delete-neuron_sets-Unused'));

      expect(dialog()).toBeNull();
      expect(store.getSnapshot().neuron_sets).not.toHaveProperty('Unused');
    });

    it('asks first when other blocks use it, listing them', () => {
      const { store } = renderNeuronSets();

      fireEvent.click(screen.getByTestId('scan-config-entry-delete-neuron_sets-All'));

      const shown = dialog();
      expect(shown).not.toBeNull();
      expect(shown).toHaveTextContent('All is used by:');
      expect(Array.from(shown?.querySelectorAll('li') ?? [], (li) => li.textContent)).toEqual([
        'Combined',
        'Initialize',
        's1',
      ]);
      expect(store.getSnapshot()).toEqual(config());
    });

    it('keeps the block and its references on Cancel', () => {
      const setEditing = vi.fn();
      const setSelectedEntry = vi.fn();
      const setSelectedRootElement = vi.fn();
      const { store } = renderNeuronSets({ setEditing, setSelectedEntry, setSelectedRootElement });

      fireEvent.click(screen.getByTestId('scan-config-entry-delete-neuron_sets-All'));
      fireEvent.click(screen.getByTestId('scan-config-delete-block-cancel'));

      expect(dialog()).toBeNull();
      expect(store.getSnapshot()).toEqual(config());
      expect(setEditing).not.toHaveBeenCalled();
      expect(setSelectedEntry).not.toHaveBeenCalled();
      expect(setSelectedRootElement).not.toHaveBeenCalled();
    });

    it('removes the block and clears its references on Delete', () => {
      const { store } = renderNeuronSets();

      fireEvent.click(screen.getByTestId('scan-config-entry-delete-neuron_sets-All'));
      fireEvent.click(screen.getByTestId('scan-config-delete-block-confirm'));

      expect(dialog()).toBeNull();
      expect(store.getSnapshot()).toEqual({
        neuron_sets: {
          Unused: { type: 'IDNeuronSet' },
          Combined: { combined_with: [[null, 'union']] },
        },
        initialize: { node_set: null },
        stimuli: { s1: {} },
      });
    });

    it('renaming a used block keeps its users on the new name', () => {
      const { store } = renderNeuronSets({ newKey: 'Renamed', isEditingKey: true });

      fireEvent.keyDown(screen.getByDisplayValue('Renamed'), { key: 'Enter' });

      expect(screen.getByTestId('scan-config-entry-used-by-neuron_sets-Renamed')).toHaveTextContent(
        '3'
      );
      const next = store.getSnapshot();
      expect(next.stimuli).toEqual({ s1: { neuron_set: ref('Renamed') } });
      expect(next.initialize).toEqual({ node_set: ref('Renamed') });
      expect(next.neuron_sets).toMatchObject({
        Combined: { combined_with: [[ref('Renamed'), 'union']] },
      });
    });
  });
});
