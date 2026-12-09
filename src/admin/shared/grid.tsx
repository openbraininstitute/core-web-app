'use client';

import { useQuery } from '@tanstack/react-query';
import { isEqual } from 'es-toolkit';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useEffect, useState } from 'react';

import { SortDirection } from '@/features/data-grid/core';
import { SimpleGrid } from '@/features/data-grid/presets/simple-grid';
import { cn } from '@/utils/css-class';

import { Loaded, LoadFailure } from './load-state';

import type { QueryKey } from '@tanstack/react-query';
import type {
  IGridDataSource,
  IGridQuery,
  IGridState,
  IStatePersistence,
  TSortModel,
} from '@/features/data-grid/core';
import type { ISimpleColumn } from '@/features/data-grid/presets/simple-grid';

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

type TBrowseState = Pick<IGridState, 'page' | 'pageSize' | 'sort'>;

// The grid loads under its filters' key, so new filters start on page 1.
function createUrlPersistence(initial: TBrowseState, write: (state: TBrowseState) => void) {
  let saved = initial;
  let written = initial;
  let savedKey: string | undefined;
  const flush = () => {
    if (isEqual(saved, written)) return;
    written = saved;
    write(saved);
  };
  const persistence: IStatePersistence = {
    load(key) {
      if (savedKey !== undefined && savedKey !== key) saved = { ...saved, page: 1 };
      savedKey = key;
      return saved;
    },
    save(key, { page, pageSize, sort }) {
      saved = { page, pageSize, sort };
      savedKey = key;
      flush();
    },
  };
  return { persistence, flush };
}

function useUrlPersistence({ urlKey, sortable }: { urlKey?: string; sortable: string[] }) {
  const name = (key: string) => (urlKey ? `${urlKey}-${key}` : key);
  const [url, setUrl] = useQueryStates(
    {
      page: parseAsInteger.withDefault(1),
      size: parseAsInteger.withDefault(ADMIN_PAGE_SIZE),
      sort: parseAsString,
    },
    { shallow: true, urlKeys: { page: name('page'), size: name('size'), sort: name('sort') } }
  );
  const [urlState] = useState(() =>
    createUrlPersistence(
      {
        page: Math.max(url.page, 1),
        pageSize: ADMIN_PAGE_SIZES.includes(url.size) ? url.size : ADMIN_PAGE_SIZE,
        sort: parseSort(url.sort, sortable),
      },
      ({ page, pageSize, sort }) => setUrl({ page, size: pageSize, sort: sortParam(sort) })
    )
  );

  useEffect(() => urlState.flush());

  return urlState.persistence;
}

// `what` is the plural noun for the loading, empty and error text. Filters belong outside the
// grid, in `params`, and a change to them returns to page 1. A column sorts only if it says so,
// and its id is then the API's `order_by` value. A `renderCell` cell has no value, so it only
// refreshes as a new row: put whatever such a cell shows into `getRowId`.
export function AdminPagedGrid<Row>({
  what,
  columns,
  getRowId,
  dataSource,
  queryKey,
  params,
  fill,
  urlKey,
}: {
  what: string;
  columns: Array<ISimpleColumn<Row>>;
  getRowId: (row: Row) => string;
  dataSource: IGridDataSource<Row>;
  queryKey: QueryKey;
  params?: Record<string, unknown>;
  fill?: boolean;
  urlKey?: string;
}) {
  const paramsKey = JSON.stringify(params ?? {});
  const persistence = useUrlPersistence({
    urlKey,
    sortable: columns.filter((column) => column.sortable).map((column) => column.id),
  });

  return (
    <div className={cn('border-neutral-2 rounded-lg border bg-white', fill && 'min-h-0 flex-1')}>
      <SimpleGrid<Row>
        key={paramsKey}
        columns={columns.map((column) => ({ ...column, sortable: column.sortable ?? false }))}
        getRowId={getRowId}
        pageSize={ADMIN_PAGE_SIZE}
        pageSizeOptions={ADMIN_PAGE_SIZES}
        instanceKey={paramsKey}
        persistence={[persistence]}
        sortable
        rowHeight={ROW_HEIGHT}
        autoHeight={!fill}
        loadingLabel={what}
        noRowsText={`No ${what}`}
        cellTextSelection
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
};

export function AdminRowsGrid<Row>({ what, columns, rows, getRowId }: RowsGridProps<Row>) {
  return (
    <div className="border-neutral-2 rounded-lg border bg-white">
      <SimpleGrid<Row>
        columns={columns}
        rows={rows}
        getRowId={getRowId}
        rowHeight={ROW_HEIGHT}
        noRowsText={`No ${what}`}
        cellTextSelection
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
