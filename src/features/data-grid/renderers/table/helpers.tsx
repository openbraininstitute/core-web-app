import get from 'es-toolkit/compat/get';
import uniq from 'es-toolkit/compat/uniq';

import {
  Align,
  ColumnPin,
  dropPinnedColumns,
  reconcileColumnOrder,
} from '@/features/data-grid/core';
import {
  EMPTY_PLACEHOLDER_CLASS,
  keepsBlankWhenEmpty,
} from '@/features/data-grid/renderers/aggrid/empty-cell';
import {
  CELL_CLASS,
  DEFAULT_COLUMN_WIDTH,
  DEFAULT_MIN_WIDTH,
  EXPANDER_COLUMN_WIDTH,
  HEADER_CELL_CLASS,
  LEFT_EDGE_CLASS,
  MoveDirection,
  NATURAL_WIDTH,
  PINNED_CLASS,
  RIGHT_EDGE_CLASS,
  ROW_TINTS_CLASS,
  SELECTION_CELL_CLASS,
} from '@/features/data-grid/renderers/table/constants';
import { cn } from '@/utils/css-class';

import type { CSSProperties } from 'react';
import type { IGridState, IResolvedColumn, TColumnPin } from '@/features/data-grid/core';
import type {
  IPickAnchor,
  IPickKeys,
  IPicks,
  ITableColumn,
  ITableLayout,
  TColumnWidths,
  TMoveDirection,
} from '@/features/data-grid/renderers/table/types';

export function orderColumnIds<Row>(
  columns: ReadonlyArray<IResolvedColumn<Row>>,
  order: IGridState['columnOrder']
): string[] {
  return reconcileColumnOrder(
    columns.map(({ id }) => id),
    dropPinnedColumns(columns, order)
  );
}

const PIN_RANK = { [ColumnPin.Left]: -1, [ColumnPin.Right]: 1 } as const;

const pinRank = <Row,>({ pinned }: IResolvedColumn<Row>) => (pinned ? PIN_RANK[pinned] : 0);

function shownColumns<Row>(
  columns: ReadonlyArray<IResolvedColumn<Row>>,
  order: ReadonlyArray<string>,
  hidden: ReadonlyArray<string>
): Array<IResolvedColumn<Row>> {
  const byId = new Map(columns.map((column) => [column.id, column] as const));
  const hiddenIds = new Set(hidden);
  return order
    .flatMap((id) => byId.get(id) ?? [])
    .filter(({ id }) => !hiddenIds.has(id))
    .toSorted((a, b) => pinRank(a) - pinRank(b));
}

export function buildLayout<Row>({
  columns,
  order,
  hidden,
  hostColumnId,
  selectionWidth,
  leadingExpander,
}: {
  columns: ReadonlyArray<IResolvedColumn<Row>>;
  order: ReadonlyArray<string>;
  hidden: ReadonlyArray<string>;
  hostColumnId?: string;
  selectionWidth?: number;
  leadingExpander: boolean;
}): ITableLayout<Row> {
  const shown = shownColumns(columns, order, hidden);
  const lastLeft = shown.findLastIndex(({ pinned }) => pinned === ColumnPin.Left);
  const firstRight = shown.findIndex(({ pinned }) => pinned === ColumnPin.Right);

  const selectionClass = cn(SELECTION_CELL_CLASS, lastLeft < 0 && LEFT_EDGE_CLASS);
  const tableColumns = shown.map((source, index): ITableColumn<Row> => {
    const { id, pinned, align, width = {}, headerRenderer } = source;
    const cellClass = cn(
      CELL_CLASS,
      align === Align.Right && 'justify-end text-right',
      align === Align.Center && 'justify-center text-center',
      pinned && [PINNED_CLASS, ROW_TINTS_CLASS],
      index === lastLeft && LEFT_EDGE_CLASS,
      index === firstRight && RIGHT_EDGE_CLASS
    );
    return {
      id,
      source,
      pin: pinned,
      minWidth: width.minWidth ?? DEFAULT_MIN_WIDTH,
      movable: source.movable !== false && !pinned,
      resizable: width.resizable ?? true,
      hostsExpander: id === hostColumnId,
      staysBlank: keepsBlankWhenEmpty(source, hostColumnId),
      fitted: Boolean(width.fitContent) && id !== hostColumnId,
      cellClass,
      emptyCellClass: cn(cellClass, EMPTY_PLACEHOLDER_CLASS),
      headerClass: cn(
        HEADER_CELL_CLASS,
        source.movable !== false && !pinned && 'touch-none',
        headerRenderer && 'px-0',
        pinned && PINNED_CLASS,
        index === lastLeft && [LEFT_EDGE_CLASS, 'pr-[15px]'],
        index === firstRight && RIGHT_EDGE_CLASS
      ),
      style: columnStyle(source, index, shown.length),
    };
  });
  return {
    columns: tableColumns,
    selection: selectionWidth
      ? {
          width: selectionWidth,
          cellClass: cn(selectionClass, ROW_TINTS_CLASS),
          headerClass: cn(selectionClass, 'h-[48px]'),
        }
      : undefined,
    leadingExpander,
  };
}

