import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ObiOneTaskTypeDict } from '@/api/one/types/task';
import { CircuitViewerChrome } from '@/features/scan-config/components/color-by/circuit-viewer-chrome';
import { CostConfirmationModal } from '@/features/scan-config/components/cost-confirmation-modal';
import { TaskConfigSelectionCard } from '@/features/scan-config/components/shared/task-config-selection-card';
import NeuronIds from '@/features/scan-config/components/ui-elements/neuron-ids';
import { NeuronSetCombination } from '@/features/scan-config/components/ui-elements/neuron-set-combination';
import { createScanConfigStore } from '@/features/scan-config/store';
import { ScanConfigUIElementDict } from '@/features/scan-config/types';
import { ScanConfigStoreProvider } from '@/features/scan-config/use-config-store';

import type {
  ConfigSchema,
  NeuronSetCombination as NeuronSetCombinationSchema,
} from '@/features/scan-config/types';

vi.mock(
  '@/features/scan-config/components/cost-confirmation-modal/use-task-cost-estimates',
  () => ({
    useTaskCostEstimates: () => ({
      isLoading: false,
      data: [
        { id: 'a', name: 'Coordinate A', cost: 2 },
        { id: 'b', name: 'Coordinate B', cost: 3 },
      ],
    }),
  })
);

vi.mock('@/features/scan-config/components/scan-params', () => ({
  ScanParams: () => null,
}));

vi.mock('@monaco-editor/react', () => ({
  default: () => <textarea aria-label="Editor content" />,
}));

describe('cost confirmation modal test ids', () => {
  it('marks the total and no per-item cost', () => {
    render(
      <CostConfirmationModal
        open
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        items={[
          { id: 'a', name: 'Coordinate A' },
          { id: 'b', name: 'Coordinate B' },
        ]}
        taskType={ObiOneTaskTypeDict.CircuitSimulation}
        workflowLabel="extraction"
        context={{ virtualLabId: 'lab', projectId: 'project' }}
      />
    );

    expect(screen.getByTestId('scan-config-cost-total')).toHaveTextContent(/^5 credits$/);
    expect(screen.getAllByText(/^\d+ credits$/)).toHaveLength(3);
  });
});

describe('neuron ids test ids', () => {
  const lists = [{ name: 'Default name', elements: [3, 1, 2] }];

  it('counts the ids on the count id', () => {
    render(<NeuronIds lists={lists} disabled={false} onChange={vi.fn()} />);

    expect(screen.getByTestId('scan-config-neuron-ids-count')).toHaveTextContent(/^3 IDs$/);
  });

  it('keeps the edit id off the view-all button and the count in step with the ids', () => {
    const many = [{ name: 'Default name', elements: Array.from({ length: 30 }, (_, i) => i) }];
    render(<NeuronIds lists={many} disabled={false} onChange={vi.fn()} />);

    expect(screen.getByTestId('scan-config-neuron-ids-edit')).toHaveTextContent(/^Edit$/);
    expect(screen.getByRole('button', { name: 'View/Edit all IDs' })).not.toHaveAttribute(
      'data-testid'
    );
    expect(screen.getByTestId('scan-config-neuron-ids-count')).toHaveTextContent(/^30 IDs$/);
  });

  it('offers no edit id where the field is read only', () => {
    render(<NeuronIds lists={lists} disabled onChange={vi.fn()} />);

    expect(screen.queryByTestId('scan-config-neuron-ids-edit')).toBeNull();
    expect(screen.getByTestId('scan-config-neuron-ids-count')).toBeInTheDocument();
  });

  it('marks the editor and the apply button once the edit is open', async () => {
    const onChange = vi.fn();
    render(<NeuronIds lists={lists} disabled={false} onChange={onChange} />);

    fireEvent.click(screen.getByTestId('scan-config-neuron-ids-edit'));

    const editor = await screen.findByTestId('scan-config-neuron-ids-editor');
    expect(within(editor).getByRole('textbox', { name: 'Editor content' })).toBeInTheDocument();

    const apply = screen.getByTestId('scan-config-neuron-ids-apply');
    expect(apply).toHaveTextContent(/^Apply$/);
    fireEvent.click(apply);
    expect(onChange).toHaveBeenCalledWith([{ name: 'Default name', elements: [1, 2, 3] }]);
  });
});

