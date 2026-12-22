import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  createDefaultOperatorRegistry,
  FilterOptionsKind,
  FilterValueKind,
  GridActionType,
  GridController,
  OperatorId,
} from '@/features/data-grid/core';
import { DataGrid } from '@/features/data-grid/react';
import { CellRendererRegistry } from '@/features/data-grid/react/cell-renderer-registry';
import { AgGridRenderer } from '@/features/data-grid/renderers/aggrid';

import type { IFilterTarget, IGridDataSource, IGridSchema } from '@/features/data-grid/core';

interface Row {
  id: string;
  kind: string;
}

const KIND: IFilterTarget = {
  id: 'default',
  label: 'Kind',
  field: 'kind',
  operators: [OperatorId.Eq],
  options: { kind: FilterOptionsKind.Facets, pickExact: true },
};

const SCHEMA: IGridSchema<Row> = {
  id: 'facets-unavailable',
  getRowId: (r) => r.id,
  columns: [{ id: 'kind', header: 'Kind', getValue: (r) => r.kind, filter: KIND }],
  advancedFilters: [{ id: 'more', label: 'More', filters: [{ ...KIND, id: 'kind2' }] }],
};

const failingFacets: IGridDataSource<Row> = {
  fetch: async () => ({ rows: [{ id: '1', kind: 'a' }], total: 1 }),
  fetchFacets: async () => {
    throw new Error('timeout');
  },
};

const quickFacets: IGridDataSource<Row> = {
  fetch: async () => ({ rows: [{ id: '1', kind: 'a' }], total: 1 }),
  fetchFacets: async () => ({ kind: [{ id: 'k', label: 'a_kind', count: 1 }] }),
};

function grid(dataSource: IGridDataSource<Row> = failingFacets): GridController<Row> {
  const controller = new GridController<Row>({
    schema: SCHEMA,
    context: { dataType: 'test' },
    defaultPageSize: 20,
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DataGrid<Row>
        controller={controller}
        dataSource={dataSource}
        renderer={AgGridRenderer}
        operators={createDefaultOperatorRegistry()}
        cellRenderers={new CellRendererRegistry()}
        queryKey={['facets-unavailable']}
        queryOptions={{ retry: false }}
      />
    </QueryClientProvider>
  );
  return controller;
}

const optionsError = () => screen.findByTestId('column-filter-options-error');

/** the grid-ready header refresh may close a filter opened just before it */
async function inColumnFilter(check: () => void) {
  await waitFor(() => {
    if (!screen.queryByTestId('column-filter-panel')) {
      fireEvent.click(screen.getByTestId('column-filter-trigger-Kind'));
    }
    check();
  });
}

describe('DataGrid — a pickExact column filter, facets answered before the grid was ready', () => {
  it('lists the buckets', async () => {
    grid(quickFacets);
    await screen.findByText('a');

    await inColumnFilter(() => expect(screen.getByText('a_kind')).toBeTruthy());
  });
});

describe('DataGrid — a pickExact filter whose facets request failed', () => {
  it('says so in the column filter', async () => {
    grid();
    await screen.findByText('a');

    await inColumnFilter(() =>
      expect(screen.getByTestId('column-filter-options-error').textContent).toBe(
        "Couldn't load the options"
      )
    );
  });

  it('says so in the toolbar filter', async () => {
    grid();
    await screen.findByText('a');
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Kind/ }));

    await waitFor(async () => expect((await optionsError()).textContent).toContain('load'));
  });

  it('goes back to Loading when a new facets request starts after a failure', async () => {
    let calls = 0;
    const controller = grid({
      fetch: async () => ({ rows: [{ id: '1', kind: 'a' }], total: 1 }),
      fetchFacets: () => {
        calls += 1;
        return calls === 1 ? Promise.reject(new Error('timeout')) : new Promise(() => {});
      },
    });
    await screen.findByText('a');
    await inColumnFilter(() =>
      expect(screen.getByTestId('column-filter-options-error')).toBeTruthy()
    );

    act(() =>
      controller.store.dispatch({
        type: GridActionType.SetFilter,
        columnId: 'kind',
        entry: {
          columnId: 'kind',
          operator: OperatorId.Eq,
          value: { kind: FilterValueKind.Text, text: 'b' },
        },
      })
    );

    await inColumnFilter(() =>
      expect(screen.getByTestId('column-filter-panel').textContent).toContain('Loading…')
    );
  });
});
