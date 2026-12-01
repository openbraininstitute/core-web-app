import { fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { RootElement } from '@/features/scan-config/components/root-element';
import { createScanConfigStore } from '@/features/scan-config/store';
import {
  ScanConfigErrorsProvider,
  ScanConfigStoreProvider,
} from '@/features/scan-config/use-config-store';
import { expandedRootElementsAtom } from '@/state/config-highlights';

import type {
  Config,
  ConfigSchema,
  IBlockDictionary,
  IBlockSingle,
  IRootBlockUnion,
} from '@/features/scan-config/types';

// What a click on a row of the blocks' list does to what is picked and to the form.
//
// A block with a form of its own (a single block, the info block, a union) is picked and its
// form opened; clicked again while that form is showing, it is put away and nothing stays picked.
//
// A block dictionary's row only opens and shuts it. Opened, it leaves the block picked and its
// form alone. Shut, it folds the form away where the form is one of its own, and then nothing
// stays picked; another block's form stays, and that block picked.

const INFO = { title: 'Info', ui_element: 'block_info', properties: {} } as unknown as IBlockSingle;
const INITIALIZE = {
  title: 'Initialization',
  ui_element: 'block_single',
  properties: {},
} as unknown as IBlockSingle;
const MODEL = {
  title: 'Model',
  ui_element: 'block_union',
  oneOf: [],
} as unknown as IRootBlockUnion;
const STIMULI = {
  title: 'Stimuli',
  ui_element: 'block_dictionary',
  singular_name: 'Stimulus',
  reference_types: [],
  additionalProperties: { oneOf: [] },
} as unknown as IBlockDictionary;

const RECORDINGS = { ...STIMULI, title: 'Recordings', singular_name: 'Recording' };

const ROOTS = {
  info: INFO,
  initialize: INITIALIZE,
  model_type: MODEL,
  stimuli: STIMULI,
  recordings: RECORDINGS,
};
const SCHEMA = { properties: ROOTS } as unknown as ConfigSchema;
/** What the form's issues are checked against: none, the rows' kinds having no blocks to check. */
const ISSUES_SCHEMA = { type: 'object' } as unknown as ConfigSchema;
const CONFIG: Config = {
  info: {},
  initialize: {},
  model_type: {},
  stimuli: { Step: { type: 'Clamp' } },
  recordings: {},
};

/** Renders one row of the list and clicks it, or its + with `viaAdd`. */
function click(
  rootElement: keyof typeof ROOTS,
  {
    selectedRootElement,
    selectedEntry = '',
    formShown = false,
    open = false,
    viaAdd = false,
    campaignId = '',
  }: {
    selectedRootElement: string;
    selectedEntry?: string;
    formShown?: boolean;
    open?: boolean;
    viaAdd?: boolean;
    campaignId?: string;
  }
) {
  const store = createStore();
  store.set(expandedRootElementsAtom, new Set(open ? [rootElement] : []));
  const setters = {
    setSelectedRootElement: vi.fn(),
    setSelectedEntry: vi.fn(),
    setEditing: vi.fn(),
  };
  render(
    <Provider store={store}>
      <ScanConfigStoreProvider store={createScanConfigStore(CONFIG)}>
        <ScanConfigErrorsProvider schema={ISSUES_SCHEMA}>
          <RootElement
            schema={SCHEMA}
            rootElement={rootElement}
            rootElementSchema={ROOTS[rootElement]}
            selectedRootElement={selectedRootElement}
            campaignId={campaignId}
            loading={false}
            selectedEntry={selectedEntry}
            newKey=""
            setNewKey={vi.fn()}
            isEditingKey={false}
            setIsEditingKey={vi.fn()}
            selectedMechanismsTab=""
            setSelectedMechanismsTab={vi.fn()}
            formShown={formShown}
            {...setters}
          />
        </ScanConfigErrorsProvider>
      </ScanConfigStoreProvider>
    </Provider>
  );
  const litBeforeClick =
    screen.getByTestId(`scan-config-root-element-${rootElement}`).getAttribute('data-active') ===
    'true';
  fireEvent.click(
    screen.getByTestId(
      viaAdd ? `scan-config-add-entry-${rootElement}` : `scan-config-root-element-${rootElement}`
    )
  );
  return {
    ...setters,
    litBeforeClick,
    isOpen: () => store.get(expandedRootElementsAtom).has(rootElement),
  };
}

describe('a block with a form of its own, in the list', () => {
  it('is picked and its form opened on a click', () => {
    const row = click('initialize', { selectedRootElement: 'info', formShown: true });
    expect(row.setSelectedRootElement).toHaveBeenCalledWith('initialize');
    expect(row.setSelectedEntry).toHaveBeenCalledWith('');
    expect(row.setEditing).toHaveBeenCalledWith(true);
  });

  it.each([
    'info',
    'initialize',
    'model_type',
  ] as const)('is put away on a second click while its form is showing, nothing left picked: %s', (root) => {
    const row = click(root, { selectedRootElement: root, formShown: true });
    expect(row.setSelectedRootElement).toHaveBeenCalledWith('');
    expect(row.setSelectedEntry).toHaveBeenCalledWith('');
    expect(row.setEditing).toHaveBeenCalledWith(false);
    expect(row.setEditing).not.toHaveBeenCalledWith(true);
  });

  it('has its form opened by a click where it is picked with the form folded away', () => {
    const row = click('info', { selectedRootElement: 'info', formShown: false });
    expect(row.setSelectedRootElement).toHaveBeenCalledWith('info');
    expect(row.setEditing).toHaveBeenCalledWith(true);
    expect(row.setEditing).not.toHaveBeenCalledWith(false);
  });
});

describe('a block dictionary in the list', () => {
  it('shut on the block picked in it, folds that block`s form away and leaves nothing picked', () => {
    const row = click('stimuli', {
      open: true,
      selectedRootElement: 'stimuli',
      selectedEntry: 'Step',
      formShown: true,
    });
    expect(row.isOpen()).toBe(false);
    expect(row.setEditing).toHaveBeenCalledWith(false);
    expect(row.setSelectedEntry).toHaveBeenCalledWith('');
    expect(row.setSelectedRootElement).toHaveBeenCalledWith('');
  });

  it('shut while its kinds of block to add are showing, folds those away the same way', () => {
    const row = click('stimuli', { open: true, selectedRootElement: 'stimuli', formShown: true });
    expect(row.isOpen()).toBe(false);
    expect(row.setEditing).toHaveBeenCalledWith(false);
    expect(row.setSelectedRootElement).toHaveBeenCalledWith('');
  });

  it('with nothing in it, folds its kinds of block to add away when clicked while they show', () => {
    const row = click('recordings', { selectedRootElement: 'recordings', formShown: true });
    expect(row.isOpen()).toBe(false);
    expect(row.setEditing).toHaveBeenCalledWith(false);
    expect(row.setSelectedRootElement).toHaveBeenCalledWith('');
  });

  it('shut while another block is picked, leaves that block and its form alone', () => {
    const row = click('stimuli', { open: true, selectedRootElement: 'info', formShown: true });
    expect(row.isOpen()).toBe(false);
    expect(row.setEditing).not.toHaveBeenCalled();
    expect(row.setSelectedRootElement).not.toHaveBeenCalled();
    expect(row.setSelectedEntry).not.toHaveBeenCalled();
  });

  it.each([
    ['its own block', { selectedRootElement: 'stimuli', selectedEntry: 'Step' }],
    ['another block', { selectedRootElement: 'info', selectedEntry: '' }],
  ])('opened while %s is picked, leaves the block and its form as they are', (_, picked) => {
    const row = click('stimuli', { open: false, formShown: true, ...picked });
    expect(row.isOpen()).toBe(true);
    expect(row.setEditing).not.toHaveBeenCalled();
    expect(row.setSelectedRootElement).not.toHaveBeenCalled();
    expect(row.setSelectedEntry).not.toHaveBeenCalled();
  });
});

describe('a row of the list, lit', () => {
  it.each([
    [true, true],
    [false, false],
  ])('picked with its form shown %s, is lit %s', (formShown, lit) => {
    const row = click('info', { selectedRootElement: 'info', formShown });
    expect(row.litBeforeClick).toBe(lit);
  });

  it.each([
    [true, true],
    [false, false],
  ])('a shut dictionary holding the block picked, its form shown %s, is lit %s', (formShown, lit) => {
    const row = click('stimuli', {
      selectedRootElement: 'stimuli',
      selectedEntry: 'Step',
      formShown,
    });
    expect(row.litBeforeClick).toBe(lit);
  });
});

describe('adding to a block dictionary from the list', () => {
  it('its + opens it onto its kinds of block to add, whatever is picked', () => {
    const row = click('stimuli', { selectedRootElement: 'info', formShown: true, viaAdd: true });
    expect(row.isOpen()).toBe(true);
    expect(row.setSelectedRootElement).toHaveBeenCalledWith('stimuli');
    expect(row.setSelectedEntry).toHaveBeenCalledWith('');
    expect(row.setEditing).toHaveBeenCalledWith(true);
  });

  it('with nothing in it, a click on its row opens onto its kinds of block to add', () => {
    const row = click('recordings', { selectedRootElement: 'info', formShown: true });
    expect(row.isOpen()).toBe(true);
    expect(row.setSelectedRootElement).toHaveBeenCalledWith('recordings');
    expect(row.setEditing).toHaveBeenCalledWith(true);
  });

  it('has no + once the campaign is generated, and its empty row adds nothing', () => {
    const row = click('recordings', { selectedRootElement: 'info', campaignId: 'campaign-1' });
    expect(screen.queryByTestId('scan-config-add-entry-recordings')).toBeNull();
    expect(row.setSelectedRootElement).not.toHaveBeenCalled();
    expect(row.setEditing).not.toHaveBeenCalled();
  });
});
