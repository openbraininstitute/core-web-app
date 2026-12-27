import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { GridActionType, OperatorId } from '@/features/data-grid/core';
import { CellRendererRegistry } from '@/features/data-grid/react/cell-renderer-registry';

import { cellOf, columnIdsOf, headerOf, renderTable, SCHEMA, tracksOf } from './table-fixture';

import type { IColumnModel } from '@/features/data-grid/core';
import type { ITestRow } from './table-fixture';

const changed = (id: string, change: Partial<IColumnModel<ITestRow>>) => ({
  columns: SCHEMA.columns.map((column) => (column.id === id ? { ...column, ...change } : column)),
});

describe('the columns', () => {
  it('follow the stored order and leave the pinned ones at the edge', () => {
    const { container, controller } = renderTable();
    expect(columnIdsOf(container)).toEqual(['name', 'species', 'count', 'nested', 'actions']);

    act(() =>
      controller.store.dispatch({
        type: GridActionType.SetColumnOrder,
        order: ['actions', 'nested', 'name'],
      })
    );

    expect(columnIdsOf(container).at(-1)).toBe('actions');
    expect(columnIdsOf(container).indexOf('nested')).toBeLessThan(
      columnIdsOf(container).indexOf('name')
    );
    expect(columnIdsOf(container)).toHaveLength(5);
  });

  it('put a column pinned left first, after the checkboxes', () => {
    const { container } = renderTable({
      selectionEnabled: true,
      schema: changed('nested', { pinned: 'left' }),
    });

    expect(columnIdsOf(container)[0]).toBe('nested');
    expect(tracksOf(container)).toBe('48px 110px minmax(220px, 2fr) 200px 140px 90px');
    expect(cellOf(container, 'a', 'nested')).toHaveStyle({ left: 'var(--left-0)' });
    expect(container.querySelector<HTMLElement>('.table-scrollbar')).toHaveStyle({
      '--left-0': '48px',
      '--pinned-left': '158px',
      '--pinned-right': '90px',
    });
  });

  it('go away when hidden', () => {
    const { container, controller } = renderTable();

    act(() =>
      controller.store.dispatch({ type: GridActionType.SetHiddenColumns, hidden: ['species'] })
    );

    expect(columnIdsOf(container)).toEqual(['name', 'count', 'nested', 'actions']);
    expect(cellOf(container, 'a', 'species')).toBeNull();
    expect(tracksOf(container)).toBe('minmax(220px, 2fr) 140px 110px 90px');
  });

  it('take a stored width before the declared one', () => {
    const { container, controller } = renderTable();

    act(() => {
      controller.store.dispatch({
        type: GridActionType.SetColumnWidth,
        columnId: 'name',
        width: 300,
      });
      controller.store.dispatch({
        type: GridActionType.SetColumnWidth,
        columnId: 'count',
        width: 20,
      });
    });

    expect(tracksOf(container)).toBe('300px 200px 36px 110px minmax(0, 1fr) 90px');
  });

  it('fit their content when the schema asks for it', () => {
    const { container } = renderTable({
      schema: changed('species', { width: { fitContent: true, minWidth: 80 } }),
    });

    expect(tracksOf(container)).toBe('minmax(220px, 2fr) max-content 140px 110px 90px');
    expect(headerOf(container, 'species')).toHaveStyle({ minWidth: '80px' });
  });

  it('keep the widths of the last rows while a fitted list has none', () => {
    const schema = changed('species', { width: { fitContent: true } });
    const rect = { width: 131, left: 0 } as DOMRect;
    const measure = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect);
    const { container, update } = renderTable({ schema, section: 'kept-widths' });
    expect(tracksOf(container)).toContain('max-content');

    update({ rows: [], loading: true });
    expect(tracksOf(container)).toContain(' 131px ');

    update({});
    expect(tracksOf(container)).toContain('max-content');
    measure.mockRestore();
  });
});

describe('a header', () => {
  it('sorts by a click and adds a second column with shift', () => {
    const { controller } = renderTable();

    fireEvent.click(screen.getByTitle('Name'));
    const sorted = () => controller.store.getSnapshot().sort.map(({ columnId }) => columnId);
    expect(sorted()).toEqual(['name']);

    fireEvent.click(screen.getByTitle('Species'), { shiftKey: true });
    expect(sorted().toSorted()).toEqual(['name', 'species']);

    fireEvent.click(screen.getByTitle('Species'));
    expect(sorted()).toEqual(['species']);
  });

  it('offers its filter, whose keys and pointer stay in the panel', () => {
    const { container, controller } = renderTable({
      schema: changed('name', { filter: { operators: [OperatorId.Ilike] } }),
    });
    const order = columnIdsOf(container);
    expect(screen.queryByTestId('column-filter-trigger-Species')).toBeNull();

    fireEvent.click(screen.getByTestId('column-filter-trigger-Name'));
    const panel = screen.getByTestId('column-filter-panel');
    fireEvent.keyDown(panel, { key: 'ArrowRight', shiftKey: true });
    fireEvent.pointerDown(panel, { button: 0, isPrimary: true, clientX: 0 });
    fireEvent.pointerMove(window, { clientX: 60 });

    expect(screen.queryByTestId('data-grid-column-ghost')).toBeNull();
    expect(columnIdsOf(container)).toEqual(order);
    expect(controller.store.getSnapshot().sort).toEqual([]);
  });

  it('can be a registered component', () => {
    renderTable({
      schema: changed('nested', { headerRenderer: 'own' }),
      cellRenderers: new CellRendererRegistry().registerHeader('own', ({ label }) => (
        <em>own {label}</em>
      )),
    });

    expect(screen.getByText('own Nested')).toBeInTheDocument();
  });

  it('shows the facets that arrive after the rows', () => {
    const { update } = renderTable({
      schema: changed('species', {
        filter: {
          operators: [OperatorId.In],
          field: 'species',
          facetKey: 'species',
          options: { kind: 'facets' },
        },
      }),
    });
    fireEvent.click(screen.getByTestId('column-filter-trigger-Species'));
    expect(screen.queryByText('Mus musculus')).toBeNull();

    update({ facets: { species: [{ id: 'm', label: 'Mus musculus', count: 3 }] } });

    expect(screen.getByText('Mus musculus')).toBeInTheDocument();
  });
});
