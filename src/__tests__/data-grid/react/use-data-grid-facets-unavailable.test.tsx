/**
 * A list sourced from facets loads until they arrive. When none will come, the grid says
 * so, so the list can stop loading: the facets request failed, or the rows answered
 * without facets and there is no facets request.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, renderHook, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';

import { createDefaultOperatorRegistry, GridController } from '@/features/data-grid/core';
import { DataGrid, useDataGrid } from '@/features/data-grid/react';
import { CellRendererRegistry } from '@/features/data-grid/react/cell-renderer-registry';

import type { ReactNode } from 'react';
import type { IGridDataSource, IGridSchema, TFacets } from '@/features/data-grid/core';

interface Row {
  id: string;
}

const SCHEMA: IGridSchema<Row> = {
  id: 'test',
  getRowId: (r) => r.id,
  columns: [{ id: 'x', header: 'X' }],
};

const FACETS = { x: [{ id: 'a', label: 'a', count: 1 }] };
const PAGE = { rows: [{ id: '1' }], total: 1 };

function grid(dataSource: IGridDataSource<Row>) {
  const client = new QueryClient();
  const controller = new GridController<Row>({
    schema: SCHEMA,
    context: { dataType: 'test' },
    defaultPageSize: 20,
  });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  // the facets request takes only `retry` from the grid's options, not the client defaults
  const queryOptions = { retry: false };
  return renderHook(
    () => useDataGrid<Row>({ controller, dataSource, queryKey: ['test'], queryOptions }),
    { wrapper }
  ).result;
}

describe('useDataGrid — facets that will not come', () => {
  it('is unavailable once the facets request fails', async () => {
    const result = grid({
      fetch: async () => PAGE,
      fetchFacets: async () => {
        throw new Error('timeout');
      },
    });

    expect(result.current.facetsUnavailable).toBe(false);
    await waitFor(() => expect(result.current.facetsUnavailable).toBe(true));
    expect(result.current.rows).toEqual(PAGE.rows);
  });

  it('is not unavailable while the facets request runs, nor once it answers', async () => {
    let answer: (facets: typeof FACETS) => void = () => {};
    const result = grid({
      fetch: async () => PAGE,
      fetchFacets: () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    });

    await waitFor(() => expect(result.current.rows).toEqual(PAGE.rows));
    expect(result.current.facetsUnavailable).toBe(false);
    answer(FACETS);
    await waitFor(() => expect(result.current.facets).toEqual(FACETS));
    expect(result.current.facetsUnavailable).toBe(false);
  });

  it('is unavailable when the rows answer without facets and there is no facets request', async () => {
    const result = grid({ fetch: async () => PAGE });

    await waitFor(() => expect(result.current.facetsUnavailable).toBe(true));
  });

  it('is not unavailable when the rows carry the facets', async () => {
    const result = grid({ fetch: async () => ({ ...PAGE, facets: FACETS }) });

    await waitFor(() => expect(result.current.facets).toEqual(FACETS));
    expect(result.current.facetsUnavailable).toBe(false);
  });
});

describe('DataGrid — a host that computes the facets itself', () => {
  it('trusts the host while its facets load, though the rows carry none', async () => {
    const seen: boolean[] = [];
    let rowsShown = 0;
    const controller = new GridController<Row>({
      schema: SCHEMA,
      context: { dataType: 'test' },
      defaultPageSize: 20,
    });
    const client = new QueryClient();
    const page = (facets: TFacets | undefined, facetsUnavailable: boolean) => (
      <QueryClientProvider client={client}>
        <DataGrid<Row>
          controller={controller}
          dataSource={{ fetch: async () => PAGE }}
          renderer={(props) => {
            seen.push(Boolean(props.facetsUnavailable));
            rowsShown = props.rows.length;
            return null;
          }}
          operators={createDefaultOperatorRegistry()}
          cellRenderers={new CellRendererRegistry()}
          queryKey={['host-facets']}
          facets={facets}
          facetsUnavailable={facetsUnavailable}
          showColumnChooser={false}
        />
      </QueryClientProvider>
    );

    const { rerender } = render(page(undefined, false));
    await waitFor(() => expect(rowsShown).toBe(1));
    expect(seen.at(-1)).toBe(false);

    rerender(page(undefined, true));
    expect(seen.at(-1)).toBe(true);

    rerender(page(FACETS, true));
    expect(seen.at(-1)).toBe(false);
  });
});
