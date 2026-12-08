import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { describe, expect, it, vi } from 'vitest';

import { AdminPagedGrid, pagedSource } from '@/admin/shared/grid';

import type { UrlUpdateEvent } from 'nuqs/adapters/testing';
import type { ISimpleColumn } from '@/features/data-grid/presets/simple-grid';

type TRow = { id: string; name: string };
type TListParams = {
  page: number;
  page_size: number;
  order_by?: string;
  order_direction?: string;
  lab?: string;
};

const ROWS: TRow[] = Array.from({ length: 45 }, (_, i) => ({ id: `r${i}`, name: `Row ${i}` }));
const COLUMNS: Array<ISimpleColumn<TRow>> = [
  { id: 'name', header: 'Name', field: 'name', sortable: true },
  { id: 'id', header: 'Id', field: 'id' },
];

function setup(searchParams: string, { urlKey }: { urlKey?: string } = {}) {
  const list = vi.fn((params: TListParams) => {
    const start = (params.page - 1) * params.page_size;
    return Promise.resolve({
      data: ROWS.slice(start, start + params.page_size),
      pagination: { total: ROWS.length },
    });
  });
  const source = pagedSource<TRow, TListParams>(list);
  const updates: UrlUpdateEvent[] = [];
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const grid = (params: { lab?: string }) => (
    <NuqsTestingAdapter
      searchParams={searchParams}
      hasMemory
      onUrlUpdate={(event) => updates.push(event)}
    >
      <QueryClientProvider client={client}>
        <AdminPagedGrid<TRow>
          what="rows"
          columns={COLUMNS}
          getRowId={(row) => row.id}
          dataSource={source}
          queryKey={['admin-grid-test']}
          params={params}
          urlKey={urlKey}
        />
      </QueryClientProvider>
    </NuqsTestingAdapter>
  );
  const view = render(grid({}));
  const lastUrl = () => updates.at(-1)?.searchParams.toString();
  return {
    ...view,
    list,
    lastUrl,
    rerenderWith: (params: { lab?: string }) => view.rerender(grid(params)),
  };
}

describe('AdminPagedGrid URL state', () => {
  it('opens on the page, size and sort in the URL', async () => {
    const { list } = setup('?page=2&size=50&sort=-name');

    await waitFor(() => expect(list).toHaveBeenCalled());
    expect(list.mock.calls[0][0]).toMatchObject({
      page: 2,
      page_size: 50,
      order_by: 'name',
      order_direction: 'desc',
    });
  });

  it('ignores a sort on a column that does not sort, a size it does not offer and a page below 1', async () => {
    const { list } = setup('?page=0&size=7&sort=id');

    await waitFor(() => expect(list).toHaveBeenCalled());
    const [params] = list.mock.calls[0];
    expect(params).toMatchObject({ page: 1, page_size: 20 });
    expect(params.order_by).toBeUndefined();
  });

  it('writes a page change to the URL', async () => {
    const { container, lastUrl } = setup('');
    await waitFor(() => expect(container.querySelector('.ant-pagination-item-2')).toBeTruthy());

    const page2 = container.querySelector('.ant-pagination-item-2');
    if (!page2) throw new Error('expected a page-2 control');
    fireEvent.click(page2);

    await waitFor(() => expect(lastUrl()).toBe('page=2'));
  });

  it('returns to page 1 when the filters change', async () => {
    const { list, lastUrl, rerenderWith } = setup('?page=3');
    await waitFor(() =>
      expect(list).toHaveBeenCalledWith(expect.objectContaining({ page: 3 }), expect.anything())
    );

    rerenderWith({ lab: 'abc' });

    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, lab: 'abc' }),
        expect.anything()
      )
    );
    expect(list).not.toHaveBeenCalledWith(
      expect.objectContaining({ page: 3, lab: 'abc' }),
      expect.anything()
    );
    await waitFor(() => expect(lastUrl()).toBe(''));
  });

  it('lets cell text be selected', async () => {
    const { findByText } = setup('');

    expect((await findByText('Row 0')).closest('.ag-selectable')).not.toBeNull();
  });

  it('reads its own params when given a urlKey', async () => {
    const { list } = setup('?page=3&payments-page=2', { urlKey: 'payments' });

    await waitFor(() => expect(list).toHaveBeenCalled());
    expect(list.mock.calls[0][0]).toMatchObject({ page: 2 });
  });
});
