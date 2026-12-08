'use client';

import { useQuery } from '@tanstack/react-query';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useCallback, useState } from 'react';

import { SortDirection } from '@/features/data-grid/core';
import { SimpleGrid } from '@/features/data-grid/presets/simple-grid';
import { cn } from '@/utils/css-class';

import { Loaded, LoadFailure } from './load-state';

import type { QueryKey } from '@tanstack/react-query';
import type {
  IGridDataSource,
  IGridQuery,
  TBrowseState,
  TSortModel,
} from '@/features/data-grid/core';
import type { ISimpleBrowseState, ISimpleColumn } from '@/features/data-grid/presets/simple-grid';

const ADMIN_PAGE_SIZE = 20;
const ADMIN_PAGE_SIZES = [ADMIN_PAGE_SIZE, 50, 100];
const DESC = '-';
const ROW_HEIGHT = 56;

function toPageParams({ page, pageSize, sort, params }: IGridQuery) {
  const [primary] = sort;
  return {
    ...params,
    page,
    page_size: pageSize,
    ...(primary && { order_by: primary.columnId, order_direction: primary.direction }),
  };
}

// The grid's params are untyped; `list` states what it needs, and the page passes it in `params`.
export function pagedSource<Row, Params>(
  list: (
    params: Params,
    signal?: AbortSignal
  ) => Promise<{ data: Row[]; pagination: { total: number } }>
): IGridDataSource<Row> {
  return {
    fetch: async (query, signal) => {
      const { data, pagination } = await list(toPageParams(query) as Params, signal);
      return { rows: data, total: pagination.total };
    },
  };
}

function parseSort(raw: string | null, sortable: string[]): TSortModel {
  if (!raw) return [];
  const desc = raw.startsWith(DESC);
  const columnId = desc ? raw.slice(DESC.length) : raw;
  if (!sortable.includes(columnId)) return [];
  return [{ columnId, direction: desc ? SortDirection.Desc : SortDirection.Asc }];
}

function sortParam([primary]: TSortModel): string | null {
  if (!primary) return null;
  return primary.direction === SortDirection.Desc ? `${DESC}${primary.columnId}` : primary.columnId;
}

// Defaults stay out of the URL, and a change of filters returns to page 1.
function useUrlBrowseState({
  urlKey,
  sortable,
  params,
}: {
  urlKey?: string;
  sortable: string[];
  params?: Record<string, unknown>;
}): ISimpleBrowseState {
  const name = (key: string) => (urlKey ? `${urlKey}-${key}` : key);
  const [url, setUrl] = useQueryStates(
    { page: parseAsInteger, size: parseAsInteger, sort: parseAsString },
    { shallow: true, urlKeys: { page: name('page'), size: name('size'), sort: name('sort') } }
  );
  const paramsKey = JSON.stringify(params);
  const [pageParams, setPageParams] = useState(paramsKey);
  const filtersChanged = pageParams !== paramsKey;

  const onChange = useCallback(
    ({ page, pageSize, sort }: TBrowseState) => {
      setPageParams(paramsKey);
      setUrl({
        page: page > 1 ? page : null,
        size: pageSize === ADMIN_PAGE_SIZE ? null : pageSize,
        sort: sortParam(sort),
      });
    },
    [paramsKey, setUrl]
  );

  return {
    value: {
      page: filtersChanged ? 1 : Math.max(url.page ?? 1, 1),
      pageSize: url.size && ADMIN_PAGE_SIZES.includes(url.size) ? url.size : ADMIN_PAGE_SIZE,
      sort: parseSort(url.sort, sortable),
    },
    onChange,
  };
}

// `what` is the plural noun for the loading, empty and error text. Filters belong outside the
// grid, in `params`, and a change to them returns to page 1. A column sorts only if it says so,
// and its id is then the API's `order_by` value. A `renderCell` cell has no value, so it only
// refreshes as a new row: put whatever such a cell shows into `getRowId`. Page, page size and
// sort live in the URL; `urlKey` names them apart when a page shows more than one grid.
export function AdminPagedGrid<Row>({
  what,
  columns,
  getRowId,
  dataSource,
  queryKey,
  params,
  getRowHref,
  fill,
  urlKey,
}: {
  what: string;
  columns: Array<ISimpleColumn<Row>>;
  getRowId: (row: Row) => string;
  dataSource: IGridDataSource<Row>;
  queryKey: QueryKey;
  params?: Record<string, unknown>;
  getRowHref?: (row: Row) => string;
  fill?: boolean;
  urlKey?: string;
}) {
  const browseState = useUrlBrowseState({
    urlKey,
    sortable: columns.filter((column) => column.sortable).map((column) => column.id),
    params,
  });

  return (
    <div className={cn('border-neutral-2 rounded-lg border bg-white', fill && 'min-h-0 flex-1')}>
      <SimpleGrid<Row>
        key={JSON.stringify(params)}
        columns={columns.map((column) => ({ ...column, sortable: column.sortable ?? false }))}
        getRowId={getRowId}
        pageSize={ADMIN_PAGE_SIZE}
        pageSizeOptions={ADMIN_PAGE_SIZES}
        browseState={browseState}
        sortable
        rowHeight={ROW_HEIGHT}
        autoHeight={!fill}
        loadingLabel={what}
        noRowsText={`No ${what}`}
        getRowHref={getRowHref}
        serverSide={{
          dataSource,
          queryKey,
          params,
          renderError: (error) => <LoadFailure error={error} what={what} />,
        }}
      />
    </div>
  );
}

type RowsGridProps<Row> = {
  what: string;
  columns: Array<ISimpleColumn<Row>>;
  rows: Row[];
  getRowId: (row: Row) => string;
  getRowHref?: (row: Row) => string;
};

export function AdminRowsGrid<Row>({
  what,
  columns,
  rows,
  getRowId,
  getRowHref,
}: RowsGridProps<Row>) {
  return (
    <div className="border-neutral-2 rounded-lg border bg-white">
      <SimpleGrid<Row>
        columns={columns}
        rows={rows}
        getRowId={getRowId}
        rowHeight={ROW_HEIGHT}
        noRowsText={`No ${what}`}
        getRowHref={getRowHref}
      />
    </div>
  );
}

// For a short, unpaged list. Client mode has no loading state of its own.
export function AdminQueryGrid<Row>({
  queryKey,
  queryFn,
  ...grid
}: Omit<RowsGridProps<Row>, 'rows'> & {
  queryKey: QueryKey;
  queryFn: (signal: AbortSignal) => Promise<Row[]>;
}) {
  const query = useQuery({ queryKey, queryFn: ({ signal }) => queryFn(signal) });

  return (
    <Loaded query={query} what={grid.what}>
      {(rows) => <AdminRowsGrid {...grid} rows={rows} />}
    </Loaded>
  );
}
