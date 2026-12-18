import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NeuronIdsChecks } from '@/features/scan-config/components/ui-elements/neuron-ids';
import { createScanConfigStore } from '@/features/scan-config/store';
import {
  ScanConfigErrorsProvider,
  ScanConfigStoreProvider,
  useHasIssues,
} from '@/features/scan-config/use-config-store';

import type { Config, ConfigSchema, IScanConfigStore } from '@/features/scan-config/types';

vi.mock('@monaco-editor/react', () => ({
  default: () => <textarea aria-label="Editor content" />,
}));

const schema = {
  type: 'object',
  properties: {
    neuron_sets: {
      type: 'object',
      ui_element: 'block_dictionary',
      additionalProperties: {
        oneOf: [
          {
            type: 'object',
            properties: {
              type: { const: 'IDNeuronSet' },
              neuron_ids: { ui_element: 'neuron_ids' },
            },
          },
        ],
      },
    },
    initialize: { type: 'object', ui_element: 'block_single', properties: {} },
  },
} as unknown as ConfigSchema;

const tuple = (name: string, elements: number[]) => ({ type: 'NamedTuple', name, elements });

const withIds = (neuronIds: Config[string]): Config => ({
  neuron_sets: { pairs: { type: 'IDNeuronSet', neuron_ids: neuronIds } },
  initialize: {},
});

function Flag({ path }: { path: string }) {
  return <span data-testid={`flag:${path}`}>{String(useHasIssues(path))}</span>;
}

function renderChecks(initial: Config): IScanConfigStore {
  const store = createScanConfigStore(initial);
  render(
    <ScanConfigStoreProvider store={store}>
      <ScanConfigErrorsProvider schema={schema}>
        <NeuronIdsChecks schema={schema} />
        <Flag path="" />
        <Flag path="/neuron_sets/pairs" />
        <Flag path="/initialize" />
      </ScanConfigErrorsProvider>
    </ScanConfigStoreProvider>
  );
  return store;
}

const flag = (path: string) => screen.getByTestId(`flag:${path}`).textContent;

describe('NeuronIdsChecks', () => {
  it('blocks the form and marks the entry while one list has no ids, with no field on screen', () => {
    renderChecks(withIds([tuple('a', [1]), tuple('b', [])]));

    expect(flag('')).toBe('true');
    expect(flag('/neuron_sets/pairs')).toBe('true');
    expect(flag('/initialize')).toBe('false');
  });

  it('blocks a single list without ids, as for several', () => {
    renderChecks(withIds(tuple('List 1', [])));

    expect(flag('/neuron_sets/pairs')).toBe('true');
  });

  it('blocks two lists that share a name, a default one included', () => {
    renderChecks(withIds([{ type: 'NamedTuple', elements: [1] }, tuple('List 1', [2])]));

    expect(flag('/neuron_sets/pairs')).toBe('true');
  });

  it('clears once every list has ids and its own name', () => {
    const store = renderChecks(withIds([tuple('a', [1]), tuple('a', [])]));
    expect(flag('')).toBe('true');

    act(() => store.set(withIds([tuple('a', [1]), tuple('b', [2])])));

    expect(flag('')).toBe('false');
    expect(flag('/neuron_sets/pairs')).toBe('false');
  });
});
