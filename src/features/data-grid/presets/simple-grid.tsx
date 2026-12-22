'use client';

import { AgGridReact } from 'ag-grid-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Align, SelectionMode } from '@/features/data-grid/core';
import { InMemoryGrid } from '@/features/data-grid/presets/in-memory-grid';
import {
  keepsBlankWhenEmpty,
  withEmptyPlaceholder,
} from '@/features/data-grid/renderers/aggrid/empty-cell';
import { registerDataGridModules } from '@/features/data-grid/renderers/aggrid/register-modules';
import { dataGridLocaleText, dataGridTheme } from '@/features/data-grid/renderers/aggrid/theme';
import { cn } from '@/utils/css-class';

import type { UseQueryOptions } from '@tanstack/react-query';
import type {
  ColDef,
  GetRowIdParams,
  GridApi,
  GridReadyEvent,
  ICellRendererParams,
  IHeaderParams,
  RowSelectionOptions,
  RowStyle,
  SelectionChangedEvent,
} from 'ag-grid-community';
import type { ReactNode } from 'react';
import type {
  IColumnModel,
  IGridDataSource,
  IGridPage,
  IStatePersistence,
  OperatorRegistry,
  TSelectionMode,
  TSortModel,
} from '@/features/data-grid/core';
import type { IServerGridState } from '@/features/data-grid/react';
import type { CellRendererRegistry } from '@/features/data-grid/react/cell-renderer-registry';

registerDataGridModules();

/**
 * A column for {@link SimpleGrid}: the renderer-agnostic {@link IColumnModel} plus
 * the extras a static/nested table needs in place of the server grid's registries —
 * an inline `renderCell` and a rich `headerNode`. Pinning comes from the base model.
 */
export interface ISimpleColumn<Row = unknown> extends IColumnModel<Row> {
  /** Inline React cell renderer. Wins over `getValue`/`field` when present. */
  renderCell?: (row: Row) => ReactNode;
  /** Rich header node; falls back to the plain `header` string when omitted. */
  headerNode?: ReactNode;
  /** Grow the row height to fit this cell's content (AG Grid `autoHeight`). */
  autoHeight?: boolean;
  /** Wrap long cell text instead of truncating (AG Grid `wrapText`). */
  wrapText?: boolean;
}

/**
 * Row-selection config for {@link SimpleGrid}, rendering a pinned checkbox/radio
 * column. Controlled when `selectedIds` is provided; otherwise the grid manages its
 * own selection and only emits through `onSelectionChange`.
 */
export interface ISimpleRowSelection<Row> {
  /** `Single` renders radio buttons; `Multi` renders checkboxes. */
  mode: TSelectionMode;
  /**
   * Controlled selection by row id (matched against `getRowId`, falling back to
   * AG Grid's internal node id). Omit for an uncontrolled grid.
   */
  selectedIds?: string[];
  /** Emitted on user-driven selection changes with the selected ids and rows. */
  onSelectionChange?: (ids: string[], rows: Row[]) => void;
}

/**
 * Server-side config for {@link SimpleGrid}. When set, header sort/filter and the
 * pager dispatch to the store and React Query refetches via `dataSource.fetch`; the
 * data source owns filtering/sorting/paging and `rows` is ignored.
 */
export interface ISimpleServerSide<Row> {
  /** Resolves a {@link IGridQuery} into a `{ rows, total, facets }` page. */
  dataSource: IGridDataSource<Row>;
  /** Stable base React Query key; the built query is appended so changes refetch. */
  queryKey: ReadonlyArray<unknown>;
  /** Opaque host params merged into the request (brain-region, scope, …). */
  params?: Record<string, unknown>;
  /** Gate the fetch (default: true). */
  enabled?: boolean;
  /** Total row count fallback when the data source doesn't return one. */
  total?: number;
  /** pass-through React Query options (refetchOnWindowFocus, staleTime, retry, …). */
  queryOptions?: Omit<UseQueryOptions<IGridPage<Row>>, 'queryKey' | 'queryFn'>;
  /**
   * Rendered when the fetch fails; omit to fall back to an empty grid, which is
   * indistinguishable from a listing with no rows. `hasRows` is false on a first-load
   * failure, where this replaces the grid, and true on a later one, where it is a banner
   * above the last page that loaded — size the content accordingly.
   */
  renderError?: (error: unknown, info: { hasRows: boolean }) => ReactNode;
  /**
   * Notified with the fetch status and row total, derived from React Query so a cache
   * hit still reports. Use for host-level empty/loading states.
   */
  onStateChange?: (result: IServerGridState) => void;
}

