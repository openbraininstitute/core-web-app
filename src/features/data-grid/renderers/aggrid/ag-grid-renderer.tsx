'use client';

import { AgGridReact } from 'ag-grid-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { dropPinnedColumns, GridActionType, reconcileColumnOrder } from '@/features/data-grid/core';
import { RowSelectionMode } from '@/features/data-grid/core/domain/schema';
import { GridLoaderOverlay } from '@/features/data-grid/react/grid-loader';
import { buildColDefs, EXPAND_COL_ID } from '@/features/data-grid/renderers/aggrid/col-def-mapper';
import {
  AgDetailCell,
  DEFAULT_DETAIL_MIN_HEIGHT,
} from '@/features/data-grid/renderers/aggrid/detail-cell';
import {
  detailRowId,
  interleaveDetailRows,
  isDetailRow,
} from '@/features/data-grid/renderers/aggrid/detail-rows';
import { isExpanderClick } from '@/features/data-grid/renderers/aggrid/expand-cell';
import {
  fittedWidthsOf,
  measureContentWidths,
  planColumnWidths,
} from '@/features/data-grid/renderers/aggrid/fit-columns';
import { isInteractiveClick } from '@/features/data-grid/renderers/aggrid/interactive-target';
import { registerDataGridModules } from '@/features/data-grid/renderers/aggrid/register-modules';
import { useRowClassRedraw } from '@/features/data-grid/renderers/aggrid/row-class-redraw';
import { useRowHoverCard } from '@/features/data-grid/renderers/aggrid/row-hover-card';
import { mergePageSelection } from '@/features/data-grid/renderers/aggrid/selection';
import {
  DATA_GRID_LOCALE_TEXT,
  dataGridTheme,
  SINGLE_SELECT_RADIO_CLASS,
} from '@/features/data-grid/renderers/aggrid/theme';
import { cn } from '@/utils/css-class';

import type {
  CellClickedEvent,
  ColDef,
  ColumnMovedEvent,
  ColumnResizedEvent,
  GetRowIdParams,
  GridApi,
  GridReadyEvent,
  ProcessRowParams,
  RowClassParams,
  RowHeightParams,
  RowSelectionOptions,
  RowStyle,
  SelectionChangedEvent,
} from 'ag-grid-community';
import type { ReactNode } from 'react';
import type { IGridRendererProps } from '../../react';
import type { IAgGridContext } from './ag-context';
import type { TDisplayRow } from './detail-rows';

registerDataGridModules();

/** AG Grid's own synthetic columns, excluded from order/width persistence. */
const SYNTHETIC_COL_IDS = new Set([EXPAND_COL_ID, 'ag-Grid-SelectionColumn']);

const DEFAULT_ROW_HEIGHT = 44;
/** The narrowest a fitted, capped column shrinks to when the columns overrun the grid. */
const MIN_SHRUNK_WIDTH = 160;
/** How long fitted cells must hold their width before their columns are refitted. */
const REFIT_SETTLE_MS = 100;

/**
 * Vertically centre every cell's content; AG Grid otherwise top-aligns text in tall rows.
 * `justify-content` is left to the per-column `ag-*-aligned-cell` classes.
 */
const DEFAULT_COL_DEF: ColDef = {
  cellStyle: { display: 'flex', alignItems: 'center' },
};

