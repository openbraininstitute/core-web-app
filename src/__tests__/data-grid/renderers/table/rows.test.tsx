import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GridActionType } from '@/features/data-grid/core';

import { cellOf, renderTable, rowOf, SCHEMA } from './table-fixture';

import type { IDetailRuntime } from '@/features/data-grid/react';
import type { ITestRow } from './table-fixture';

const DETAIL: IDetailRuntime<ITestRow> = {
  provider: { canExpand: (row) => row.id !== 'b' },
  render: ({ row, state }) => (
    <p data-testid={`detail-${row.id}`}>
      {row.name} hides {state?.hiddenColumns.join() || 'nothing'}
      <button type="button">inside</button>
    </p>
  ),
};

const expander = (container: Element, id: string) =>
  rowOf(container, id)?.querySelector('[data-grid-expander]');

function present<T>(value: T | null | undefined): T {
  if (value == null) throw new Error('expected an element');
  return value;
}

describe('the cells', () => {
  it('show the value of a getter, of a field and of a nested field', () => {
    const { container } = renderTable();

    expect(cellOf(container, 'a', 'name')).toHaveTextContent('Alpha');
    expect(cellOf(container, 'a', 'count')).toHaveTextContent('1');
    expect(cellOf(container, 'a', 'nested')).toHaveTextContent('n1');
    expect(cellOf(container, 'a', 'count')).toHaveClass('justify-end', 'text-right');
  });

  it('show a grey dash for an empty value', () => {
    const { container } = renderTable();

    expect(cellOf(container, 'b', 'species')).toHaveTextContent('—');
    expect(cellOf(container, 'b', 'species')).toHaveClass('text-gray-300');
    expect(cellOf(container, 'a', 'species')).not.toHaveClass('text-gray-300');
  });

  it('are named by role, so tests and guided tours find them', () => {
    const { container } = renderTable();

    expect(screen.getByRole('grid')).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader')).toHaveLength(SCHEMA.columns.length);
    expect(screen.getAllByRole('row')).toHaveLength(6);
    expect(cellOf(container, 'a', 'name')).toHaveAttribute('role', 'gridcell');
    expect(rowOf(container, 'b')).toHaveAttribute('row-index', '1');
  });
});

