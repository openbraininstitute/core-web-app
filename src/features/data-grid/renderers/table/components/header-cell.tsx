import { match } from 'ts-pattern';

import { ColumnPin, resolveFilterTargets } from '@/features/data-grid/core';
import { ColumnHeader } from '@/features/data-grid/renderers/aggrid/header';
import { MoveDirection, TableRole } from '@/features/data-grid/renderers/table/constants';
import { cn } from '@/utils/css-class';

import type { KeyboardEvent, PointerEvent, SyntheticEvent } from 'react';
import type { IHeaderCellProps, TMoveDirection } from '@/features/data-grid/renderers/table/types';

const ARROW_DIRECTION: Partial<Record<string, TMoveDirection>> = {
  ArrowLeft: MoveDirection.Left,
  ArrowRight: MoveDirection.Right,
};

const HANDLE_CLASS =
  'absolute inset-y-0 w-[5px] cursor-ew-resize touch-none after:absolute after:top-[30%] after:h-[40%] after:w-[2px] after:bg-primary-9/12';

const isInside = ({ currentTarget, target }: SyntheticEvent<Element>) =>
  currentTarget.contains(target as Node);

function focusBeside(cell: Element, direction: TMoveDirection) {
  const beside =
    direction === MoveDirection.Right ? cell.nextElementSibling : cell.previousElementSibling;
  const control = beside?.querySelector<HTMLElement>('button:enabled');
  (control ?? (beside as HTMLElement | null))?.focus();
}

export function HeaderCell<Row>({ column, context, resize, move }: IHeaderCellProps<Row>) {
  const { id, source, resizable, pin } = column;
  const targets = source.filterTargets ?? resolveFilterTargets(source);

  const startMove = (event: PointerEvent<HTMLElement>) => {
    if (isInside(event)) move.start(column, event);
  };

  const steer = (event: KeyboardEvent<HTMLElement>) => {
    const direction = ARROW_DIRECTION[event.key];
    if (!direction || !isInside(event)) return;
    event.preventDefault();
    match(event)
      .with({ altKey: true }, () => {
        if (resizable) resize.nudge(column, direction, event.repeat);
      })
      .with({ shiftKey: true }, { ctrlKey: true }, { metaKey: true }, () =>
        move.step(column, direction)
      )
      .otherwise(() => focusBeside(event.currentTarget, direction));
  };

  return (
    <th
      role={TableRole.Header}
      scope="col"
      tabIndex={-1}
      col-id={id}
      style={column.style}
      className={column.headerClass}
      onPointerDown={startMove}
      onKeyDown={steer}
    >
      <ColumnHeader
        context={context}
        displayName={source.header}
        columnId={id}
        unit={source.unit}
        sortable={Boolean(source.sortable)}
        filter={source.filterAvailable && targets.length > 0 ? { targets } : undefined}
        fitted={Boolean(source.width?.fitContent)}
        headerRenderer={source.headerRenderer}
      />
      {resizable && (
        <span
          aria-hidden
          data-resize={id}
          className={cn(
            HANDLE_CLASS,
            pin === ColumnPin.Right ? 'left-0 after:left-[1px]' : 'right-0 after:left-[2px]'
          )}
          onPointerDown={(event) => resize.start(column, event)}
          onPointerMove={resize.drag}
          onLostPointerCapture={resize.stop}
          onDoubleClick={() => resize.fit(column)}
        />
      )}
    </th>
  );
}
