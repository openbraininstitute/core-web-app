import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { GridActionType } from '@/features/data-grid/core';

import { ROWS, renderTable, rowOf } from './table-fixture';

const box = (id: string) => screen.getByTestId(`data-grid-selection-${id}`);
const pageBox = () => screen.getByRole('checkbox', { name: 'Select all rows on this page' });
const pick = (id: string, keys = {}) => fireEvent.click(box(id), keys);

function renderSelection(props: Parameters<typeof renderTable>[0] = {}) {
  const view = renderTable({ selectionEnabled: true, ...props });
  return { ...view, picked: () => view.controller.store.getSnapshot().selection };
}

describe('picking rows', () => {
  it('has no boxes when the list cannot be picked from', () => {
    renderTable();

    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('adds and removes one row and shows it', () => {
    const { container, picked } = renderSelection();

    pick('b');
    pick('a');
    expect(picked()).toEqual(['b', 'a']);
    expect(box('a')).toBeChecked();
    expect(rowOf(container, 'a')).toHaveAttribute('aria-selected', 'true');
    expect(rowOf(container, 'a')?.className).toContain('[--row-picked:--alpha(');
    expect(rowOf(container, 'c')).toHaveAttribute('aria-selected', 'false');

    pick('b');
    expect(picked()).toEqual(['a']);
  });

  it('picks a range with shift, and moves its end', () => {
    const { picked } = renderSelection();

    pick('b');
    pick('d', { shiftKey: true });
    expect(picked()).toEqual(['b', 'c', 'd']);

    pick('c', { shiftKey: true });
    expect(picked()).toEqual(['b', 'c']);
  });

  it('keeps the rows picked on other pages', () => {
    const { controller, picked } = renderSelection();
    act(() =>
      controller.store.dispatch({ type: GridActionType.SetSelection, ids: ['elsewhere', 'a'] })
    );

    pick('c');
    expect(picked()).toEqual(expect.arrayContaining(['elsewhere', 'a', 'c']));

    fireEvent.click(pageBox());
    fireEvent.click(pageBox());
    expect(picked()).toEqual(['elsewhere']);
  });

  it('picks the whole page from the header, which shows how much is picked', () => {
    const { picked } = renderSelection();
    expect(pageBox()).toHaveAttribute('data-state', 'unchecked');

    pick('a');
    expect(pageBox()).toHaveAttribute('data-state', 'indeterminate');

    fireEvent.click(pageBox());
    expect(picked().toSorted()).toEqual(ROWS.map(({ id }) => id));
    expect(pageBox()).toHaveAttribute('data-state', 'checked');

    fireEvent.click(pageBox());
    expect(picked()).toEqual([]);
  });

  it('leaves out the rows that cannot be picked', () => {
    const { container, controller, picked } = renderSelection({
      isRowSelectable: ({ id }) => id !== 'b',
    });
    expect(box('b')).toBeDisabled();

    fireEvent.click(pageBox());
    expect(picked()).toEqual(['a', 'c', 'd', 'e']);
    expect(pageBox()).toHaveAttribute('data-state', 'checked');

    fireEvent.click(pageBox());
    pick('a');
    pick('c', { shiftKey: true });
    expect(picked()).toEqual(['a', 'c']);

    act(() => controller.store.dispatch({ type: GridActionType.SetSelection, ids: ['b'] }));
    expect(box('b')).not.toBeChecked();
    expect(rowOf(container, 'b')).toHaveAttribute('aria-selected', 'false');
  });

  it('cannot pick a page on which no row can be picked', () => {
    renderSelection({ isRowSelectable: () => false });

    expect(pageBox()).toBeDisabled();
  });

  it('holds one row at a time in single mode, without a header box', () => {
    const { picked } = renderSelection({ selectionModeOverride: 'single' });
    expect(screen.queryByRole('checkbox', { name: 'Select all rows on this page' })).toBeNull();
    expect(box('a')).toHaveClass('rounded-full');

    pick('a');
    pick('c', { shiftKey: true });
    expect(picked()).toEqual(['c']);

    pick('c');
    expect(picked()).toEqual([]);
  });

  it('follows the schema for the mode and the header box, which the list can override', () => {
    const { update } = renderSelection({
      schema: { selection: { enabled: true, mode: 'multiRow', headerCheckbox: false } },
    });
    expect(screen.queryByRole('checkbox', { name: 'Select all rows on this page' })).toBeNull();

    update({ headerCheckbox: true });
    expect(pageBox()).toBeInTheDocument();
  });
});