export interface ISimpleGridProps<Row> {
  /** Column definitions. */
  columns: Array<ISimpleColumn<Row>>;
  /** Row data. Ignored when {@link ISimpleGridProps.serverSide} is set. */
  rows?: Row[];
  /** Stable row identity. Omit to let AG Grid assign internal ids. */
  getRowId?: (row: Row) => string;
  /** Enable client-side pagination (default: false). */
  pagination?: boolean;
  /** Page size when pagination is enabled (default: 20). */
  pageSize?: number;
  /** Enable client-side sorting (default: false). Per-column via `column.sortable`. */
  sortable?: boolean;
  /** Hide the column header row. */
  hideHeader?: boolean;
  /**
   * AG Grid `domLayout` (default: `true`, i.e. `autoHeight` — the grid grows to fit
   * every row, which is what lets it embed inside an expanded detail row).
   *
   * Pass `false` for a grid in a FIXED-HEIGHT container: it then fills that container,
   * pins the header and scrolls its rows internally, keeping the pagination in view.
   * Leaving it on inside a bounded box makes the whole grid overflow — header scrolled
   * away, pager below the fold, and anything rendered after the grid pushed off-screen.
   */
  autoHeight?: boolean;
  /** Fixed data-row height in pixels; useful for rows containing fixed-size previews. */
  rowHeight?: number;
  /**
   * Size each column without `flex` to fit its values, like a double-click on its edge,
   * with long headers wrapped onto more lines. Basic engine only.
   */
  fitColumns?: boolean;
  /** Enable a pinned checkbox/radio selection column. Omit to disable selection. */
  rowSelection?: ISimpleRowSelection<Row>;
  /** Draw the divider border on pinned columns (default: true). */
  pinnedColumnBorder?: boolean;
  /** noun shown in the server-mode loading overlay as `loading {label}` (default: `entities`). */
  loadingLabel?: string;
  /** Extra classes for the grid wrapper. */
  className?: string;
  onRowClick?: (row: Row) => void;
  /** Lets the user select and copy cell text. */
  cellTextSelection?: boolean;
  /** Key the `persistence` adapters load and save the grid's state under. */
  instanceKey?: string;
  /** Activates the enhanced engine. */
  persistence?: IStatePersistence[];

  /**
   * Enable per-column header filter popovers; only columns declaring a `filter` show
   * the icon. Activates the enhanced engine (store-driven sort + in-memory filtering).
   */
  filterable?: boolean;
  /** Show the column show/hide chooser above the grid. Activates the enhanced engine. */
  showColumnChooser?: boolean;
  /** Default sort applied (enhanced engine only) when the user has set none. */
  defaultSort?: TSortModel;
  /** Empty-state text, for rows that aren't entities. */
  noRowsText?: string;
  /** Page-size choices for the enhanced engine's pagination size changer. */
  pageSizeOptions?: number[];
  /** Operator catalog for the filter editors (default: the standard registry). */
  operators?: OperatorRegistry;
  /**
   * Resolves a column's `cellRenderer` key to a component. Needed when reusing a
   * binding's schema columns, which name renderers by key rather than inline.
   */
  cellRenderers?: CellRendererRegistry;
  /**
   * Opt into server mode: sort/filter/pagination are resolved by the data source
   * rather than in memory. Routes to the enhanced engine.
   */
  serverSide?: ISimpleServerSide<Row>;
}

/** Inline cell renderer host — invokes the column's `renderCell` with the row. */
function SimpleRenderCell<Row>(
  props: ICellRendererParams<Row> & { render: (row: Row) => ReactNode }
) {
  return props.data != null ? props.render(props.data) : null;
}

/** Rich header host — renders the column's `headerNode`. */
function SimpleHeaderCell(props: IHeaderParams & { node: ReactNode }) {
  return <>{props.node}</>;
}

