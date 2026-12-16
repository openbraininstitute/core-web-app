import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import NeuronIds from '@/features/scan-config/components/ui-elements/neuron-ids';
import { parseNeuronIdLists, storeNeuronIdLists } from '@/features/scan-config/helpers';

import type { ConfigValue } from '@/features/scan-config/types';

vi.mock('@monaco-editor/react', () => ({
  default: () => <textarea aria-label="Editor content" />,
}));

const tuple = (name: string, elements: number[]) => ({ type: 'NamedTuple', name, elements });

function Field({
  initial,
  disabled = false,
  onStore,
}: {
  initial: ConfigValue;
  disabled?: boolean;
  onStore?: (value: ConfigValue) => void;
}) {
  const [value, setValue] = useState<ConfigValue>(initial);
  return (
    <NeuronIds
      lists={parseNeuronIdLists(value)}
      disabled={disabled}
      onChange={(lists) => {
        const stored = storeNeuronIdLists(lists);
        setValue(stored);
        onStore?.(stored);
      }}
    />
  );
}

const frames = () => screen.getAllByTestId('scan-config-neuron-ids-list');
const body = (index: number) => frames()[index].querySelector('[data-open]');

describe('neuron ids scan', () => {
  it('shows each list of a scan in its own frame', () => {
    render(<Field initial={[tuple('pair_1', [1, 18]), tuple('pair_2', [1, 22])]} />);

    expect(frames()).toHaveLength(2);
    expect(within(frames()[1]).getByTestId('scan-config-neuron-ids-count')).toHaveTextContent(
      /^2 IDs$/
    );
    expect(within(frames()[0]).getByTestId('scan-config-neuron-ids-name')).toHaveValue('pair_1');
  });

  it('shows one list as before: no name and no remove button', () => {
    render(<Field initial={tuple('Default name', [1, 2, 3])} />);

    expect(frames()).toHaveLength(1);
    expect(screen.queryByTestId('scan-config-neuron-ids-name')).toBeNull();
    expect(screen.queryByTestId('scan-config-neuron-ids-remove-list')).toBeNull();
  });

  it('adds a list as a second scan coordinate, and removing it leaves one tuple', () => {
    const onStore = vi.fn();
    render(<Field initial={tuple('Default name', [1, 2])} onStore={onStore} />);

    fireEvent.click(screen.getByTestId('scan-config-neuron-ids-add-list'));
    expect(frames()).toHaveLength(2);
    expect(onStore).toHaveBeenLastCalledWith([
      tuple('Default name', [1, 2]),
      tuple('Default name', []),
    ]);
    expect(within(frames()[1]).getByText('Add at least one ID')).toBeInTheDocument();

    fireEvent.click(within(frames()[1]).getByTestId('scan-config-neuron-ids-remove-list'));
    expect(frames()).toHaveLength(1);
    expect(onStore).toHaveBeenLastCalledWith(tuple('Default name', [1, 2]));
  });

  it('changes one list and leaves the others as they are', () => {
    const onStore = vi.fn();
    render(
      <Field initial={[tuple('pair_1', [1, 18]), tuple('pair_2', [1, 22])]} onStore={onStore} />
    );

    fireEvent.change(within(frames()[1]).getByTestId('scan-config-neuron-ids-name'), {
      target: { value: 'second' },
    });
    fireEvent.click(within(frames()[0]).getByText('Clear'));

    expect(onStore).toHaveBeenLastCalledWith([tuple('pair_1', []), tuple('second', [1, 22])]);
  });

  it('keeps the edit open on its own list when a list before it is removed', () => {
    render(<Field initial={[tuple('a', [1]), tuple('b', [2]), tuple('c', [3])]} />);

    fireEvent.click(within(frames()[2]).getByTestId('scan-config-neuron-ids-edit'));
    fireEvent.click(within(frames()[0]).getByTestId('scan-config-neuron-ids-remove-list'));

    expect(frames()).toHaveLength(2);
    expect(within(frames()[1]).getByTestId('scan-config-neuron-ids-apply')).toBeInTheDocument();
    expect(within(frames()[0]).queryByTestId('scan-config-neuron-ids-apply')).toBeNull();
  });

  it('flags two lists with the same name', () => {
    render(<Field initial={[tuple('same', [1]), tuple('same', [2]), tuple('other', [3])]} />);

    expect(screen.getAllByText('Another list has the same name')).toHaveLength(2);
  });

  it('shows more than five lists as rows that open on click', () => {
    const scan = Array.from({ length: 6 }, (_, i) => tuple(`pair_${i + 1}`, [i, i + 100]));
    render(<Field initial={scan} />);

    const toggles = screen.getAllByTestId('scan-config-neuron-ids-toggle');
    expect(toggles).toHaveLength(6);
    expect(toggles[2]).toHaveTextContent('pair_3');
    expect(toggles[2]).toHaveTextContent('2, 102');
    expect(body(2)).toHaveAttribute('data-open', 'false');

    fireEvent.click(toggles[2]);
    expect(toggles[2]).toHaveAttribute('aria-expanded', 'true');
    expect(toggles[2]).not.toHaveTextContent('2, 102');
    expect(body(2)).toHaveAttribute('data-open', 'true');
    expect(body(3)).toHaveAttribute('data-open', 'false');
  });

  it('keeps an open edit and its draft when the row is shut and opened again', async () => {
    const scan = Array.from({ length: 6 }, (_, i) => tuple(`pair_${i + 1}`, [i]));
    render(<Field initial={scan} />);
    const toggle = screen.getAllByTestId('scan-config-neuron-ids-toggle')[2];

    fireEvent.click(toggle);
    fireEvent.click(within(frames()[2]).getByTestId('scan-config-neuron-ids-edit'));
    await within(frames()[2]).findByTestId('scan-config-neuron-ids-editor');
    fireEvent.click(toggle);
    fireEvent.click(toggle);

    expect(within(frames()[2]).getByTestId('scan-config-neuron-ids-apply')).toBeInTheDocument();
  });

  it('opens a list added past five', () => {
    const scan = Array.from({ length: 5 }, (_, i) => tuple(`pair_${i + 1}`, [i]));
    render(<Field initial={scan} />);

    fireEvent.click(screen.getByTestId('scan-config-neuron-ids-add-list'));

    expect(screen.getAllByTestId('scan-config-neuron-ids-toggle')).toHaveLength(6);
    expect(body(5)).toHaveAttribute('data-open', 'true');
    expect(body(4)).toHaveAttribute('data-open', 'false');
  });

  it('shows the lists read only: names as text, nothing to add or remove', () => {
    render(<Field initial={[tuple('pair_1', [1]), tuple('Default name', [2])]} disabled />);

    expect(within(frames()[0]).getByText('pair_1')).toBeInTheDocument();
    expect(within(frames()[1]).getByText('List 2')).toBeInTheDocument();
    expect(screen.queryByTestId('scan-config-neuron-ids-name')).toBeNull();
    expect(screen.queryByTestId('scan-config-neuron-ids-add-list')).toBeNull();
    expect(screen.queryByTestId('scan-config-neuron-ids-remove-list')).toBeNull();
  });
});
