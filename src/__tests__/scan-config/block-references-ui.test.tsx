import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { OpenBlockProvider } from '@/features/scan-config/components/hooks/open-block';
import Block from '@/features/scan-config/components/ui-blocks/block';
import { createScanConfigStore } from '@/features/scan-config/store';
import { useScanConfigTemplate } from '@/features/scan-config/template/use-scan-config-template';
import { ScanConfigUIElementDict } from '@/features/scan-config/types';
import {
  BlockScopeProvider,
  ScanConfigErrorsProvider,
  ScanConfigStoreProvider,
} from '@/features/scan-config/use-config-store';

import type { Config, ConfigSchema, TBlock } from '@/features/scan-config/types';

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

const dict = (title: string) => ({
  title,
  ui_element: ScanConfigUIElementDict.BlockDictionary,
  reference_types: [],
  additionalProperties: { oneOf: [{ type: 'object' }] },
});

const schema = {
  type: 'object',
  default_block_reference_labels: {},
  properties: {
    type: { const: 'SimulationScanConfig' },
    initialize: {
      title: 'Initialization',
      ui_element: ScanConfigUIElementDict.BlockSingle,
      properties: {},
    },
    neuron_sets: dict('Neuron sets'),
    timestamps: dict('Timestamps'),
    stimuli: dict('Stimuli'),
    recordings: dict('Recordings'),
  },
} as unknown as ConfigSchema;

const BLOCK = {
  title: 'A block',
  description: '',
  properties: { type: { const: 'Any' } },
} as unknown as TBlock;

const ref = (block_name: string, block_dict_name = 'neuron_sets') => ({
  block_dict_name,
  block_name,
});

const config = (): Config =>
  ({
    initialize: { node_set: ref('All') },
    neuron_sets: {
      All: { type: 'PredefinedNeuronSet' },
      Excitatory: { type: 'PredefinedNeuronSet' },
      Unused: { type: 'PredefinedNeuronSet' },
    },
    timestamps: { T0: { type: 'SingleTimestamp' } },
    stimuli: {
      S1: { neuron_set: ref('All'), timestamps: ref('T0', 'timestamps') },
      S2: { neuron_set: ref('Excitatory'), timestamps: null },
      S3: { neuron_set: ref('All') },
    },
    recordings: { R1: { neuron_set: ref('All') }, R2: { neuron_set: ref('All') } },
  }) as unknown as Config;

function renderBlock(
  rootElement: string,
  entry: string,
  { provider = true }: { provider?: boolean } = {}
) {
  const openBlock = vi.fn();
  const block = (
    <BlockScopeProvider rootElement={rootElement} entry={entry || undefined}>
      <Block
        schema={schema}
        disabled={false}
        blockSchema={BLOCK}
        entity={null}
        schemaMappingConfig={undefined}
        rootElement={rootElement}
        selectedEntry={entry}
      />
    </BlockScopeProvider>
  );
  render(
    <ScanConfigStoreProvider store={createScanConfigStore(config())}>
      <ScanConfigErrorsProvider schema={schema}>
        {provider ? <OpenBlockProvider value={openBlock}>{block}</OpenBlockProvider> : block}
      </ScanConfigErrorsProvider>
    </ScanConfigStoreProvider>
  );
  return openBlock;
}

describe('Used by', () => {
  it('lists the blocks that use the block', () => {
    renderBlock('neuron_sets', 'Excitatory');
    expect(screen.getByTestId('scan-config-used-by')).toHaveTextContent('Used by: S2');
  });

  it('is absent when nothing uses the block', () => {
    renderBlock('neuron_sets', 'Unused');
    expect(screen.queryByTestId('scan-config-used-by')).toBeNull();
  });

  it('shows the first three, and the rest on demand', () => {
    renderBlock('neuron_sets', 'All');
    const line = screen.getByTestId('scan-config-used-by');
    expect(line).toHaveTextContent('Used by: Initialization, S1, S3 +2 more');
    fireEvent.click(screen.getByTestId('scan-config-references-more'));
    expect(line).toHaveTextContent('Used by: Initialization, S1, S3, R1, R2');
    expect(screen.queryByTestId('scan-config-references-more')).toBeNull();
  });

  it('opens a user when its name is clicked', () => {
    const openBlock = renderBlock('neuron_sets', 'All');
    fireEvent.click(screen.getByTestId('scan-config-reference-link-stimuli-S1'));
    expect(openBlock).toHaveBeenCalledWith('stimuli', 'S1');
    fireEvent.click(screen.getByTestId('scan-config-reference-link-initialize'));
    expect(openBlock).toHaveBeenLastCalledWith('initialize', '');
  });

  it('shows plain names outside the template', () => {
    renderBlock('neuron_sets', 'Excitatory', { provider: false });
    expect(screen.getByTestId('scan-config-used-by')).toHaveTextContent('Used by: S2');
    expect(screen.queryByRole('button', { name: 'S2' })).toBeNull();
  });
});

describe('Depends on', () => {
  it('lists the blocks a stimulus references', () => {
    renderBlock('stimuli', 'S1');
    expect(screen.getByTestId('scan-config-depends-on')).toHaveTextContent('Depends on: All, T0');
  });

  it('leaves out a null reference', () => {
    renderBlock('stimuli', 'S2');
    expect(screen.getByTestId('scan-config-depends-on')).toHaveTextContent(
      'Depends on: Excitatory'
    );
  });

  it('is absent when the block references nothing', () => {
    renderBlock('neuron_sets', 'Unused');
    expect(screen.queryByTestId('scan-config-depends-on')).toBeNull();
  });

  it('shows on a single block, and opens the referenced block on click', () => {
    const openBlock = renderBlock('initialize', '');
    expect(screen.getByTestId('scan-config-depends-on')).toHaveTextContent('Depends on: All');
    expect(screen.queryByTestId('scan-config-used-by')).toBeNull();
    fireEvent.click(screen.getByTestId('scan-config-reference-link-neuron_sets-All'));
    expect(openBlock).toHaveBeenCalledWith('neuron_sets', 'All');
  });
});

describe('the template`s openBlock', () => {
  it('selects the block and shows its form, even when it was folded', () => {
    const hook = renderHook(() =>
      useScanConfigTemplate({ schema, schemaName: 'simulation', initialConfig: config() } as never)
    );
    act(() => hook.result.current.setEditing(false));
    act(() => hook.result.current.openBlock('stimuli', 'S1'));
    expect(hook.result.current.selectedRootElement).toBe('stimuli');
    expect(hook.result.current.selectedEntry).toBe('S1');
    expect(hook.result.current.editing).toBe(true);
    expect(hook.result.current.formRevealed).toBe(true);

    act(() => hook.result.current.setFormRevealed(false));
    expect(hook.result.current.formRevealed).toBe(false);
    act(() => hook.result.current.openBlock('stimuli', 'S1'));
    expect(hook.result.current.formRevealed).toBe(true);
  });
});
