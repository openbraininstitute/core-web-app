/**
 * `reference_required`: a reference with no default option and no empty value. obi-one uses it for
 * the target neuron set of a circuit extraction, which a user has to choose.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/api/one/scan-config', () => ({ generateScanConfigCampaign: vi.fn() }));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));

import { deleteEntry } from '@/features/scan-config/commands';
import GenerateConfigButton from '@/features/scan-config/components/generate-config-button';
import { ScanConfigForm } from '@/features/scan-config/components/scan-config-form';
import Block from '@/features/scan-config/components/ui-blocks/block';
import { Reference } from '@/features/scan-config/components/ui-elements/reference';
import { createScanConfigStore } from '@/features/scan-config/store';
import {
  type Config,
  type ConfigSchema,
  ScanConfigActivity,
  ScanConfigUIElementDict,
} from '@/features/scan-config/types';
import {
  BlockScopeProvider,
  ScanConfigErrorsProvider,
  ScanConfigStoreProvider,
  useHasIssues,
} from '@/features/scan-config/use-config-store';

import type { ReactNode } from 'react';
import type { Reference as ReferenceSchema } from '@/features/scan-config/types';

const REFERENCE_TYPE = 'NeuronSetReference';
const DEFAULT_LABEL = 'Default: All Biophysical Neurons';

const REFERENCE_BRANCH = {
  type: 'object',
  title: REFERENCE_TYPE,
  properties: {
    type: { const: REFERENCE_TYPE, default: REFERENCE_TYPE },
    block_name: { type: 'string' },
    block_dict_name: { type: 'string' },
  },
  required: ['block_name', 'block_dict_name'],
  allowed_block_types: ['AllBiophysicalNeurons', 'BiophysicalPopulationNeuronSet'],
};

const neuronSetField = (uiElement: string) => ({
  title: 'Neuron set',
  description: 'Set of neurons to be extracted from the parent circuit.',
  ui_element: uiElement,
  reference_types: [REFERENCE_TYPE],
  anyOf: [REFERENCE_BRANCH],
});

const variant = (type: string) => ({
  type: 'object',
  title: type,
  properties: { type: { const: type } },
  required: ['type'],
});

function schemaWith(
  uiElement: string,
  labels: Record<string, string> = { [REFERENCE_TYPE]: DEFAULT_LABEL }
) {
  return {
    type: 'object',
    default_block_reference_labels: labels,
    properties: {
      initialize: {
        title: 'Initialization',
        type: 'object',
        ui_element: ScanConfigUIElementDict.BlockSingle,
        properties: { neuron_set: neuronSetField(uiElement) },
        required: ['neuron_set'],
      },
      neuron_sets: {
        title: 'Neuron sets',
        type: 'object',
        ui_element: ScanConfigUIElementDict.BlockDictionary,
        reference_types: [REFERENCE_TYPE],
        singular_name: 'Neuron set',
        additionalProperties: {
          oneOf: [
            variant('AllBiophysicalNeurons'),
            variant('BiophysicalPopulationNeuronSet'),
            variant('VirtualPopulationNeuronSet'),
          ],
        },
      },
    },
  } as unknown as ConfigSchema;
}

const SCHEMA = schemaWith(ScanConfigUIElementDict.ReferenceRequired);

const NEURON_SETS = {
  All: { type: 'AllBiophysicalNeurons' },
  'Layer 5': { type: 'BiophysicalPopulationNeuronSet' },
  Inputs: { type: 'VirtualPopulationNeuronSet' },
};
const EMPTY: Config = { initialize: { neuron_set: null }, neuron_sets: NEURON_SETS };
const CHOSEN: Config = {
  initialize: { neuron_set: { block_name: 'All', block_dict_name: 'neuron_sets' } },
  neuron_sets: NEURON_SETS,
};

function Providers({
  store,
  schema,
  children,
}: {
  store: ReturnType<typeof createScanConfigStore>;
  schema: ConfigSchema;
  children: ReactNode;
}) {
  return (
    <ScanConfigStoreProvider store={store}>
      <ScanConfigErrorsProvider schema={schema}>{children}</ScanConfigErrorsProvider>
    </ScanConfigStoreProvider>
  );
}

function renderInitialize(config: Config, schema = SCHEMA) {
  const store = createScanConfigStore(config);
  render(
    <Providers store={store} schema={schema}>
      <BlockScopeProvider rootElement="initialize">
        <Block
          schema={schema}
          disabled={false}
          blockSchema={schema.properties.initialize as never}
          entity={null}
          schemaMappingConfig={undefined}
          rootElement="initialize"
          errorPathPrefix="initialize"
        />
      </BlockScopeProvider>
    </Providers>
  );
  return { store };
}

const combobox = () => within(screen.getByTestId('scan-config-control')).getByRole('combobox');
const openDropdown = () => fireEvent.mouseDown(combobox());
const offered = () =>
  screen
    .queryAllByTestId(/^scan-config-option-/)
    .map((option) => option.getAttribute('data-testid')?.replace('scan-config-option-', ''));

describe('the required reference field', () => {
  it('starts empty: a placeholder, no default, and the field marked required', () => {
    renderInitialize(EMPTY);

    expect(screen.getByText('Select neuron set')).toBeInTheDocument();
    expect(screen.queryByText(DEFAULT_LABEL)).toBeNull();
    expect(screen.getByText('Required')).toBeInTheDocument();
    expect(combobox()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('scan-config-control')).toHaveAttribute(
      'data-scan-config-block-element',
      ScanConfigUIElementDict.ReferenceRequired
    );
  });

  it('names the select by its label, and links it to the Required message', () => {
    renderInitialize(EMPTY);

    expect(screen.getByLabelText('Neuron set')).toBe(combobox());
    const messageId = combobox().getAttribute('aria-describedby');
    expect(messageId).toBeTruthy();
    expect(document.getElementById(messageId as string)).toHaveTextContent('Required');
  });

  it('reads a missing value like an empty one', () => {
    renderInitialize({ initialize: {}, neuron_sets: NEURON_SETS });

    expect(screen.getByText('Select neuron set')).toBeInTheDocument();
    expect(screen.getByText('Required')).toBeInTheDocument();
  });

  it('offers the neuron sets it accepts and no default option', () => {
    renderInitialize(EMPTY);

    openDropdown();

    expect(offered()).toEqual(['All', 'Layer 5']);
    expect(screen.queryByText(DEFAULT_LABEL)).toBeNull();
  });

  it('is shown even when its reference types have no default label', () => {
    renderInitialize(EMPTY, schemaWith(ScanConfigUIElementDict.ReferenceRequired, {}));

    expect(screen.getByTestId('scan-config-field-neuron_set')).toBeInTheDocument();
    expect(screen.getByText('Select neuron set')).toBeInTheDocument();
  });

  it('saves the chosen neuron set as a reference and drops the required mark', () => {
    const { store } = renderInitialize(EMPTY);

    openDropdown();
    fireEvent.click(screen.getByTestId('scan-config-option-All'));

    expect(store.getSnapshot().initialize).toEqual({
      neuron_set: { block_name: 'All', block_dict_name: 'neuron_sets' },
    });
    expect(screen.queryByText('Required')).toBeNull();
    expect(combobox()).not.toHaveAttribute('aria-invalid');
    expect(screen.getByTestId('scan-config-held_all')).toHaveTextContent('All');
  });

  it('shows a saved choice', () => {
    renderInitialize(CHOSEN);

    expect(screen.getByTestId('scan-config-held_all')).toHaveTextContent('All');
    expect(screen.queryByText('Required')).toBeNull();
  });
});

describe('the required mode of Reference', () => {
  const referenceSchema = { reference_types: [REFERENCE_TYPE] } as unknown as ReferenceSchema;

  function renderReference(props: { required?: boolean; value?: string | null }) {
    const onChange = vi.fn();
    render(
      <ScanConfigStoreProvider store={createScanConfigStore(EMPTY)}>
        <Reference
          schema={SCHEMA}
          referenceSchema={referenceSchema}
          value={props.value ?? null}
          onChange={onChange}
          disabled={false}
          required={props.required}
        />
      </ScanConfigStoreProvider>
    );
    return { onChange };
  }

  it('is only called with a chosen block, never with null', () => {
    const { onChange } = renderReference({ required: true });

    openDropdown();
    fireEvent.click(screen.getByTestId('scan-config-option-Layer 5'));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('Layer 5', 'neuron_sets');
  });

  it('keeps the default option of a plain reference', () => {
    renderReference({});

    expect(screen.getByText(DEFAULT_LABEL)).toBeInTheDocument();
    openDropdown();
    expect(screen.getAllByText(DEFAULT_LABEL).length).toBeGreaterThan(0);
  });

  it('still hides a plain reference whose types have no default label', () => {
    const noLabels = schemaWith(ScanConfigUIElementDict.Reference, {});
    renderInitialize(EMPTY, noLabels);

    expect(screen.queryByTestId('scan-config-field-neuron_set')).toBeNull();
  });
});

describe('what an unset required reference blocks', () => {
  const withIssuesWrapper = (config: Config) => {
    const store = createScanConfigStore(config);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <Providers store={store} schema={SCHEMA}>
        {children}
      </Providers>
    );
    return { store, wrapper };
  };

  it('puts an issue on the Initialization block until a neuron set is chosen', () => {
    const { store, wrapper } = withIssuesWrapper(EMPTY);
    const { result } = renderHook(() => useHasIssues('/initialize'), { wrapper });

    expect(result.current).toBe(true);

    act(() => store.set(CHOSEN));

    expect(result.current).toBe(false);
  });

  function renderGenerate(config: Config) {
    const store = createScanConfigStore(config);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Providers store={store} schema={SCHEMA}>
          <ScanConfigForm
            loading={false}
            campaignId=""
            setCampaignId={vi.fn()}
            setLoading={vi.fn()}
            setTab={vi.fn()}
            activity={ScanConfigActivity.Build}
            generatedApiUrl="/generate"
            entityType="circuit"
            schema={SCHEMA}
          >
            <GenerateConfigButton
              loading={false}
              campaignId=""
              activity={ScanConfigActivity.Build}
            />
          </ScanConfigForm>
        </Providers>
      </QueryClientProvider>
    );
    return { store };
  }

  const generate = () => screen.getByTestId('scan-config-submit') as HTMLButtonElement;

  it('disables Generate until a neuron set is chosen', () => {
    const { store } = renderGenerate(EMPTY);

    expect(generate().disabled).toBe(true);

    act(() => store.set(CHOSEN));

    expect(generate().disabled).toBe(false);
  });

  it('disables Generate when the neuron set is missing altogether', () => {
    renderGenerate({ initialize: {}, neuron_sets: NEURON_SETS });

    expect(generate().disabled).toBe(true);
  });
});

describe('deleting the chosen neuron set', () => {
  it('empties the field again, and leaves the other neuron sets', () => {
    const next = deleteEntry(CHOSEN, SCHEMA, {
      dictionary: 'neuron_sets',
      name: 'All',
    });

    expect(next.initialize).toEqual({ neuron_set: null });
    expect(Object.keys(next.neuron_sets as object)).toEqual(['Layer 5', 'Inputs']);
  });

  it('shows the field as required once the choice is gone', () => {
    const { store } = renderInitialize(CHOSEN);
    expect(screen.queryByText('Required')).toBeNull();

    act(() =>
      store.set(
        deleteEntry(CHOSEN, SCHEMA, {
          dictionary: 'neuron_sets',
          name: 'All',
        })
      )
    );

    expect(screen.getByText('Required')).toBeInTheDocument();
    expect(screen.getByText('Select neuron set')).toBeInTheDocument();
  });

  it('keeps a choice of another neuron set', () => {
    const other: Config = {
      initialize: { neuron_set: { block_name: 'Layer 5', block_dict_name: 'neuron_sets' } },
      neuron_sets: NEURON_SETS,
    };

    const next = deleteEntry(other, SCHEMA, {
      dictionary: 'neuron_sets',
      name: 'All',
    });

    expect(next.initialize).toEqual(other.initialize);
  });
});