function AgGridRendererImpl<Row>(props: IGridRendererProps<Row>) {
  const {
    controller,
    columns,
    rows,
    state,
    loading,
    facets,
    facetsUnavailable,
    operators,
    cellRenderers,
    detail,
    selectionEnabled,
    selectionModeOverride,
    onRowClick,
    activeRowId,
    getRowClass,
    getRowTestId,
    isRowSelectable,
    expandColumn,
    loadingLabel,
    noRowsOverlay,
    rowHoverCard,
  } = props;

  const headerCheckboxOverride = props.headerCheckbox;

  // AG Grid is client-only: render a sized placeholder until mounted, or hydration breaks.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // ag-grid-react builds its grid in a ref callback that keeps the first render's props. A page
  // Next.js Cache Components kept hidden re-attaches that ref when shown and gets a grid built
  // from them, so a column hidden since then shows again: remount it with the current props.
  const [gridKey, setGridKey] = useState(0);
  const shownBefore = useRef(false);
  useLayoutEffect(() => {
    if (shownBefore.current) setGridKey((key) => key + 1);
    shownBefore.current = true;
  }, []);

  const apiRef = useRef<GridApi<TDisplayRow<Row>> | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const getRowId = controller.schema.getRowId;
  const lastFittedWidths = fittedWidthsOf(controller.context.section);
  const hoverCard = useRowHoverCard(rowHoverCard);

  // Reconciled, not sorted-by-index: a column the stored order never mentions keeps its
  // DECLARED slot rather than being appended last. Non-movable columns are dropped from
  // the stored order for the same reason — their declared slot wins.
  const orderedColumns = useMemo(() => {
    const byId = new Map(columns.map((c) => [c.id, c] as const));
    return reconcileColumnOrder(
      columns.map((c) => c.id),
      dropPinnedColumns(columns, state.columnOrder)
    )
      .map((id) => byId.get(id))
      .filter((c): c is (typeof columns)[number] => c !== undefined);
  }, [columns, state.columnOrder]);

  const hidden = useMemo(() => new Set(state.hiddenColumns), [state.hiddenColumns]);
  const colDefs = useMemo<Array<ColDef<Row>>>(
    () =>
      buildColDefs(orderedColumns, {
        hidden,
        columnWidths: state.columnWidths,
        fittedStartWidths: lastFittedWidths,
        withExpandColumn: Boolean(detail),
        expandColumn,
      }),
    [orderedColumns, hidden, state.columnWidths, lastFittedWidths, detail, expandColumn]
  );

  // Columns sized to their content: shown, and not resized by the user, whose width wins.
  const fitted = useMemo(
    () =>
      orderedColumns
        .filter((c) => c.width?.fitContent && !hidden.has(c.id) && state.columnWidths[c.id] == null)
        .map((c) => ({ id: c.id, maxWidth: c.width?.maxWidth, minWidth: c.width?.minWidth })),
    [orderedColumns, hidden, state.columnWidths]
  );
  // One fit is one change: the widths are measured and planned first and applied together,
  // so the columns to the right of a capped or shrunk one move once, not twice.
  const fitFrame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(fitFrame.current), []);
  const fitColumns = useCallback(() => {
    const api = apiRef.current;
    if (!api || api.isDestroyed() || fitted.length === 0) return;
    // a page still loading has nothing to fit to, so the last page's widths stay
    if (api.getDisplayedRowCount() === 0) return;
    // a frame on, so the cells the rows just brought are committed and measured; one fit a
    // frame, however often it is asked for, as by a resize's every step
    cancelAnimationFrame(fitFrame.current);
    fitFrame.current = requestAnimationFrame(() => {
      const root = rootRef.current;
      if (api.isDestroyed() || !root) return;
      const natural = measureContentWidths(
        root,
        fitted.map(({ id }) => id)
      );
      const fittedIds = new Set(fitted.map(({ id }) => id));
      const fixedWidth = api
        .getAllDisplayedColumns()
        .filter((column) => !column.isPinned() && !fittedIds.has(column.getColId()))
        // a flexible column gives way down to its minimum before a fitted one has to shrink
        .reduce(
          (sum, column) =>
            sum + (column.getFlex() ? column.getMinWidth() : column.getActualWidth()),
          0
        );
      const { left, right } = api.getHorizontalPixelRange();
      const planned = planColumnWidths({
        columns: fitted.flatMap(({ id, maxWidth, minWidth }) => {
          const width = natural.get(id);
          return width === undefined ? [] : [{ id, natural: width, maxWidth, minWidth }];
        }),
        fixedWidth,
        available: right - left,
        floor: MIN_SHRUNK_WIDTH,
      });
      for (const [id, width] of planned) lastFittedWidths.set(id, width);
      const changed = [...planned]
        .filter(([id, width]) => Math.abs(width - (api.getColumn(id)?.getActualWidth() ?? 0)) >= 1)
        .map(([colId, width]) => ({ colId, width }));
      // not `setColumnWidths`, which re-flexes only the columns right of the last one it
      // resized: a flexible column left of a fitted one would keep its width and leave a gap
      if (changed.length === 0) return;
      // a column state is applied with the animation of a moved column, which a fit is not
      const suppressed = api.getGridOption('suppressColumnMoveAnimation');
      api.setGridOption('suppressColumnMoveAnimation', true);
      api.applyColumnState({ state: changed });
      api.setGridOption('suppressColumnMoveAnimation', suppressed ?? false);
    });
  }, [fitted, lastFittedWidths]);
  useEffect(() => fitColumns(), [fitColumns]);

  // Fitted cells whose content changes width after the fit refit their columns, once the
  // changes settle. The observer reads the latest fit through a ref, so it is made once.
  const fitColumnsRef = useRef(fitColumns);
  useEffect(() => {
    fitColumnsRef.current = fitColumns;
  }, [fitColumns]);
  const cellObserver = useMemo(() => {
    if (typeof ResizeObserver === 'undefined') return undefined;
    let settle: ReturnType<typeof setTimeout> | undefined;
    return new ResizeObserver(() => {
      clearTimeout(settle);
      settle = setTimeout(() => fitColumnsRef.current(), REFIT_SETTLE_MS);
    });
  }, []);
  useEffect(() => () => cellObserver?.disconnect(), [cellObserver]);
  const watchFittedCell = useCallback(
    (content: Element) => {
      cellObserver?.observe(content);
      return () => cellObserver?.unobserve(content);
    },
    [cellObserver]
  );

  const context = useMemo<IAgGridContext<Row>>(
    () => ({
      controller,
      operators,
      facets,
      facetsUnavailable,
      cellRenderers,
      detail,
      watchFittedCell,
    }),
    [controller, operators, facets, facetsUnavailable, cellRenderers, detail, watchFittedCell]
  );

  // AG Grid does not re-render header components when `context` changes, so headers would
  // read a stale, facet-less context. Refresh them whenever the facets or their state change.
  // biome-ignore lint/correctness/useExhaustiveDependencies: refresh when either one changes
  useEffect(() => {
    const api = apiRef.current;
    if (api && !api.isDestroyed()) api.refreshHeader();
  }, [facets, facetsUnavailable]);

  // `getRowStyle` is only re-evaluated on redraw, so force one when the active row changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: activeRowId is the trigger, not read in the body
  useEffect(() => {
    const api = apiRef.current;
    if (api && !api.isDestroyed()) api.redrawRows();
  }, [activeRowId]);

  const displayRows = useMemo<Array<TDisplayRow<Row>>>(
    () => interleaveDetailRows(rows, detail ? state.expanded : [], getRowId),
    [rows, detail, state.expanded, getRowId]
  );

  const getDisplayRowId = useCallback(
    (p: GetRowIdParams<TDisplayRow<Row>>) =>
      isDetailRow<Row>(p.data) ? detailRowId(p.data.forRowId) : getRowId(p.data),
    [getRowId]
  );

  const getRowHeight = useCallback(
    (p: RowHeightParams<TDisplayRow<Row>>) =>
      isDetailRow(p.data)
        ? (controller.schema.detail?.minHeight ?? DEFAULT_DETAIL_MIN_HEIGHT)
        : (controller.schema.rowHeight ?? DEFAULT_ROW_HEIGHT),
    [controller]
  );

  const selectionSpec = controller.schema.selection;
  // Picker mode overrides the schema's declared mode (radio single / checkbox multi).
  const effectiveSelectionMode = selectionModeOverride ?? selectionSpec?.mode;
  const rowIsSelectable = useCallback(
    (data: TDisplayRow<Row> | undefined): boolean => {
      if (data == null || isDetailRow(data)) return false;
      return isRowSelectable ? isRowSelectable(data) : true;
    },
    [isRowSelectable]
  );
  const rowSelection = useMemo<RowSelectionOptions<TDisplayRow<Row>> | undefined>(() => {
    if (!selectionEnabled) return undefined;
    const isSelectable = (p: { data?: TDisplayRow<Row> }) => rowIsSelectable(p.data);
    if (effectiveSelectionMode === RowSelectionMode.Single) {
      return {
        mode: 'singleRow',
        checkboxes: (p) => !isDetailRow(p.data),
        enableClickSelection: false,
        isRowSelectable: isSelectable,
      };
    }
    return {
      mode: 'multiRow',
      checkboxes: (p) => !isDetailRow(p.data),
      headerCheckbox: headerCheckboxOverride ?? selectionSpec?.headerCheckbox ?? true,
      selectAll: 'currentPage',
      enableClickSelection: false,
      isRowSelectable: isSelectable,
    };
  }, [
    selectionEnabled,
    effectiveSelectionMode,
    selectionSpec?.headerCheckbox,
    headerCheckboxOverride,
    rowIsSelectable,
  ]);

  const selectionColumnDef = useMemo(
    () =>
      selectionEnabled
        ? {
            width: selectionSpec?.columnWidth ?? 48,
            maxWidth: selectionSpec?.columnWidth ?? 48,
            pinned: 'left' as const,
            resizable: false,
            suppressMovable: true,
            lockPosition: 'left' as const,
            // DEFAULT_COL_DEF does not reach the selection column, so centre it here
            cellStyle: {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              paddingLeft: 0,
              paddingRight: 1,
            },
            cellClass: '[&_.ag-selection-checkbox]:mr-0!',
            headerClass:
              'flex items-center justify-center pr-px! pl-0! [&_.ag-header-cell-comp-wrapper]:hidden [&_.ag-header-select-all]:mr-0!',
          }
        : undefined,
    [selectionEnabled, selectionSpec?.columnWidth]
  );
  const noRowsOverlayParams = useMemo(() => ({ content: noRowsOverlay }), [noRowsOverlay]);

  // grid → store. Selection is cross-page, so this page's checkboxes must be merged with
  // ids selected on other pages, which the grid cannot see.
  const onSelectionChanged = useCallback(
    (e: SelectionChangedEvent<TDisplayRow<Row>>) => {
      // `api` is our own store → grid sync. `rowDataChanged` fires when selected rows
      // leave `rowData` (a search, a page change) and arrives BEFORE `onRowDataUpdated`
      // re-applies the store selection, so merging it would drop every id that is on the
      // new page but not re-selected on it yet.
      if (e.source === 'api' || e.source === 'rowDataChanged') return;
      const selectedOnPage = e.api
        .getSelectedRows()
        .filter((r): r is Row => !isDetailRow(r))
        .map(getRowId);
      const next = mergePageSelection(
        effectiveSelectionMode,
        controller.store.getSnapshot().selection,
        rows.map(getRowId),
        selectedOnPage
      );
      controller.store.dispatch({
        type: GridActionType.SetSelection,
        ids: next,
      });
    },
    [controller, rows, getRowId, effectiveSelectionMode]
  );

  // store → grid; re-applied on store selection change and on `onRowDataUpdated`.
  const stateSelection = state.selection;
  const applySelection = useCallback(() => {
    const api = apiRef.current;
    if (!api || api.isDestroyed() || !selectionEnabled) return;
    const selected = new Set(stateSelection);
    api.forEachNode((node) => {
      const data = node.data;
      if (data == null || isDetailRow(data)) return;
      const shouldSelect = selected.has(getRowId(data));
      if (node.isSelected() !== shouldSelect) {
        node.setSelected(shouldSelect, false, 'api');
      }
    });
  }, [stateSelection, selectionEnabled, getRowId]);

  useEffect(() => {
    applySelection();
  }, [applySelection]);

  const onColumnMoved = useCallback(
    (e: ColumnMovedEvent) => {
      if (!e.finished) return;
      const order = e.api
        .getColumnState()
        .map((s) => s.colId)
        .filter((id): id is string => typeof id === 'string' && !SYNTHETIC_COL_IDS.has(id));
      controller.store.dispatch({ type: GridActionType.SetColumnOrder, order });
    },
    [controller]
  );

  const onColumnResized = useCallback(
    (e: ColumnResizedEvent) => {
      if (!e.finished || e.source !== 'uiColumnResized') return;
      for (const col of e.columns ?? []) {
        const id = col.getColId();
        if (SYNTHETIC_COL_IDS.has(id)) continue;
        controller.store.dispatch({
          type: GridActionType.SetColumnWidth,
          columnId: id,
          width: col.getActualWidth(),
        });
      }
    },
    [controller]
  );

  const onCellClicked = useCallback(
    (e: CellClickedEvent<TDisplayRow<Row>>) => {
      if (!onRowClick) return;
      // an expander click (here or bubbled up from a nested grid) must not open the row
      if (isExpanderClick(e.event)) return;
      if (isInteractiveClick(e.event)) return;
      const colId = e.column.getColId();
      if (SYNTHETIC_COL_IDS.has(colId)) return;
      // belt-and-braces for event retargeting defeating the check above
      if (expandColumn?.columnId && colId === expandColumn.columnId) return;
      if (e.data == null || isDetailRow(e.data)) return;
      onRowClick(e.data);
    },
    [onRowClick, expandColumn]
  );

  const getRowStyle = useCallback(
    (p: RowClassParams<TDisplayRow<Row>>): RowStyle | undefined => {
      const isActive =
        !!activeRowId && !!p.data && !isDetailRow(p.data) && getRowId(p.data) === activeRowId;
      if (isActive) {
        // background tint only: a border/shadow bleeds into the pinned selection cell
        return {
          cursor: 'pointer',
          backgroundColor: 'color-mix(in srgb, var(--color-primary-6, #1668dc) 7%, transparent)',
        };
      }
      return onRowClick ? { cursor: 'pointer' } : undefined;
    },
    [activeRowId, onRowClick, getRowId]
  );

  const processRowPostCreate = useCallback(
    (event: ProcessRowParams<TDisplayRow<Row>>) => {
      const data = event.node.data;
      if (data == null || isDetailRow(data)) return;

      if (getRowTestId) event.eRow.dataset.testid = getRowTestId(data);
      if (!selectionEnabled) return;

      // AG Grid v35 renders its selection widget as a div, not a native input,
      // and may mount that widget just after this row callback runs.
      const roots = [event.ePinnedLeftRow, event.eRow].filter(
        (root): root is HTMLElement => root != null
      );
      const testId = `data-grid-selection-${getRowId(data)}`;
      const selector = '[role="checkbox"], [role="radio"], .ag-checkbox-input-wrapper';
      let observer: MutationObserver | undefined;
      let timeout: number | undefined;
      const stop = () => {
        observer?.disconnect();
        if (timeout !== undefined) window.clearTimeout(timeout);
      };
      const tagControl = () => {
        for (const root of roots) {
          const control = root.querySelector<HTMLElement>(selector);
          if (!control) continue;
          control.setAttribute('data-testid', testId);
          stop();
          return true;
        }
        return false;
      };

      if (tagControl()) return;

      observer = new MutationObserver(tagControl);
      for (const root of roots) observer.observe(root, { childList: true, subtree: true });
      timeout = window.setTimeout(stop, 1000);
    },
    [getRowId, getRowTestId, selectionEnabled]
  );

  // Optional per-row class (e.g. hierarchy gray-out); never applied to detail rows.
  const rowClassOf = useMemo(
    () =>
      getRowClass &&
      ((data: TDisplayRow<Row>) => (isDetailRow(data) ? undefined : getRowClass(data))),
    [getRowClass]
  );
  const rowClass = useCallback(
    (p: RowClassParams<TDisplayRow<Row>>) => (p.data == null ? undefined : rowClassOf?.(p.data)),
    [rowClassOf]
  );
  const redrawChangedRowClasses = useRowClassRedraw(apiRef, rowClassOf);

  if (!mounted) return <div className="ag-data-grid h-full min-h-0 w-full" />;

  return (
    // our cells are flex, so text-align alone won't centre/right-align them
    <div
      ref={rootRef}
      className={cn(
        'ag-data-grid h-full min-h-0 w-full [&_.ag-overlay-loading-center]:border-0! [&_.ag-overlay-loading-center]:bg-transparent! [&_.ag-overlay-loading-center]:shadow-none! [&_.ag-cell.ag-center-aligned-cell]:justify-center! [&_.ag-cell.ag-right-aligned-cell]:justify-end!',
        effectiveSelectionMode === RowSelectionMode.Single && SINGLE_SELECT_RADIO_CLASS
      )}
    >
      <AgGridReact<TDisplayRow<Row>>
        key={gridKey}
        theme={dataGridTheme}
        localeText={DATA_GRID_LOCALE_TEXT}
        defaultColDef={DEFAULT_COL_DEF}
        columnDefs={colDefs as Array<ColDef<TDisplayRow<Row>>>}
        rowData={displayRows}
        getRowId={getDisplayRowId}
        context={context}
        loading={loading}
        loadingOverlayComponent={GridLoaderOverlay}
        loadingOverlayComponentParams={{ label: loadingLabel ?? 'entities' }}
        noRowsOverlayComponent={noRowsOverlay ? GridNoRowsOverlay : undefined}
        noRowsOverlayComponentParams={noRowsOverlayParams}
        suppressCellFocus
        suppressDragLeaveHidesColumns
        // NB: `maintainColumnOrder` is deliberately NOT set. The store owns column order.
        // With the flag ON, AG Grid's internal order wins and a column re-added by a
        // context change is appended after every other column (off-screen, i.e. "gone")
        // until reload. It would equally defeat `movable: false`.
        animateRows={false}
        // the thin scroll bars globals.css gives AG's scroll viewports
        scrollbarWidth={8}
        headerHeight={48}
        getRowHeight={getRowHeight}
        isFullWidthRow={(p) => isDetailRow(p.rowNode.data)}
        fullWidthCellRenderer={AgDetailCell}
        rowSelection={rowSelection}
        selectionColumnDef={selectionColumnDef}
        onSelectionChanged={selectionEnabled ? onSelectionChanged : undefined}
        onGridReady={(e: GridReadyEvent<TDisplayRow<Row>>) => {
          apiRef.current = e.api;
          applySelection();
          redrawChangedRowClasses();
          e.api.refreshHeader();
        }}
        onFirstDataRendered={fitColumns}
        onGridSizeChanged={fitColumns}
        onRowDataUpdated={() => {
          applySelection();
          redrawChangedRowClasses();
          fitColumns();
        }}
        onColumnMoved={onColumnMoved}
        onColumnResized={onColumnResized}
        onCellClicked={onCellClicked}
        onCellMouseOver={hoverCard.onCellMouseOver}
        onCellMouseOut={hoverCard.onCellMouseOut}
        onBodyScroll={hoverCard.onBodyScroll}
        getRowStyle={getRowStyle}
        getRowClass={getRowClass ? rowClass : undefined}
        processRowPostCreate={getRowTestId || selectionEnabled ? processRowPostCreate : undefined}
      />
      {hoverCard.card}
    </div>
  );
}

function GridNoRowsOverlay({ content }: { content: ReactNode }) {
  return content;
}

/**
 * The AG Grid rendering strategy — the only module that imports `ag-grid-*`. Wraps the
 * hook-using impl so it mounts as a real component when `TGridRenderer` is invoked.
 */
export function AgGridRenderer<Row>(props: IGridRendererProps<Row>) {
  return <AgGridRendererImpl {...props} />;
}
