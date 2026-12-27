'use client';

import { Fragment, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Align } from '@/features/data-grid/core';
import { DEFAULT_DETAIL_MIN_HEIGHT } from '@/features/data-grid/renderers/aggrid/detail-cell';
import { useHoverCard } from '@/features/data-grid/renderers/aggrid/row-hover-card';
import { ColumnGhost } from '@/features/data-grid/renderers/table/components/column-ghost';
import { DetailRow } from '@/features/data-grid/renderers/table/components/detail-row';
import { RowSpace } from '@/features/data-grid/renderers/table/components/row-space';
import { TableHeader } from '@/features/data-grid/renderers/table/components/table-header';
import { TableOverlay } from '@/features/data-grid/renderers/table/components/table-overlay';
import { TableRow } from '@/features/data-grid/renderers/table/components/table-row';
import {
  DEFAULT_ROW_HEIGHT,
  SchemaSelectionMode,
  SELECTION_COLUMN_WIDTH,
  TableRole,
} from '@/features/data-grid/renderers/table/constants';
import {
  buildLayout,
  columnTracks,
  orderColumnIds,
  pickableIds,
  pinnedOffsets,
} from '@/features/data-grid/renderers/table/helpers';
import { useColumnMove } from '@/features/data-grid/renderers/table/hooks/use-column-move';
import { useColumnResize } from '@/features/data-grid/renderers/table/hooks/use-column-resize';
import { useColumnSlide } from '@/features/data-grid/renderers/table/hooks/use-column-slide';
import { useDrawnRows } from '@/features/data-grid/renderers/table/hooks/use-drawn-rows';
import { useKeptWidths } from '@/features/data-grid/renderers/table/hooks/use-kept-widths';
import { useRowPicks } from '@/features/data-grid/renderers/table/hooks/use-row-picks';

import type { IGridRendererProps } from '@/features/data-grid/react';
import type { IColumnHeaderProps } from '@/features/data-grid/renderers/aggrid/header';
import type { ITableExpander } from '@/features/data-grid/renderers/table/types';

