import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SortDirection } from '@/features/data-grid/core';
import { SimpleGrid } from '@/features/data-grid/presets/simple-grid';

import type { IGridDataSource, IGridQuery, TBrowseState } from '@/features/data-grid/core';
import type { ISimpleColumn } from '@/features/data-grid/presets/simple-grid';

type TRow = { id: string; name: string };

const ROWS: TRow[] = ['One', 'Two', 'Three', 'Four', 'Five'].map((name) => ({ id: name, name }));
const COLUMNS: Array<ISimpleColumn<TRow>> = [
  { id: 'name', header: 'Name', field: 'name', sortable: true },
];

function setup(value: TBrowseState) {
  const fetch = vi.fn((query: IGridQuery) => {
    const sorted = query.sort[0]?.direction === SortDirection.Desc ? [...ROWS].reverse() : ROWS;
    const start = (query.page - 1) * query.pageSize;
    return Promise.resolve({ rows: sorted.slice(start, start + query.pageSize), total: 5 });
  });
  const dataSource: IGridDataSource<TRow> = { fetch };
  const onChange = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const grid = (browse: TBrowseState) => (
    <QueryClientProvider client={client}>
      <SimpleGrid
        columns={COLUMNS}
        getRowId={(r) => r.id}
        sortable
        pageSize={2}
        serverSide={{ dataSource, queryKey: ['browse-state'] }}
        browseState={{ value: browse, onChange }}
      />
    </QueryClientProvider>
  );
  const view = render(grid(value));
  return {
    ...view,
    fetch,
    onChange,
    rerenderWith: (next: TBrowseState) => view.rerender(grid(next)),
  };
}

const lastQuery = (fetch: ReturnType<typeof setup>['fetch']) => fetch.mock.lastCall?.[0];

describe('SimpleGrid browseState', () => {
  it('starts on the page, size and sort it is given', async () => {
    const sort = [{ columnId: 'name', direction: SortDirection.Desc }];
    const { container, fetch } = setup({ page: 2, pageSize: 2, sort });

    await waitFor(() => expect(container.textContent).toContain('Three'));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(lastQuery(fetch)).toMatchObject({ page: 2, pageSize: 2, sort });
  });

  it('reports a page change', async () => {
    const { container, onChange } = setup({ page: 1, pageSize: 2, sort: [] });
    await waitFor(() => expect(container.querySelector('.ant-pagination-item-3')).toBeTruthy());

    const page3 = container.querySelector('.ant-pagination-item-3');
    if (!page3) throw new Error('expected a page-3 control');
    fireEvent.click(page3);

    await waitFor(() =>
      expect(onChange).toHaveBeenLastCalledWith({ page: 3, pageSize: 2, sort: [] })
    );
  });

  it('follows a value changed by the host', async () => {
    const { container, fetch, rerenderWith } = setup({ page: 3, pageSize: 2, sort: [] });
    await waitFor(() => expect(container.textContent).toContain('Five'));

    rerenderWith({ page: 1, pageSize: 2, sort: [] });

    await waitFor(() => expect(container.textContent).toContain('One'));
    expect(lastQuery(fetch)).toMatchObject({ page: 1 });
  });
});
