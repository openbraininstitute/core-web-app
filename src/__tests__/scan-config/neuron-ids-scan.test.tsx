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
const nameInput = (index: number) =>
  within(frames()[index]).getByTestId('scan-config-neuron-ids-name');

describe('neuron ids scan', () => {
  it('shows each list of a scan in its own frame', () => {
    render(<Field initial={[tuple('pair_1', [1, 18]), tuple('pair_2', [1, 22])]} />);

    expect(frames()).toHaveLength(2);
    expect(within(frames()[1]).getByTestId('scan-config-neuron-ids-count')).toHaveTextContent(
      /^2 IDs$/
    );
    expect(nameInput(0)).toHaveValue('pair_1');
  });

  it('shows one list with its name as a row, and no remove button', () => {
    render(<Field initial={{ type: 'NamedTuple', elements: [1, 2, 3] }} />);

    expect(frames()).toHaveLength(1);
    expect(screen.getByTestId('scan-config-neuron-ids-toggle')).toHaveTextContent('List 1');
    expect(screen.getByTestId('scan-config-neuron-ids-name')).toHaveValue('List 1');
    expect(screen.queryByTestId('scan-config-neuron-ids-remove-list')).toBeNull();
  });

  it('says a single empty list needs an id', () => {
    render(<Field initial={null} />);

    expect(within(frames()[0]).getByText('Add at least one ID')).toBeInTheDocument();
  });

  it('adds a list named by its place, and removing it leaves one tuple', () => {
    const onStore = vi.fn();
    render(<Field initial={tuple('pair', [1, 2])} onStore={onStore} />);

    fireEvent.click(screen.getByTestId('scan-config-neuron-ids-add-list'));
    expect(frames()).toHaveLength(2);
    expect(onStore).toHaveBeenLastCalledWith([tuple('pair', [1, 2]), tuple('List 2', [])]);
    expect(within(frames()[1]).getByText('Add at least one ID')).toBeInTheDocument();

    fireEvent.click(within(frames()[1]).getByTestId('scan-config-neuron-ids-remove-list'));
    expect(frames()).toHaveLength(1);
    expect(onStore).toHaveBeenLastCalledWith(tuple('pair', [1, 2]));
  });

  it('keeps an emptied name empty while typing, and stores and shows the default', () => {
    const onStore = vi.fn();
    render(<Field initial={[tuple('pair_1', [1]), tuple('pair_2', [2])]} onStore={onStore} />);
    const name = nameInput(1);

    fireEvent.focus(name);
    fireEvent.change(name, { target: { value: '' } });
    expect(name).toHaveValue('');
    expect(onStore).toHaveBeenLastCalledWith([tuple('pair_1', [1]), tuple('List 2', [2])]);

    fireEvent.blur(name);
    expect(name).toHaveValue('List 2');
  });

  it('stores a free default for a name emptied after a removal, so it clashes with no list', () => {
    const onStore = vi.fn();
    render(
      <Field
        initial={[tuple('List 1', [1]), tuple('List 2', [2]), tuple('List 3', [3])]}
        onStore={onStore}
      />
    );

    fireEvent.click(within(frames()[0]).getByTestId('scan-config-neuron-ids-remove-list'));
    const name = nameInput(1);
    fireEvent.focus(name);
    fireEvent.change(name, { target: { value: '' } });

    expect(onStore).toHaveBeenLastCalledWith([tuple('List 2', [2]), tuple('List 3', [3])]);
    expect(screen.queryByText('Another list has the same name')).toBeNull();
  });

  it('keeps a typed name that matches a default as typed', () => {
    render(<Field initial={[tuple('pair_1', [1]), tuple('pair_2', [2])]} />);
    const name = nameInput(0);

    fireEvent.focus(name);
    fireEvent.change(name, { target: { value: 'List 1' } });
    fireEvent.change(name, { target: { value: 'List 10' } });

    expect(name).toHaveValue('List 10');
  });

  it('describes the name field in a hint of its own', () => {
    render(<Field initial={tuple('pair', [1])} />);

    expect(
      screen.getByTestId('scan-config-neuron-ids-name').closest('[data-scan-hint]')
    ).not.toBeNull();
  });

  it('changes one list and leaves the others as they are', () => {
    const onStore = vi.fn();
    render(
      <Field initial={[tuple('pair_1', [1, 18]), tuple('pair_2', [1, 22])]} onStore={onStore} />
    );

    fireEvent.change(nameInput(1), {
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

  it('flags a typed name that another list has by default', () => {
    render(<Field initial={[{ type: 'NamedTuple', elements: [1] }, tuple('pair', [2])]} />);

    fireEvent.change(nameInput(1), {
      target: { value: 'List 1' },
    });

    expect(screen.getAllByText('Another list has the same name')).toHaveLength(2);
  });

  it('shows every list as a row that opens on click, its problem shown while shut', () => {
    render(<Field initial={[tuple('pair_1', [0, 100]), tuple('pair_1', [2, 102])]} />);

    const toggles = screen.getAllByTestId('scan-config-neuron-ids-toggle');
    expect(toggles).toHaveLength(2);
    expect(toggles[1]).toHaveTextContent('pair_1');
    expect(toggles[1]).toHaveTextContent('2, 102');
    expect(body(1)).toHaveAttribute('data-open', 'false');
    expect(within(frames()[1]).getByText('Another list has the same name')).toBeVisible();

    fireEvent.click(toggles[1]);
    expect(toggles[1]).toHaveAttribute('aria-expanded', 'true');
    expect(toggles[1]).not.toHaveTextContent('2, 102');
    expect(body(1)).toHaveAttribute('data-open', 'true');
    expect(body(0)).toHaveAttribute('data-open', 'false');
  });

  it('keeps an open edit and its draft when the row is shut and opened again', async () => {
    const scan = Array.from({ length: 3 }, (_, i) => tuple(`pair_${i + 1}`, [i]));
    render(<Field initial={scan} />);
    const toggle = screen.getAllByTestId('scan-config-neuron-ids-toggle')[2];

    fireEvent.click(toggle);
    fireEvent.click(within(frames()[2]).getByTestId('scan-config-neuron-ids-edit'));
    await within(frames()[2]).findByTestId('scan-config-neuron-ids-editor');
    fireEvent.click(toggle);
    fireEvent.click(toggle);

    expect(within(frames()[2]).getByTestId('scan-config-neuron-ids-apply')).toBeInTheDocument();
  });

  it('adds typed ids separated by a tab or a non-breaking space', () => {
    const onStore = vi.fn();
    render(<Field initial={tuple('pair_1', [])} onStore={onStore} />);

    fireEvent.change(screen.getByPlaceholderText('Type comma separated list of IDs'), {
      target: { value: '45,\t12,\u00a078' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add IDs' }));

    expect(onStore).toHaveBeenLastCalledWith(tuple('pair_1', [12, 45, 78]));
  });

  it('opens an added list, while lists with ids start shut', () => {
    render(<Field initial={tuple('pair_1', [1])} />);

    fireEvent.click(screen.getByTestId('scan-config-neuron-ids-add-list'));

    expect(screen.getAllByTestId('scan-config-neuron-ids-toggle')).toHaveLength(2);
    expect(body(1)).toHaveAttribute('data-open', 'true');
    expect(body(0)).toHaveAttribute('data-open', 'false');
  });

  it('shows the lists read only: names as text, nothing to add or remove', () => {
    render(
      <Field initial={[tuple('pair_1', [1]), { type: 'NamedTuple', elements: [2] }]} disabled />
    );

    expect(within(frames()[0]).getByText('pair_1')).toBeInTheDocument();
    expect(within(frames()[1]).getByText('List 2')).toBeInTheDocument();
    expect(screen.queryByTestId('scan-config-neuron-ids-name')).toBeNull();
    expect(screen.queryByTestId('scan-config-neuron-ids-add-list')).toBeNull();
    expect(screen.queryByTestId('scan-config-neuron-ids-remove-list')).toBeNull();
  });
});