function TableRendererImpl<Row>({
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
  headerCheckbox,
  expandColumn,
  loadingLabel,
  noRowsOverlay,
  rowHoverCard,
}: IGridRendererProps<Row>) {
  const { schema } = controller;
  const { getRowId, rowHeight = DEFAULT_ROW_HEIGHT } = schema;
  const tableRef = useRef<HTMLTableElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [liveOrder, setLiveOrder] = useState<ReadonlyArray<string>>();

  const mode = selectionEnabled
    ? (selectionModeOverride ?? schema.selection?.mode ?? SchemaSelectionMode.Multi)
    : undefined;
  const hostColumnId =
    detail && columns.some(({ id }) => id === expandColumn?.columnId)
      ? expandColumn?.columnId
      : undefined;

  const storedOrder = useMemo(
    () => orderColumnIds(columns, state.columnOrder),
    [columns, state.columnOrder]
  );
  const order = liveOrder ?? storedOrder;
  const layout = useMemo(
    () =>
      buildLayout({
        columns,
        order,
        hidden: state.hiddenColumns,
        hostColumnId,
        selectionWidth: mode && (schema.selection?.columnWidth ?? SELECTION_COLUMN_WIDTH),
        leadingExpander: Boolean(detail) && !hostColumnId,
      }),
    [columns, order, state.hiddenColumns, hostColumnId, mode, schema, detail]
  );

  const kept = useKeptWidths({
    tableRef,
    section: controller.context.section,
    columns: layout.columns,
    widths: state.columnWidths,
    rows,
  });
  const resize = useColumnResize({ controller, layout, widths: state.columnWidths, tableRef });
  const widths = { ...kept, ...state.columnWidths, ...resize.live };

  const rememberPlaces = useColumnSlide(tableRef, order);
  const move = useColumnMove({
    controller,
    columns,
    order,
    onLiveOrder: (next) => {
      if (next) rememberPlaces();
      setLiveOrder(next);
    },
    layout,
    tableRef,
    scrollRef,
  });

  const pageIds = useMemo(() => rows.map(getRowId), [rows, getRowId]);
  const { from, to, followScroll } = useDrawnRows(pageIds, rowHeight);
  const pickable = useMemo(
    () => pickableIds(rows, getRowId, isRowSelectable),
    [rows, getRowId, isRowSelectable]
  );
  const { pick, pickPage } = useRowPicks({ controller, mode, pageIds, pickable });
  const picked = new Set(state.selection.filter((id) => pickable.has(id)));
  const expanded = new Set(detail ? state.expanded : []);
  const hasHeaderBox =
    mode === SchemaSelectionMode.Multi &&
    (headerCheckbox ?? schema.selection?.headerCheckbox ?? true);

  const expander = useMemo<ITableExpander<Row> | undefined>(
    () =>
      detail && {
        controller,
        detail,
        align: expandColumn?.align ?? Align.Right,
        renderGlyph: hostColumnId ? expandColumn?.renderExpander : undefined,
      },
    [controller, detail, expandColumn, hostColumnId]
  );
  const context = useMemo(
    () =>
      ({
        controller,
        operators,
        facets,
        facetsUnavailable,
        cellRenderers,
      }) as IColumnHeaderProps['context'],
    [controller, operators, facets, facetsUnavailable, cellRenderers]
  );

  const { card, rest, leave, hide } = useHoverCard(rowHoverCard);
  const hasHoverCard = Boolean(rowHoverCard);
  const hover = useMemo(
    () => (hasHoverCard ? { rest, leave, hide } : undefined),
    [hasHoverCard, rest, leave, hide]
  );

  return (
    <div className="relative isolate h-full min-h-0 w-full overflow-hidden rounded-[12px] bg-(--table-surface) text-[14px] text-primary-8 antialiased select-none [--table-surface:var(--ag-background-color,var(--color-background))]">
      <div
        ref={scrollRef}
        onScroll={(event) => {
          hover?.hide();
          followScroll(event.currentTarget.scrollTop);
        }}
        style={{
          ...pinnedOffsets(layout, widths),
          '--row-height': `${rowHeight}px`,
        }}
        className="table-scrollbar flex h-full flex-col overflow-auto scroll-pt-[49px] scroll-pr-(--pinned-right) scroll-pl-(--pinned-left)"
      >
        <table
          ref={tableRef}
          role={TableRole.Grid}
          style={{ gridTemplateColumns: columnTracks(layout, widths) }}
          className="grid min-w-full shrink-0 [--row-active:transparent] [--row-hover:transparent] [--row-picked:transparent]"
        >
          <TableHeader
            layout={layout}
            context={context}
            resize={resize}
            move={move}
            pagePicks={
              hasHeaderBox
                ? { picked: picked.size, pickable: pickable.size, onPick: pickPage }
                : undefined
            }
          />
          <tbody className="contents">
            <RowSpace rows={from} />
            {rows.slice(from, to).map((row, offset) => {
              const index = from + offset;
              const id = pageIds[index];
              return (
                <Fragment key={id}>
                  <TableRow
                    row={row}
                    id={id}
                    index={index}
                    layout={layout}
                    registry={cellRenderers}
                    expander={expander}
                    single={mode === SchemaSelectionMode.Single}
                    picked={picked.has(id)}
                    pickable={pickable.has(id)}
                    active={activeRowId === id}
                    className={getRowClass?.(row)}
                    testId={getRowTestId?.(row)}
                    onPick={pick}
                    onOpen={onRowClick}
                    hover={hover}
                  />
                  {detail && expanded.has(id) && (
                    <DetailRow
                      scrollRef={scrollRef}
                      row={row}
                      rowId={id}
                      gridId={schema.id}
                      detail={detail}
                      minHeight={schema.detail?.minHeight ?? DEFAULT_DETAIL_MIN_HEIGHT}
                      state={state}
                    />
                  )}
                </Fragment>
              );
            })}
            <RowSpace rows={rows.length - to} />
          </tbody>
        </table>
        <div
          aria-hidden
          className="sticky left-0 grow shadow-[0_-1px_0_0_--alpha(var(--color-primary-9)/6%)]"
        />
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-[48px] z-3 h-px bg-primary-9/10"
      />
      <TableOverlay
        loading={loading}
        empty={rows.length === 0}
        loadingLabel={loadingLabel}
        noRowsOverlay={noRowsOverlay}
      />
      {card}
      {move.drag &&
        createPortal(<ColumnGhost drag={move.drag} ghostRef={move.ghostRef} />, move.drag.layer)}
    </div>
  );
}

export function TableRenderer<Row>(props: IGridRendererProps<Row>) {
  return <TableRendererImpl {...props} />;
}