function columnStyle<Row>(
  { pinned, width }: IResolvedColumn<Row>,
  index: number,
  count: number
): CSSProperties | undefined {
  if (pinned === ColumnPin.Left) return { left: `var(--left-${index})` };
  if (pinned === ColumnPin.Right) {
    return { right: `var(--right-${index})`, gridColumnStart: index - count - 1 };
  }
  return width?.fitContent && width.minWidth ? { minWidth: width.minWidth } : undefined;
}

function fixedWidth<Row>({ source, minWidth }: ITableColumn<Row>, width?: number): number {
  return Math.max(width ?? source.width?.width ?? DEFAULT_COLUMN_WIDTH, minWidth);
}

export function isFlexible<Row>(
  { id, pin, source }: ITableColumn<Row>,
  widths: TColumnWidths
): boolean {
  const { flex, fitContent } = source.width ?? {};
  return Boolean(flex) && !fitContent && !pin && widths[id] === undefined;
}

export function isFitted<Row>({ id, pin, source }: ITableColumn<Row>, widths: TColumnWidths) {
  return Boolean(source.width?.fitContent) && !pin && widths[id] === undefined;
}

function trackOf<Row>(column: ITableColumn<Row>, widths: TColumnWidths): string {
  const { flex, maxWidth } = column.source.width ?? {};
  if (isFlexible(column, widths)) return `minmax(${column.minWidth}px, ${flex}fr)`;
  if (isFitted(column, widths)) return maxWidth ? `fit-content(${maxWidth}px)` : NATURAL_WIDTH;
  return `${fixedWidth(column, widths[column.id])}px`;
}

export function columnTracks<Row>(
  { columns, selection, leadingExpander }: ITableLayout<Row>,
  widths: TColumnWidths,
  naturalId?: string
): string {
  const tracksOf = (pin?: TColumnPin) =>
    columns
      .filter((column) => column.pin === pin)
      .map((column) => (column.id === naturalId ? NATURAL_WIDTH : trackOf(column, widths)));
  return [
    ...(selection ? [`${selection.width}px`] : []),
    ...tracksOf(ColumnPin.Left),
    ...(leadingExpander ? [`${EXPANDER_COLUMN_WIDTH}px`] : []),
    ...tracksOf(),
    ...(columns.some((column) => isFlexible(column, widths)) ? [] : ['minmax(0, 1fr)']),
    ...tracksOf(ColumnPin.Right),
  ].join(' ');
}

export function pinnedOffsets<Row>(
  { columns, selection }: ITableLayout<Row>,
  widths: TColumnWidths
): Record<string, string> {
  const offsets: Record<string, string> = {};
  let left = selection?.width ?? 0;
  let right = 0;
  columns.forEach((column, index) => {
    if (column.pin !== ColumnPin.Left) return;
    offsets[`--left-${index}`] = `${left}px`;
    left += fixedWidth(column, widths[column.id]);
  });
  columns.toReversed().forEach((column, index) => {
    if (column.pin !== ColumnPin.Right) return;
    offsets[`--right-${columns.length - 1 - index}`] = `${right}px`;
    right += fixedWidth(column, widths[column.id]);
  });
  return { ...offsets, '--pinned-left': `${left}px`, '--pinned-right': `${right}px` };
}

export function cellValue<Row>({ source }: ITableColumn<Row>, row: Row): unknown {
  return source.getValue ? (source.getValue(row) ?? null) : get(row, source.field ?? source.id);
}

export function besideColumn(
  order: ReadonlyArray<string>,
  id: string,
  neighbour: string,
  direction: TMoveDirection
): string[] {
  const others = order.filter((other) => other !== id);
  const at = others.indexOf(neighbour) + (direction === MoveDirection.Right ? 1 : 0);
  return others.toSpliced(at, 0, id);
}