describe('a row', () => {
  it('carries its test id, its own class and the tint of the open record', () => {
    const { container, update } = renderTable({
      getRowTestId: (row) => `row-${row.name}`,
      getRowClass: (row) => (row.id === 'b' ? 'greyed' : undefined),
      activeRowId: 'a',
    });

    expect(screen.getByTestId('row-Beta')).toHaveClass('greyed');
    expect(screen.getByTestId('row-Alpha')).not.toHaveClass('greyed');
    expect(rowOf(container, 'a')?.className).toContain('[--row-active:--alpha(');
    expect(rowOf(container, 'b')?.className).not.toContain('[--row-active:--alpha(');

    update({ activeRowId: 'b' });
    expect(rowOf(container, 'a')?.className).not.toContain('[--row-active:--alpha(');
    expect(rowOf(container, 'b')?.className).toContain('[--row-active:--alpha(');
  });

  it('opens by a click on a cell and by Enter', () => {
    const onRowClick = vi.fn();
    const { container } = renderTable({ onRowClick });

    fireEvent.click(present(cellOf(container, 'a', 'name')));
    expect(onRowClick).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'a' }));

    fireEvent.keyDown(present(rowOf(container, 'c')), { key: 'Enter' });
    expect(onRowClick).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'c' }));
    expect(onRowClick).toHaveBeenCalledTimes(2);
  });

  it('stays closed for a control in a cell, its icon and its Enter key', () => {
    const onRowClick = vi.fn();
    renderTable({ onRowClick });

    fireEvent.click(screen.getByTestId('action-a'));
    fireEvent.click(screen.getByTestId('action-icon-a'));
    fireEvent.keyDown(screen.getByTestId('action-a'), { key: 'Enter' });

    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('stays closed for a click beside its checkbox', () => {
    const onRowClick = vi.fn();
    renderTable({ onRowClick, selectionEnabled: true });

    fireEvent.click(present(screen.getByTestId('data-grid-selection-a').closest('td')));

    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('shows no hand pointer when a click does nothing', () => {
    const { container, update } = renderTable();
    expect(rowOf(container, 'a')).not.toHaveClass('cursor-pointer');

    update({ onRowClick: vi.fn() });
    expect(rowOf(container, 'a')).toHaveClass('cursor-pointer');
  });
});

describe('the rows that open', () => {
  it('open and close their detail from the first column', () => {
    const onRowClick = vi.fn();
    const { container, controller } = renderTable({ detail: DETAIL, onRowClick });

    fireEvent.click(present(expander(container, 'a')));
    expect(controller.store.getSnapshot().expanded).toEqual(['a']);
    expect(rowOf(container, 'a')?.nextElementSibling).toContainElement(
      screen.getByTestId('detail-a')
    );

    fireEvent.click(screen.getByText('inside'));
    fireEvent.click(screen.getByTestId('detail-a'));
    fireEvent.click(present(expander(container, 'a')));
    expect(screen.queryByTestId('detail-a')).toBeNull();
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('offer no toggle on a row without a detail', () => {
    const { container } = renderTable({ detail: DETAIL });

    expect(expander(container, 'a')).toBeInTheDocument();
    expect(expander(container, 'b')).toBeNull();
  });

  it('tell the detail which columns are hidden', () => {
    const { container, controller } = renderTable({ detail: DETAIL });
    fireEvent.click(present(expander(container, 'a')));

    act(() =>
      controller.store.dispatch({ type: GridActionType.SetHiddenColumns, hidden: ['count'] })
    );

    expect(screen.getByTestId('detail-a')).toHaveTextContent('Alpha hides count');
  });

  it('give the detail the least height of the schema', () => {
    const { container } = renderTable({
      detail: DETAIL,
      schema: { detail: { rendererKey: 'detail', minHeight: 90 } },
    });
    fireEvent.click(present(expander(container, 'a')));

    expect(screen.getByTestId('detail-a').parentElement).toHaveStyle({ minHeight: '90px' });
  });

  it.each(['left', 'right'] as const)('hold the toggle at the %s of a chosen column', (align) => {
    const onRowClick = vi.fn();
    const { container } = renderTable({
      detail: DETAIL,
      onRowClick,
      expandColumn: { columnId: 'name', align, renderExpander: (open) => (open ? 'less' : 'more') },
    });
    const cell = present(cellOf(container, 'a', 'name'));
    const toggle = present(expander(container, 'a'));

    expect(cell).toContainElement(toggle as HTMLElement);
    expect(cell).toHaveTextContent(align === 'left' ? 'moreAlpha' : 'Alphamore');
    expect(container.querySelectorAll('thead th')).toHaveLength(SCHEMA.columns.length);

    fireEvent.click(cell);
    expect(onRowClick).not.toHaveBeenCalled();
    fireEvent.click(toggle);
    expect(screen.getByTestId('detail-a')).toBeInTheDocument();
    expect(cell).toHaveTextContent('less');
  });
});

describe('the card under a row', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const card = () => screen.queryByTestId('data-grid-row-hover-card');
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  const rowHoverCard = (row: ITestRow) => <p>About {row.name}</p>;

  it('comes when the pointer rests on a row and goes when it leaves', () => {
    const { container } = renderTable({ rowHoverCard });

    fireEvent.pointerOver(present(cellOf(container, 'a', 'name')));
    wait(399);
    expect(card()).toBeNull();
    wait(1);
    expect(card()).toHaveTextContent('About Alpha');

    fireEvent.pointerOut(present(cellOf(container, 'a', 'name')));
    fireEvent.pointerOver(present(cellOf(container, 'b', 'name')));
    wait(1);
    expect(card()).toHaveTextContent('About Beta');

    fireEvent.pointerOut(present(cellOf(container, 'b', 'name')));
    wait(120);
    expect(card()).toBeNull();
  });

  it('goes at once when the list scrolls', () => {
    const { container } = renderTable({ rowHoverCard });
    fireEvent.pointerOver(present(cellOf(container, 'a', 'name')));
    wait(400);

    fireEvent.scroll(present(container.querySelector('.table-scrollbar')));

    expect(card()).toBeNull();
  });

  it('stays away from pinned columns and from columns with a card of their own', () => {
    const { container } = renderTable({
      rowHoverCard,
      schema: {
        columns: SCHEMA.columns.map((column) =>
          column.id === 'species' ? { ...column, ownHoverCard: true } : column
        ),
      },
    });

    fireEvent.pointerOver(present(cellOf(container, 'a', 'actions')));
    wait(500);
    expect(card()).toBeNull();

    fireEvent.pointerOver(present(cellOf(container, 'a', 'species')));
    wait(500);
    expect(card()).toBeNull();
  });
});

describe('the overlays', () => {
  it('name what is loading, over the rows of the page before', () => {
    renderTable({ loading: true, loadingLabel: 'activities' });

    expect(screen.getByTestId('data-grid-loading')).toHaveTextContent('Loading activities');
    expect(screen.getByText('Alpha')).toBeInTheDocument();
  });

  it('say that the list is empty only once it is loaded', () => {
    const { update } = renderTable({ rows: [], loading: true });
    expect(screen.getByTestId('data-grid-loading')).toHaveTextContent('Loading entities');
    expect(screen.queryByText('No entities to show')).toBeNull();

    update({ loading: false });
    expect(screen.queryByTestId('data-grid-loading')).toBeNull();
    expect(screen.getByText('No entities to show')).toBeInTheDocument();

    update({ loading: false, noRowsOverlay: <p>Nothing here</p> });
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
    expect(screen.queryByText('No entities to show')).toBeNull();
  });
});
