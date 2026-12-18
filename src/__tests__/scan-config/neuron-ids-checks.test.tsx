import { act, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderInBlock } from '@/__tests__/scan-config/form-providers';
import { NeuronIdsChecks } from '@/features/scan-config/components/ui-elements/neuron-ids';
import { useHasIssues } from '@/features/scan-config/use-config-store';

import type { ConfigSchema, ConfigValue } from '@/features/scan-config/types';

vi.mock('@monaco-editor/react', () => ({
  default: () => <textarea aria-label="Editor content" />,
}));

const schema = {
  properties: {
    neuron_sets: {
      ui_element: 'block_dictionary',
      additionalProperties: {
        oneOf: [
          {
            properties: {
              type: { const: 'IDNeuronSet' },
              neuron_ids: { ui_element: 'neuron_ids' },
            },
          },
        ],
      },
    },
  },
} as unknown as ConfigSchema;

const tuple = (name: string, elements: number[]) => ({ type: 'NamedTuple', name, elements });

const entries = (neuronIds: ConfigValue) => ({
  pairs: { type: 'IDNeuronSet', neuron_ids: neuronIds },
  other: { type: 'IDNeuronSet', neuron_ids: tuple('List 1', [1]) },
});

function Flag({ path }: { path: string }) {
  return <span data-testid={`flag:${path}`}>{String(useHasIssues(path))}</span>;
}

function renderChecks(neuronIds: ConfigValue) {
  return renderInBlock(
    <>
      <NeuronIdsChecks schema={schema} />
      <Flag path="" />
      <Flag path="/neuron_sets/pairs" />
      <Flag path="/neuron_sets/other" />
    </>,
    'neuron_sets',
    entries(neuronIds)
  ).store;
}

const flag = (path: string) => screen.getByTestId(`flag:${path}`).textContent;

describe('NeuronIdsChecks', () => {
  it('blocks the form and marks the entry while one list has no ids, with no field on screen', () => {
    renderChecks([tuple('a', [1]), tuple('b', [])]);

    expect(flag('')).toBe('true');
    expect(flag('/neuron_sets/pairs')).toBe('true');
    expect(flag('/neuron_sets/other')).toBe('false');
  });

  it('clears once every list has ids and its own name', () => {
    const store = renderChecks([tuple('a', [1]), tuple('a', [])]);
    expect(flag('')).toBe('true');

    act(() => store.set({ neuron_sets: entries([tuple('a', [1]), tuple('b', [2])]) }));

    expect(flag('')).toBe('false');
    expect(flag('/neuron_sets/pairs')).toBe('false');
  });
});
