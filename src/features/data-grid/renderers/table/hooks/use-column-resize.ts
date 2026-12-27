import { useRef, useState } from 'react';

import { ColumnPin, GridActionType } from '@/features/data-grid/core';
import {
  FITTED_PADDING,
  KEYBOARD_RESIZE_STEP,
  MoveDirection,
} from '@/features/data-grid/renderers/table/constants';
import {
  columnTracks,
  isFlexible,
  widthInTable,
} from '@/features/data-grid/renderers/table/helpers';

import type { PointerEvent, RefObject } from 'react';
import type { GridController } from '@/features/data-grid/core';
import type {
  IResizeSession,
  ITableColumn,
  ITableLayout,
  TColumnWidths,
  TMoveDirection,
} from '@/features/data-grid/renderers/table/types';

export function useColumnResize<Row>({
  controller,
  layout,
  widths,
  tableRef,
}: {
  controller: GridController<Row>;
  layout: ITableLayout<Row>;
  widths: TColumnWidths;
  tableRef: RefObject<HTMLTableElement | null>;
}) {
  const [live, setLive] = useState<TColumnWidths>();
  const session = useRef<IResizeSession<Row>>(undefined);
  const step = useRef(KEYBOARD_RESIZE_STEP);

  const store = (columnId: string, width: number) =>
    controller.store.dispatch({
      type: GridActionType.SetColumnWidth,
      columnId,
      width: Math.round(width),
    });

  const grow = ({ pin }: ITableColumn<Row>, distance: number) =>
    pin === ColumnPin.Right ? -distance : distance;

  const start = (column: ITableColumn<Row>, event: PointerEvent<HTMLElement>) => {
    event.stopPropagation();
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const before = layout.columns.slice(0, layout.columns.indexOf(column));
    session.current = {
      column,
      startX: event.clientX,
      startWidth: widthInTable(tableRef.current, column.id),
      frozen: Object.fromEntries(
        before
          .filter((other) => isFlexible(other, widths))
          .map(({ id }) => [id, widthInTable(tableRef.current, id)])
      ),
    };
  };

  const drag = (event: PointerEvent<HTMLElement>) => {
    const current = session.current;
    if (!current || (current.width === undefined && event.clientX === current.startX)) return;
    const { column, startX, startWidth, frozen } = current;
    current.width = Math.max(column.minWidth, startWidth + grow(column, event.clientX - startX));
    setLive({ ...frozen, [column.id]: current.width });
  };

  const stop = () => {
    const current = session.current;
    session.current = undefined;
    if (current?.width === undefined) return;
    store(current.column.id, current.width);
    setLive(undefined);
  };

  const fit = ({ id }: ITableColumn<Row>) => {
    const table = tableRef.current;
    if (!table) return;
    const tracks = table.style.gridTemplateColumns;
    table.style.gridTemplateColumns = columnTracks(layout, widths, id);
    const natural = Math.min(widthInTable(table, id), window.innerWidth);
    table.style.gridTemplateColumns = tracks;
    store(id, Math.ceil(natural) + FITTED_PADDING);
  };

  const nudge = (column: ITableColumn<Row>, direction: TMoveDirection, repeated: boolean) => {
    step.current = repeated ? step.current + 1 : KEYBOARD_RESIZE_STEP;
    const distance = direction === MoveDirection.Right ? step.current : -step.current;
    const width = widthInTable(tableRef.current, column.id) + grow(column, distance);
    store(column.id, Math.max(column.minWidth, width));
  };

  return { live, start, drag, stop, fit, nudge };
}
