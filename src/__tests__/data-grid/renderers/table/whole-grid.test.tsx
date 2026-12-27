import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Activity, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import {
  byContext,
  createDefaultOperatorRegistry,
  GridActionType,
  GridController,
  SelectionMode,
} from '@/features/data-grid/core';
import { DataGrid } from '@/features/data-grid/react';
import { CellRendererRegistry } from '@/features/data-grid/react/cell-renderer-registry';
import { TableRenderer } from '@/features/data-grid/renderers/table/table-renderer';

import { columnIdsOf, ROWS, rowOf, SCHEMA } from './table-fixture';

import type { ComponentProps } from 'react';
import type { IGridQuery, IGridSchema } from '@/features/data-grid/core';
import type { ITestRow } from './table-fixture';

const COLUMNS = SCHEMA.columns.filter(({ id }) => id !== 'actions');

const GATED: Partial<IGridSchema<ITestRow>> = {
  columns: COLUMNS.map((column) =>
    column.id === 'species'
      ? {
          ...column,
          movable: false,
          available: byContext<boolean>({
            default: false,
            rules: [{ when: { view: 'full' }, value: true }],
          }),
        }
      : column
  ),
};

function createController(schema: Partial<IGridSchema<ITestRow>> = {}, view?: string) {
  return new GridController<ITestRow>({
    schema: { ...SCHEMA, columns: COLUMNS, ...schema },
    context: { dataType: 'test', factors: view ? { view } : {} },
    defaultPageSize: 30,
  });
}

function setup(props: Partial<ComponentProps<typeof DataGrid<ITestRow>>> = {}) {
  const client = new QueryClient();
  const operators = createDefaultOperatorRegistry();
  const cellRenderers = new CellRendererRegistry();
  const fetch = vi.fn(async ({ freeTextSearch = '' }: IGridQuery) => {
    const rows = ROWS.filter(({ name }) => name.includes(freeTextSearch));
    return { rows, total: rows.length };
  });
  return (changed: typeof props = {}) => (
    <QueryClientProvider client={client}>
      <DataGrid<ITestRow>
        controller={props.controller ?? createController()}
        dataSource={{ fetch }}
        renderer={TableRenderer}
        operators={operators}
        cellRenderers={cellRenderers}
        queryKey={['table']}
        {...props}
        {...changed}
      />
    </QueryClientProvider>
  );
}

describe('the list table in the whole grid', () => {
  it('keeps its rows and hidden columns on a page the router hides and shows again', async () => {
    const controller = createController();
    const list = setup({ controller });
    const page = (mode: 'visible' | 'hidden') => <Activity mode={mode}>{list()}</Activity>;
    const { container, rerender } = render(page('visible'));
    await screen.findByText('Alpha');
    act(() =>
      controller.store.dispatch({ type: GridActionType.SetHiddenColumns, hidden: ['species'] })
    );

    await act(async () => rerender(page('hidden')));
    await act(async () => rerender(page('visible')));

    expect(rowOf(container, 'a')).toBeInTheDocument();
    expect(columnIdsOf(container)).toEqual(['name', 'count', 'nested']);
    await waitFor(() => expect(screen.queryByTestId('data-grid-loading')).toBeNull());
  });

  it('puts a column that comes back with its view in its declared place', async () => {
    const list = setup();
    const { container, rerender } = render(list({ controller: createController(GATED, 'full') }));
    await screen.findByText('Alpha');
    expect(columnIdsOf(container)).toEqual(['name', 'species', 'count', 'nested']);

    rerender(list({ controller: createController(GATED) }));
    expect(columnIdsOf(container)).toEqual(['name', 'count', 'nested']);

    rerender(list({ controller: createController(GATED, 'full') }));
    expect(columnIdsOf(container)).toEqual(['name', 'species', 'count', 'nested']);
  });

  it.each([
    [SelectionMode.Single, ['b'], ['b']],
    [SelectionMode.Multi, ['a', 'b'], ['a', 'b']],
  ])('shows the rows its host picked and reports new ones (%s)', async (mode, both, reported) => {
    const onChange = vi.fn();
    const list = setup({ controller: createController() });
    function Host() {
      const [picked, setPicked] = useState([ROWS[0]]);
      return list({
        selection: {
          mode,
          selectedRows: picked,
          onChange: (rows) => {
            onChange(rows.map(({ id }) => id));
            setPicked(rows);
          },
        },
      });
    }
    render(<Host />);
    await screen.findByText('Alpha');
    const box = (id: string) => screen.getByTestId(`data-grid-selection-${id}`);
    expect(box('a')).toBeChecked();

    fireEvent.click(box('b'));

    expect(onChange).toHaveBeenLastCalledWith(reported);
    for (const { id } of ROWS) {
      expect(box(id).getAttribute('aria-checked')).toBe(String(both.includes(id)));
    }
  });

  it('keeps a pick while a search hides its row', async () => {
    const controller = createController({ selection: { enabled: true } });
    const search = (text: string) =>
      act(() => controller.store.dispatch({ type: GridActionType.SetFreeTextSearch, text }));
    render(setup({ controller })());
    fireEvent.click(await screen.findByTestId('data-grid-selection-a'));

    search('Beta');
    await waitFor(() => expect(screen.queryByText('Alpha')).toBeNull());
    expect(controller.store.getSnapshot().selection).toEqual(['a']);

    search('');
    expect(await screen.findByTestId('data-grid-selection-a')).toBeChecked();
  });
});