/**
 * Map {@link ISimpleColumn}s to AG Grid `ColDef`s for the client-side row model —
 * `renderers/aggrid/col-def-mapper.ts` minus the server-grid concerns (custom sort
 * header, filter popovers, expand column).
 */
export function buildSimpleColDefs<Row>(
  columns: Array<ISimpleColumn<Row>>,
  options: { sortable: boolean }
): Array<ColDef<Row>> {
  return columns.map((c) => {
    const colDef: ColDef<Row> = {
      colId: c.id,
      headerName: c.header,
      width: c.width?.width,
      minWidth: c.width?.minWidth,
      // an explicit width wins over flex sizing
      flex: c.width?.width != null ? undefined : c.width?.flex,
      resizable: c.width?.resizable ?? true,
      sortable: options.sortable && (c.sortable ?? true),
      pinned: c.pinned,
      autoHeight: c.autoHeight,
      wrapText: c.wrapText,
      // top-align tall auto-height content instead of centring it
      cellStyle: c.autoHeight ? { display: 'flex', alignItems: 'flex-start' } : undefined,
      cellClass:
        c.align === Align.Right
          ? 'ag-right-aligned-cell'
          : c.align === Align.Center
            ? 'ag-center-aligned-cell'
            : undefined,
      headerClass: c.align === Align.Right ? 'ag-right-aligned-header' : undefined,
    };

    if (c.headerNode !== undefined) {
      colDef.headerComponent = SimpleHeaderCell;
      colDef.headerComponentParams = { node: c.headerNode };
    }

    if (c.renderCell) {
      colDef.cellRenderer = SimpleRenderCell;
      colDef.cellRendererParams = { render: c.renderCell };
    } else if (c.getValue) {
      const getValue = c.getValue;
      colDef.valueGetter = (p) => (p.data ? (getValue(p.data) ?? null) : null);
    } else {
      // `field` may be a dotted path; cast past AG Grid's keyof-based field type
      colDef.field = (c.field ?? c.id) as ColDef<Row>['field'];
    }

    // A column with its own `renderCell` owns its empty state.
    if (!c.renderCell && !keepsBlankWhenEmpty(c)) withEmptyPlaceholder(colDef);

    return colDef;
  });
}

/** Vertically centre cell content (matches the main grid's default col def). */
const DEFAULT_COL_DEF: ColDef = {
  cellStyle: { display: 'flex', alignItems: 'center' },
};

/**
 * Removes the divider border AG Grid draws on pinned columns (cells + headers, both
 * edges). Applied to the grid wrapper when `pinnedColumnBorder` is false.
 */
const NO_PINNED_BORDER_CLASS = cn(
  '[&_.ag-cell.ag-cell-last-left-pinned]:border-r-0!',
  '[&_.ag-cell.ag-cell-first-right-pinned]:border-l-0!',
  '[&_.ag-header-cell.ag-header-cell-last-left-pinned]:border-r-0!',
  '[&_.ag-header-cell.ag-header-cell-first-right-pinned]:border-l-0!',
  '[&_.ag-pinned-left-header]:border-r-0! [&_.ag-pinned-right-header]:border-l-0!',
  '[&_.ag-pinned-left-cols-container]:border-r-0! [&_.ag-pinned-right-cols-container]:border-l-0!'
);

/** Wrapper class for a SimpleGrid, folding in the pinned-border toggle. */
function simpleGridWrapperClass(className?: string, pinnedColumnBorder = true): string {
  return cn(
    'ag-data-grid w-full',
    // center/right aligned cells must justify (our flex cells ignore text-align)
    '[&_.ag-cell.ag-center-aligned-cell]:justify-center! [&_.ag-cell.ag-right-aligned-cell]:justify-end!',
    pinnedColumnBorder ? undefined : NO_PINNED_BORDER_CLASS,
    className
  );
}

