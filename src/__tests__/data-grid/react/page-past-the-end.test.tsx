import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { GridActionType, GridController } from '@/features/data-grid/core';
import { useDataGrid } from '@/features/data-grid/react/use-data-grid';

import type { ReactNode } from 'react';
import type { IGridPage, IGridQuery, IGridSchema } from '@/features/data-grid/core';

interface IRow {
  id: string;
}

interface IProps {
  controller: GridController<IRow>;
  params?: Record<string, unknown>;
  enabled?: boolean;
}

const PAGE_SIZE = 10;
const QUERY_KEY = ['page-past-the-end'];

const schema: IGridSchema<IRow> = {
  id: 'rows',
  getRowId: (row) => row.id,
  columns: [{ id: 'id', header: 'Id' }],
};

function serverPage({ page, pageSize }: IGridQuery, total: number): IGridPage<IRow> {
  const all = Array.from({ length: total }, (_, i) => ({ id: `row-${i}` }));
  return { rows: all.slice((page - 1) * pageSize, page * pageSize), total };
}

function openOnPage(page: number) {
  const controller = new GridController<IRow>({
    schema,
    context: { dataType: 'rows' },
    defaultPageSize: PAGE_SIZE,
  });
  controller.store.dispatch({ type: GridActionType.SetPage, page });
  return controller;
}

function mount(
  controller: GridController<IRow>,
  answer: (query: IGridQuery) => IGridPage<IRow> | Promise<IGridPage<IRow>>
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const fetch = vi.fn(async (query: IGridQuery) => answer(query));
  const dataSource = { fetch };
  const { result, rerender } = renderHook(
    (props: IProps) => useDataGrid({ ...props, dataSource, queryKey: QUERY_KEY }),
    {
      initialProps: { controller } as IProps,
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    }
  );
  const askedPages = () => fetch.mock.calls.map(([query]) => query.page);
  return { client, result, rerender, askedPages };
}

describe('a page past the end of the listing', () => {
  it('opens the last page, asked for once', async () => {
    const { result, askedPages } = mount(openOnPage(5), (query) => serverPage(query, 23));

    await waitFor(() => expect(result.current.rows).toHaveLength(3));
    expect(result.current.state.page).toBe(3);
    expect(result.current.loading).toBe(false);
    expect(askedPages()).toEqual([5, 3]);
  });

  it('goes back a page when the last page is deleted, and opens it once it has rows again', async () => {
    let total = 21;
    const controller = openOnPage(3);
    const { client, result } = mount(controller, (query) => serverPage(query, total));
    await waitFor(() => expect(result.current.rows).toHaveLength(1));

    total = 20;
    await act(() => client.invalidateQueries({ queryKey: QUERY_KEY }));

    await waitFor(() => expect(result.current.rows).toHaveLength(10));
    expect(result.current.state.page).toBe(2);

    total = 25;
    act(() => controller.store.dispatch({ type: GridActionType.SetPage, page: 3 }));

    await waitFor(() => expect(result.current.rows).toHaveLength(5));
    expect(result.current.state.page).toBe(3);
  });

  it('keeps the page while the total on screen belongs to the previous listing', async () => {
    const large = Promise.withResolvers<IGridPage<IRow>>();
    const { result, rerender, askedPages } = mount(openOnPage(1), (query) =>
      query.params?.listing === 'large' ? large.promise : serverPage(query, 8)
    );
    await waitFor(() => expect(result.current.total).toBe(8));

    rerender({ controller: openOnPage(3), params: { listing: 'large' } });
    await waitFor(() => expect(askedPages()).toEqual([1, 3]));
    expect(result.current.total).toBe(8);
    expect(result.current.state.page).toBe(3);

    await act(async () => large.resolve({ rows: [], total: 90 }));
    await waitFor(() => expect(result.current.total).toBe(90));
    expect(result.current.state.page).toBe(3);
    expect(askedPages()).toEqual([1, 3]);
  });

  it('keeps the page while the listing waits for its region', async () => {
    const { result, rerender, askedPages } = mount(openOnPage(1), (query) => serverPage(query, 8));
    await waitFor(() => expect(result.current.total).toBe(8));

    rerender({ controller: openOnPage(3), params: { listing: 'large' }, enabled: false });

    expect(result.current.loading).toBe(false);
    expect(result.current.state.page).toBe(3);
    expect(askedPages()).toEqual([1]);
  });

  it('keeps the page of a source that answers with everything at once', async () => {
    const { result, askedPages } = mount(openOnPage(5), () => ({
      rows: [{ id: 'root' }],
      total: 8,
      singlePage: true,
    }));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.state.page).toBe(5);
    expect(askedPages()).toEqual([5]);
  });

  it('keeps the page of an empty listing', async () => {
    const { result, askedPages } = mount(openOnPage(5), (query) => serverPage(query, 0));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.state.page).toBe(5);
    expect(askedPages()).toEqual([5]);
  });
});