export function passedColumn({
  shown,
  widths,
  id,
  x,
  direction,
}: {
  shown: ReadonlyArray<string>;
  widths: ReadonlyMap<string, number>;
  id: string;
  x: number;
  direction: TMoveDirection;
}): string | undefined {
  const others = shown.filter((other) => other !== id);
  const from = shown.indexOf(id);
  const toRight = direction === MoveDirection.Right;
  const reach = toRight ? x - (widths.get(id) ?? 0) : x;
  let edge = 0;
  const cleared = others.findIndex((other) => {
    edge += widths.get(other) ?? 0;
    return edge > reach;
  });
  const passed = cleared < 0 ? others.length : cleared;
  if (!toRight) return passed < from ? others[passed] : undefined;
  const next = Math.min(passed + 1, others.length);
  return reach > 0 && next > from ? others[next - 1] : undefined;
}

function between(ids: ReadonlyArray<string>, a: string, b: string): ReadonlyArray<string> {
  const [from, to] = [ids.indexOf(a), ids.indexOf(b)].toSorted((x, y) => x - y);
  return from < 0 ? [] : ids.slice(from, to + 1);
}

export function pickRow({
  id,
  keys,
  single,
  picked,
  anchor,
  pageIds,
  pickable,
}: {
  id: string;
  keys: IPickKeys;
  single: boolean;
  picked: ReadonlyArray<string>;
  anchor: IPickAnchor;
  pageIds: ReadonlyArray<string>;
  pickable: ReadonlySet<string>;
}): IPicks {
  const without = picked.filter((other) => other !== id);
  if (single) return { picked: picked.includes(id) ? [] : [id], anchor: { root: id } };
  if (!keys.shift) {
    return { picked: picked.includes(id) ? without : [...picked, id], anchor: { root: id } };
  }

  const root = anchor.root ?? (anchor.all && !keys.meta ? pageIds[0] : undefined);
  if (root === undefined || !pageIds.includes(root)) {
    return keys.meta ? { picked, anchor } : { picked: [...without, id], anchor: { root: id } };
  }

  const range = between(pageIds, root, id);
  const inRange = new Set(range);
  const next = { root, end: id };
  if (keys.meta && !picked.includes(root)) {
    return { picked: picked.filter((other) => !inRange.has(other)), anchor: next };
  }
  const before = new Set(anchor.end ? between(pageIds, root, anchor.end) : []);
  const kept =
    anchor.all || !picked.includes(root)
      ? []
      : picked.filter((other) => inRange.has(other) || !before.has(other));
  const added = range.filter((other) => pickable.has(other));
  return { picked: uniq([...kept, ...added]), anchor: next };
}

export function pickableIds<Row>(
  rows: ReadonlyArray<Row>,
  getRowId: (row: Row) => string,
  isPickable: (row: Row) => boolean = () => true
): ReadonlySet<string> {
  return new Set(rows.filter((row) => isPickable(row)).map((row) => getRowId(row)));
}

export function headerCellOf(table: HTMLElement, id: string): HTMLElement | null {
  return table.querySelector(`:scope > thead > tr > [col-id="${CSS.escape(id)}"]`);
}

export function columnCellsOf(table: HTMLElement, id: string): Iterable<HTMLElement> {
  return table.querySelectorAll<HTMLElement>(`:scope > * > tr > [col-id="${CSS.escape(id)}"]`);
}

export function columnLefts(
  table: HTMLElement,
  ids: ReadonlyArray<string>
): ReadonlyMap<string, number> {
  return new Map(
    ids.flatMap((id) => {
      const cell = headerCellOf(table, id);
      return cell ? [[id, cell.getBoundingClientRect().left] as const] : [];
    })
  );
}

export function widthInTable(table: HTMLElement | null, id: string): number {
  return (table && headerCellOf(table, id)?.getBoundingClientRect().width) ?? 0;
}

export const exposeVisibleWidth: ResizeObserverCallback = ([{ target }]) =>
  (target as HTMLElement).style.setProperty('--visible-width', `${target.clientWidth}px`);

export function swallowNextClick() {
  const swallow = new AbortController();
  const { signal } = swallow;
  const drop = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
    swallow.abort();
  };
  window.addEventListener('click', drop, { capture: true, signal });
  window.addEventListener('pointerdown', () => swallow.abort(), { capture: true, signal });
  window.addEventListener('keydown', () => swallow.abort(), { capture: true, signal });
}