/** Widths that keep each column's header on at most two lines, where its values leave it narrower. */
function headerTwoLineWidths<Row>(api: GridApi<Row>, ids: string[], text: Element) {
  const context = document.createElement('canvas').getContext('2d');
  const cell = text.closest('.ag-header-cell');
  if (!context || !cell) return [];
  context.font = getComputedStyle(text).font;
  const box = getComputedStyle(cell);
  const padding = Number.parseFloat(box.paddingLeft) + Number.parseFloat(box.paddingRight);
  return ids.flatMap((id) => {
    const column = api.getColumn(id);
    const words = (column?.getColDef().headerName ?? '').split(/\s+/);
    const line = (part: string[]) => context.measureText(part.join(' ')).width;
    const twoLines = Math.min(
      ...words.map((_, k) => Math.max(line(words.slice(0, k + 1)), line(words.slice(k + 1))))
    );
    const width = Math.ceil(twoLines + padding) + 2;
    return column && column.getActualWidth() < width ? [{ key: id, newWidth: width }] : [];
  });
}

/**
 * The pinned selection column: fixed width, non-movable, checkbox/radio centred to
 * line up with the flex-centred data cells.
 */
const SELECTION_COLUMN_DEF: ColDef = {
  width: 48,
  maxWidth: 48,
  pinned: 'left',
  resizable: false,
  suppressMovable: true,
  lockPosition: 'left',
  cellStyle: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerClass: 'flex items-center justify-center',
};

/**
 * Lightweight grid body: AG Grid's client-side row model with the shared theme and
 * optional native sorting/pagination/selection. Used when no opt-in feature is
 * requested.
 */
function SimpleGridBasic<Row>({
  columns,
  rows = [],
  getRowId,
  pagination = false,
  pageSize = 20,
  sortable = false,
  hideHeader = false,
  rowHeight = 44,
  autoHeight = true,
  fitColumns = false,
  rowSelection,
  pinnedColumnBorder = true,
  className,
  onRowClick,
  cellTextSelection,
  noRowsText,
}: ISimpleGridProps<Row>) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const colDefs = useMemo(() => {
    const defs = buildSimpleColDefs(columns, { sortable });
    if (!fitColumns) return defs;
    return defs.map((d) =>
      d.flex == null ? { ...d, wrapHeaderText: true, autoHeaderHeight: true } : d
    );
  }, [columns, sortable, fitColumns]);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const fitToContent = (api: GridApi<Row>) => {
    const ids = colDefs.filter((d) => d.flex == null).map((d) => d.colId as string);
    api.autoSizeColumns(ids, true);
    const text = wrapperRef.current?.querySelector('.ag-header-cell-text');
    if (text) api.setColumnWidths(headerTwoLineWidths(api, ids, text));
  };
  const wrapperClass = cn(
    simpleGridWrapperClass(className, pinnedColumnBorder),
    !autoHeight && 'h-full min-h-0'
  );

  const getRowIdCb = useMemo(
    () => (getRowId ? (p: GetRowIdParams<Row>) => getRowId(p.data) : undefined),
    [getRowId]
  );

  const apiRef = useRef<GridApi<Row> | null>(null);

  const selectionMode = rowSelection?.mode;
  const agRowSelection = useMemo<RowSelectionOptions<Row> | undefined>(() => {
    if (!selectionMode) return undefined;
    if (selectionMode === SelectionMode.Single) {
      return {
        mode: 'singleRow',
        checkboxes: true,
        enableClickSelection: false,
      };
    }
    return {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true,
      selectAll: 'currentPage',
      enableClickSelection: false,
    };
    // Depend on the MODE, not the object. Callers pass an inline literal, so a new
    // identity every render would hand AG Grid a "changed" rowSelection config, which
    // re-initialises its selection service and drops the user's selection.
  }, [selectionMode]);

  const onSelectionChange = rowSelection?.onSelectionChange;
  const onSelectionChanged = useCallback(
    (e: SelectionChangedEvent<Row>) => {
      if (e.source === 'api') return; // our own store → grid sync
      const selectedRows = e.api.getSelectedRows();
      const ids = e.api
        .getSelectedNodes()
        .map((n) => (getRowId && n.data != null ? getRowId(n.data) : (n.id ?? '')));
      onSelectionChange?.(ids, selectedRows);
    },
    [getRowId, onSelectionChange]
  );

  // store → grid: apply the controlled `selectedIds` onto the grid nodes.
  const selectedIds = rowSelection?.selectedIds;
  const applySelection = useCallback(() => {
    const api = apiRef.current;
    if (!api || api.isDestroyed() || selectedIds === undefined) return;
    const selected = new Set(selectedIds);
    api.forEachNode((node) => {
      if (node.data == null) return;
      const id = getRowId ? getRowId(node.data) : node.id;
      const shouldSelect = id != null && selected.has(id);
      if (node.isSelected() !== shouldSelect) {
        node.setSelected(shouldSelect, false, 'api');
      }
    });
  }, [selectedIds, getRowId]);

  useEffect(() => {
    applySelection();
  }, [applySelection]);

  if (!mounted) return <div className={wrapperClass} />;

  return (
    <div ref={wrapperRef} className={wrapperClass}>
      <AgGridReact<Row>
        theme={dataGridTheme}
        localeText={dataGridLocaleText(noRowsText)}
        defaultColDef={DEFAULT_COL_DEF}
        columnDefs={colDefs}
        rowData={rows}
        getRowId={getRowIdCb}
        domLayout={autoHeight ? 'autoHeight' : 'normal'}
        suppressColumnVirtualisation={fitColumns}
        onFirstDataRendered={fitColumns ? (e) => fitToContent(e.api) : undefined}
        pagination={pagination}
        paginationPageSize={pageSize}
        paginationPageSizeSelector={false}
        suppressCellFocus
        enableCellTextSelection={cellTextSelection}
        ensureDomOrder={cellTextSelection}
        animateRows={false}
        headerHeight={hideHeader ? 0 : 48}
        rowHeight={rowHeight}
        rowSelection={agRowSelection}
        selectionColumnDef={rowSelection ? SELECTION_COLUMN_DEF : undefined}
        onSelectionChanged={rowSelection ? onSelectionChanged : undefined}
        onGridReady={(e: GridReadyEvent<Row>) => {
          apiRef.current = e.api;
          applySelection();
        }}
        onRowDataUpdated={applySelection}
        onRowClicked={onRowClick ? (e) => e.data && onRowClick(e.data) : undefined}
        getRowStyle={(): RowStyle | undefined => (onRowClick ? { cursor: 'pointer' } : undefined)}
      />
    </div>
  );
}