describe('neuron set combination test ids', () => {
  const schema = {
    properties: {},
    default_block_reference_labels: {},
    reference_tag_defaults: {
      virtual_neuron_set_operand: { name: 'Default: All Virtual Neurons' },
    },
  } as unknown as ConfigSchema;
  const paramSchema = {
    ui_element: ScanConfigUIElementDict.NeuronSetCombination,
    reference_types: ['VirtualNeuronSetReference'],
    reference_tag: 'virtual_neuron_set_operand',
  } as NeuronSetCombinationSchema;

  function renderCombination(
    value: React.ComponentProps<typeof NeuronSetCombination>['value'],
    onChange = vi.fn()
  ) {
    render(
      <ScanConfigStoreProvider store={createScanConfigStore({})}>
        <NeuronSetCombination
          paramSchema={paramSchema}
          value={value}
          onChange={onChange}
          disabled={false}
          schema={schema}
        />
      </ScanConfigStoreProvider>
    );
    return { onChange };
  }

  it('numbers each operation and its operator from 1', () => {
    renderCombination([
      [null, 'union'],
      [null, 'diff'],
    ]);

    const second = screen.getByTestId('scan-config-combination-operation-2');
    expect(second).toHaveTextContent('Operation 2');
    expect(within(second).getByTestId('scan-config-combination-operator-2')).toBeInTheDocument();
    expect(screen.getByTestId('scan-config-combination-operator-1')).toBeInTheDocument();
    expect(screen.queryByTestId('scan-config-combination-operation-3')).toBeNull();
  });

  it('marks the chosen operator inside its control', () => {
    renderCombination([
      [null, 'union'],
      [null, 'diff'],
    ]);

    expect(
      within(screen.getByTestId('scan-config-combination-operator-1')).getByTestId(
        'scan-config-held_union'
      )
    ).toHaveTextContent('Union');
    expect(
      within(screen.getByTestId('scan-config-combination-operator-2')).getByTestId(
        'scan-config-held_diff'
      )
    ).toHaveTextContent('Difference');
  });

  it('tags each option with the control that owns it', () => {
    const { onChange } = renderCombination([
      [null, 'union'],
      [null, 'union'],
    ]);
    const second = screen.getByTestId('scan-config-combination-operator-2');
    const owner = second.getAttribute('data-scan-config-options');

    expect(owner).toBeTruthy();
    expect(screen.getByTestId('scan-config-combination-operator-1')).not.toHaveAttribute(
      'data-scan-config-options',
      owner
    );

    fireEvent.mouseDown(within(second).getByRole('combobox'));

    const intersect = screen.getByTestId('scan-config-option-intersect');
    expect(intersect).toHaveAttribute('data-scan-config-option-of', owner);
    expect(screen.getByTestId('scan-config-option-diff')).toHaveAttribute(
      'data-scan-config-option-of',
      owner
    );

    fireEvent.click(intersect);
    expect(onChange).toHaveBeenCalledWith([
      [null, 'union'],
      [null, 'intersect'],
    ]);
  });

  it('keeps the operator title the select showed before', () => {
    renderCombination([[null, 'union']]);

    const control = screen.getByTestId('scan-config-combination-operator-1');
    expect(within(control).getByTitle('Union')).toBeInTheDocument();
  });
});

describe('coordinate card selection state', () => {
  function card(selected?: boolean) {
    render(
      <TaskConfigSelectionCard
        configId="cfg-1"
        configName="Coordinate 1"
        scanParams={undefined}
        selected={selected}
        isChecked={false}
        fallbackColor="#003A8C"
        onSelect={vi.fn()}
        onCheckedChange={vi.fn()}
      />
    );
    return screen.getByTestId('scan-config-coordinate-cfg-1');
  }

  it('marks a selected card as the current one', () => {
    expect(card(true)).toHaveAttribute('aria-current', 'true');
  });

  it('leaves an unselected card unmarked', () => {
    expect(card(false)).not.toHaveAttribute('aria-current');
  });

  it('leaves a card with no selection state unmarked', () => {
    expect(card()).not.toHaveAttribute('aria-current');
  });

  it('keeps the role and the name, and does not present the card as a toggle', () => {
    card(true);
    const button = screen.getByRole('button', { name: 'Coordinate 1' });
    expect(button).toBe(screen.getByTestId('scan-config-coordinate-cfg-1'));
    expect(button).not.toHaveAttribute('aria-pressed');
  });
});

describe('viewer chrome nodes table toggle', () => {
  it('keeps one id as the label flips with the state', () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <CircuitViewerChrome vizActive={false} table={{ active: false, onToggle }} />
    );

    const toggle = screen.getByTestId('viewer-nodes-table-toggle');
    expect(toggle).toHaveAccessibleName('Show nodes table');

    fireEvent.click(toggle);
    expect(onToggle).toHaveBeenCalledTimes(1);

    rerender(<CircuitViewerChrome vizActive={false} table={{ active: true, onToggle }} />);
    expect(screen.getByTestId('viewer-nodes-table-toggle')).toHaveAccessibleName(
      'Hide nodes table'
    );
  });
});
