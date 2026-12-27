import { memo } from 'react';

import { Align } from '@/features/data-grid/core';
import { isEmptyCellValue } from '@/features/data-grid/renderers/aggrid/empty-cell';
import {
  ExpandToggleButton,
  isExpanderClick,
} from '@/features/data-grid/renderers/aggrid/expand-cell';
import { isInteractiveClick } from '@/features/data-grid/renderers/aggrid/interactive-target';
import { CellContent } from '@/features/data-grid/renderers/table/components/cell-content';
import { SelectBox } from '@/features/data-grid/renderers/table/components/select-box';
import {
  CELL_CLASS,
  ROW_TINTS_CLASS,
  TableRole,
} from '@/features/data-grid/renderers/table/constants';
import { cellValue } from '@/features/data-grid/renderers/table/helpers';
import { cn } from '@/utils/css-class';

import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react';
import type { ITableRowProps } from '@/features/data-grid/renderers/table/types';

const ROW_CLASS =
  'relative col-span-full grid h-(--row-height) grid-cols-subgrid border-b border-primary-9/6 leading-[37px] whitespace-nowrap subpixel-antialiased outline-none [background-clip:padding-box,padding-box,border-box] last:border-transparent hover:[--row-hover:--alpha(var(--color-primary-6)/4%)] focus-visible:after:pointer-events-none focus-visible:after:absolute focus-visible:after:inset-0 focus-visible:after:z-1 focus-visible:after:shadow-[inset_0_0_0_3px_--alpha(var(--color-primary-6)/16%)]';

function cellOf(target: EventTarget, row: Element): Element | null {
  const cell = target instanceof Element ? target.closest('td') : null;
  return cell?.parentElement === row ? cell : null;
}

function TableRowImpl<Row>({
  row,
  id,
  index,
  layout,
  registry,
  expander,
  single,
  picked,
  pickable,
  active,
  className,
  testId,
  onPick,
  onOpen,
  hover,
}: ITableRowProps<Row>) {
  const { columns, selection, leadingExpander } = layout;
  const columnOf = (cell: Element) =>
    columns.find((column) => column.id === cell.getAttribute('col-id'));

  const openByClick = (event: MouseEvent<HTMLTableRowElement>) => {
    const cell = cellOf(event.target, event.currentTarget);
    const column = cell && columnOf(cell);
    if (!column || column.hostsExpander) return;
    if (isExpanderClick(event.nativeEvent) || isInteractiveClick(event.nativeEvent)) return;
    onOpen?.(row);
  };

  const openByKey = (event: KeyboardEvent<HTMLTableRowElement>) => {
    if (event.key === 'Enter' && event.target === event.currentTarget) onOpen?.(row);
  };

  const enterCell = (event: PointerEvent<HTMLTableRowElement>) => {
    const { target, relatedTarget, currentTarget, clientX } = event;
    const cell = cellOf(target, currentTarget);
    if (!cell || cell.contains(relatedTarget as Node | null)) return;
    const column = columnOf(cell);
    if (!column || column.pin || column.source.ownHoverCard) hover?.hide();
    else hover?.rest(id, row, currentTarget.getBoundingClientRect(), clientX);
  };

  const leaveCell = (event: PointerEvent<HTMLTableRowElement>) => {
    const cell = cellOf(event.target, event.currentTarget);
    if (cell && !cell.contains(event.relatedTarget as Node | null)) hover?.leave();
  };

  const toggle = expander && (
    <ExpandToggleButton
      controller={expander.controller}
      detail={expander.detail}
      row={row}
      renderGlyph={expander.renderGlyph}
      fill={leadingExpander}
    />
  );

  return (
    <tr
      role={TableRole.Row}
      tabIndex={0}
      aria-selected={selection ? picked : undefined}
      row-id={id}
      row-index={index}
      data-testid={testId}
      onClick={openByClick}
      onKeyDown={openByKey}
      onPointerOver={hover && enterCell}
      onPointerOut={hover && leaveCell}
      className={cn(
        ROW_CLASS,
        ROW_TINTS_CLASS,
        onOpen && 'cursor-pointer',
        picked && '[--row-picked:--alpha(var(--color-primary-6)/8%)]',
        active && '[--row-active:--alpha(var(--color-primary-6)/7%)]',
        className
      )}
    >
      {selection && (
        <td role={TableRole.Cell} className={selection.cellClass}>
          <SelectBox
            checked={picked}
            disabled={!pickable}
            single={single}
            label="Select row"
            testId={`data-grid-selection-${id}`}
            className="relative before:absolute before:-inset-[8px]"
            onPick={(keys) => onPick(id, keys)}
          />
        </td>
      )}
      {leadingExpander && (
        <td role={TableRole.Cell} className={CELL_CLASS}>
          {toggle}
        </td>
      )}
      {columns.map((column) => {
        const value = cellValue(column, row);
        const content = (
          <CellContent
            source={column.source}
            fitted={column.fitted}
            hostsExpander={column.hostsExpander}
            staysBlank={column.staysBlank}
            row={row}
            rowIndex={index}
            value={value}
            registry={registry}
          />
        );
        return (
          <td
            key={column.id}
            role={TableRole.Cell}
            col-id={column.id}
            style={column.style}
            className={
              !column.staysBlank && isEmptyCellValue(value)
                ? column.emptyCellClass
                : column.cellClass
            }
          >
            {column.hostsExpander ? (
              <div className="flex h-full w-full items-center gap-1">
                {expander?.align === Align.Left && <span className="shrink-0">{toggle}</span>}
                <span className="min-w-0 flex-1">{content}</span>
                {expander?.align === Align.Right && <span className="shrink-0">{toggle}</span>}
              </div>
            ) : (
              content
            )}
          </td>
        );
      })}
    </tr>
  );
}

export const TableRow = memo(TableRowImpl) as typeof TableRowImpl;