/**
 * A light-weight grid preset for static / nested tables (non-entitycore). By default
 * it is AG Grid's client-side model; opting into `filterable`/`showColumnChooser`
 * activates the enhanced engine, giving it the browse-entity grid's feature set
 * (header filter popovers, column chooser, store-driven sorting, pagination).
 */
export function SimpleGrid<Row>(props: ISimpleGridProps<Row>) {
  // Server mode and a `cellRenderers` registry both need the enhanced engine;
  // `SimpleGridBasic` ignores the registry and leaves keyed columns blank.
  const enhanced = Boolean(
    props.filterable ||
      props.showColumnChooser ||
      props.serverSide ||
      props.cellRenderers ||
      props.persistence
  );
  if (!enhanced) return <SimpleGridBasic {...props} />;

  const { serverSide } = props;
  return (
    <InMemoryGrid<Row>
      columns={props.columns}
      rows={props.rows}
      getRowId={props.getRowId}
      dataSource={serverSide?.dataSource}
      queryKey={serverSide?.queryKey}
      serverParams={serverSide?.params}
      enabled={serverSide?.enabled}
      total={serverSide?.total}
      serverQueryOptions={serverSide?.queryOptions}
      renderError={serverSide?.renderError}
      onServerStateChange={serverSide?.onStateChange}
      loadingLabel={props.loadingLabel}
      filterable={props.filterable}
      showColumnChooser={props.showColumnChooser}
      sortable={props.sortable}
      defaultSort={props.defaultSort}
      noRowsText={props.noRowsText}
      pagination={props.pagination}
      pageSize={props.pageSize}
      pageSizeOptions={props.pageSizeOptions}
      hideHeader={props.hideHeader}
      rowHeight={props.rowHeight}
      autoHeight={props.autoHeight}
      rowSelection={props.rowSelection}
      operators={props.operators}
      cellRenderers={props.cellRenderers}
      onRowClick={props.onRowClick}
      cellTextSelection={props.cellTextSelection}
      instanceKey={props.instanceKey}
      persistence={props.persistence}
      className={cn(
        props.className,
        props.pinnedColumnBorder === false ? NO_PINNED_BORDER_CLASS : undefined
      )}
    />
  );
}
