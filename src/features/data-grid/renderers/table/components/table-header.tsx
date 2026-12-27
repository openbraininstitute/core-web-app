import { match } from 'ts-pattern';

import { HeaderCell } from '@/features/data-grid/renderers/table/components/header-cell';
import { SelectBox } from '@/features/data-grid/renderers/table/components/select-box';
import {
  HEADER_CELL_CLASS,
  PARTLY_PICKED,
  TableRole,
} from '@/features/data-grid/renderers/table/constants';

import type { ITableHeaderProps } from '@/features/data-grid/renderers/table/types';

export function TableHeader<Row>({
  layout,
  context,
  resize,
  move,
  pagePicks,
}: ITableHeaderProps<Row>) {
  const { columns, selection, leadingExpander } = layout;
  const checked = match(pagePicks)
    .with(undefined, { picked: 0 }, () => false)
    .when(
      ({ picked, pickable }) => picked === pickable,
      () => true
    )
    .otherwise(() => PARTLY_PICKED);

  return (
    <thead className="contents">
      <tr
        role={TableRole.Row}
        className="sticky top-0 z-2 col-span-full grid h-[49px] grid-cols-subgrid bg-(--table-surface)"
      >
        {selection && (
          <th role={TableRole.Header} scope="col" tabIndex={-1} className={selection.headerClass}>
            {pagePicks && (
              <SelectBox
                checked={checked}
                disabled={pagePicks.pickable === 0}
                label="Select all rows on this page"
                onPick={() => pagePicks.onPick(checked !== true)}
              />
            )}
          </th>
        )}
        {leadingExpander && (
          <th role={TableRole.Header} scope="col" tabIndex={-1} className={HEADER_CELL_CLASS} />
        )}
        {columns.map((column) => (
          <HeaderCell
            key={column.id}
            column={column}
            context={context}
            resize={resize}
            move={move}
          />
        ))}
      </tr>
    </thead>
  );
}
