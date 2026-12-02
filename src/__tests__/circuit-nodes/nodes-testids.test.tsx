import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NodesGrid } from '@/features/circuit-nodes/components/nodes-grid';
import { PopulationsMenu } from '@/features/circuit-nodes/components/populations-menu';

import type { ComponentProps } from 'react';
import type { NodePopulation } from '@/features/circuit-nodes/types';

vi.mock('ag-grid-react', () => ({
  AgGridReact: () => <div data-testid="ag-grid-stub" />,
}));

const POPULATIONS: NodePopulation[] = [
  { name: 'cortex', type: 'biophysical', file: 'nodes.h5' },
  { name: 'ext_S1', type: 'virtual', file: 'inputs.h5' },
];

function openMenu(props: Partial<ComponentProps<typeof PopulationsMenu>> = {}) {
  render(
    <PopulationsMenu
      populations={POPULATIONS}
      hidden={[]}
      onChange={vi.fn()}
      selected="cortex"
      onSelect={vi.fn()}
      {...props}
    />
  );
  fireEvent.click(screen.getByTestId('populations-menu-trigger'));
}

describe('populations menu test ids', () => {
  it('identifies a population row by its name and carries its type', () => {
    openMenu();

    const cortex = screen.getByTestId('populations-menu-row-cortex');
    const virtual = screen.getByTestId('populations-menu-row-ext_S1');

    expect(cortex).toHaveAttribute('data-population-type', 'biophysical');
    expect(virtual).toHaveAttribute('data-population-type', 'virtual');
    expect(cortex.tagName).toBe('LI');
    expect(within(cortex).getByLabelText('Show cortex')).toBeInTheDocument();
  });

  it('puts the choose id on the button that puts the population in the nodes table', () => {
    const onSelect = vi.fn();
    openMenu({ onSelect });

    const choose = screen.getByTestId('populations-menu-choose-ext_S1');
    expect(choose.tagName).toBe('BUTTON');
    expect(choose).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('populations-menu-choose-cortex')).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    fireEvent.click(choose);
    expect(onSelect).toHaveBeenCalledWith('ext_S1');
  });

  it('keeps the row id but offers no choose button where nothing can be put on show', () => {
    openMenu({ onSelect: undefined });

    expect(screen.getByTestId('populations-menu-row-cortex')).toBeInTheDocument();
    expect(screen.queryByTestId('populations-menu-choose-cortex')).toBeNull();
  });
});

function renderGrid(props: Partial<ComponentProps<typeof NodesGrid>> = {}) {
  return render(
    <NodesGrid
      columns={[]}
      rowCount={20}
      filteredCount={null}
      datasource={{ getRows: vi.fn() }}
      exportCsv={vi.fn()}
      visibleColumns={new Set()}
      onVisibleColumnsChange={vi.fn()}
      {...props}
    />
  );
}

describe('nodes grid test ids', () => {
  it('puts the grid id on the box that holds the grid', () => {
    renderGrid();

    expect(within(screen.getByTestId('circuit-nodes-grid')).getByTestId('ag-grid-stub')).toBe(
      screen.getByTestId('ag-grid-stub')
    );
  });

  it('puts the count id on the node count', () => {
    renderGrid({ rowCount: 20 });

    expect(screen.getByTestId('circuit-nodes-count')).toHaveTextContent(/^20 nodes$/);
  });

  it('keeps the count id while a filter narrows the rows', () => {
    renderGrid({ rowCount: 20, filteredCount: 4 });

    expect(screen.getByTestId('circuit-nodes-count')).toHaveTextContent(/^4 of 20 nodes$/);
  });
});
