import { isEqual } from 'es-toolkit';
import { useEffect, useRef, useState } from 'react';

import { GridActionType } from '@/features/data-grid/core';
import {
  DRAG_START_DISTANCE,
  EDGE_SCROLL_EVERY_MS,
  EDGE_SCROLL_MAX,
  EDGE_SCROLL_STEP,
  EDGE_SCROLL_ZONE,
  GHOST_OFFSET,
  MoveDirection,
} from '@/features/data-grid/renderers/table/constants';
import {
  besideColumn,
  headerCellOf,
  orderColumnIds,
  passedColumn,
  swallowNextClick,
  widthInTable,
} from '@/features/data-grid/renderers/table/helpers';

import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import type { GridController, IResolvedColumn } from '@/features/data-grid/core';
import type {
  IColumnDrag,
  ITableColumn,
  ITableLayout,
  TMoveDirection,
} from '@/features/data-grid/renderers/table/types';

export function useColumnMove<Row>({
  controller,
  columns,
  order,
  onLiveOrder,
  layout,
  tableRef,
  scrollRef,
}: {
  controller: GridController<Row>;
  columns: ReadonlyArray<IResolvedColumn<Row>>;
  order: ReadonlyArray<string>;
  onLiveOrder: (order: ReadonlyArray<string> | undefined) => void;
  layout: ITableLayout<Row>;
  tableRef: RefObject<HTMLTableElement | null>;
  scrollRef: RefObject<HTMLDivElement | null>;
}) {
  const [drag, setDrag] = useState<IColumnDrag>();
  const ghostRef = useRef<HTMLDivElement>(null);
  const session = useRef<AbortController>(undefined);
  useEffect(() => () => session.current?.abort(), []);

  const centre = layout.columns.filter(({ pin }) => !pin).map(({ id }) => id);

  const store = (next: ReadonlyArray<string>) =>
    controller.store.dispatch({ type: GridActionType.SetColumnOrder, order: [...next] });

  const place = (from: ReadonlyArray<string>, id: string, beside: string, to: TMoveDirection) =>
    orderColumnIds(columns, besideColumn(from, id, beside, to));

  const step = ({ id, movable }: ITableColumn<Row>, direction: TMoveDirection) => {
    const beside = centre[centre.indexOf(id) + (direction === MoveDirection.Right ? 1 : -1)];
    if (movable && beside) store(place(order, id, beside, direction));
  };

  const start = (column: ITableColumn<Row>, event: ReactPointerEvent<HTMLElement>) => {
    const table = tableRef.current;
    const scroll = scrollRef.current;
    if (!table || !scroll || !column.movable || event.button !== 0 || !event.isPrimary) return;

    const { id, source } = column;
    const { pointerId, clientX: startX, clientY: startY } = event;
    const widths = new Map(centre.map((other) => [other, widthInTable(table, other)]));
    const leading = headerCellOf(table, centre[0])?.offsetLeft ?? 0;
    const listeners = new AbortController();
    const { signal } = listeners;
    let current = order;
    let pointerX = startX;
    let direction: TMoveDirection | undefined;
    let dragging = false;
    let scrolling: TMoveDirection | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;

    const follow = () => {
      if (!direction) return;
      const beside = passedColumn({
        shown: current.filter((other) => widths.has(other)),
        widths,
        id,
        x: pointerX - table.getBoundingClientRect().left - leading,
        direction,
      });
      if (!beside) return;
      const next = place(current, id, beside, direction);
      if (isEqual(next, current)) return;
      current = next;
      onLiveOrder(next);
    };

    const scrollTowards = (edge: TMoveDirection | undefined) => {
      if (scrolling === edge) return;
      scrolling = edge;
      clearInterval(timer);
      setDrag((ghost) => ghost && { ...ghost, scrolling: edge });
      if (!edge) return;
      let by = EDGE_SCROLL_STEP * 2;
      timer = setInterval(() => {
        const before = scroll.scrollLeft;
        by = Math.min(by + EDGE_SCROLL_STEP, EDGE_SCROLL_MAX);
        scroll.scrollLeft += edge === MoveDirection.Right ? by : -by;
        if (scroll.scrollLeft !== before) follow();
      }, EDGE_SCROLL_EVERY_MS);
    };

    const edgeUnder = (x: number) => {
      const { left } = scroll.getBoundingClientRect();
      const { scrollPaddingLeft, scrollPaddingRight } = getComputedStyle(scroll);
      const from = left + Number.parseFloat(scrollPaddingLeft);
      const to = left + scroll.clientWidth - Number.parseFloat(scrollPaddingRight);
      if (x < from + EDGE_SCROLL_ZONE) return MoveDirection.Left;
      return x > to - EDGE_SCROLL_ZONE ? MoveDirection.Right : undefined;
    };

    const finish = (keep: boolean) => {
      listeners.abort();
      if (!dragging) return;
      swallowNextClick();
      if (keep && current !== order) store(current);
      setDrag(undefined);
      onLiveOrder(undefined);
    };

    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      const distance = Math.max(Math.abs(e.clientX - startX), Math.abs(e.clientY - startY));
      if (!dragging && distance <= DRAG_START_DISTANCE) return;
      const x = e.clientX - GHOST_OFFSET.x;
      const y = e.clientY - GHOST_OFFSET.y;
      if (!dragging) setDrag({ layer: document.body, label: source.header, x, y });
      dragging = true;
      ghostRef.current?.style.setProperty('translate', `${x}px ${y}px`);
      if (e.clientX === pointerX) return;
      direction = e.clientX > pointerX ? MoveDirection.Right : MoveDirection.Left;
      pointerX = e.clientX;
      scrollTowards(edgeUnder(pointerX));
      follow();
    };

    session.current = listeners;
    signal.addEventListener('abort', () => clearInterval(timer));
    window.addEventListener('pointermove', move, { signal });
    window.addEventListener('pointerup', () => finish(true), { signal });
    window.addEventListener('pointercancel', () => finish(false), { signal });
    window.addEventListener('keydown', (e) => e.key === 'Escape' && finish(false), { signal });
  };

  return { drag, ghostRef, start, step };
}
