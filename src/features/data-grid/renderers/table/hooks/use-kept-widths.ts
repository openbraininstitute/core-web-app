import { useLayoutEffect, useState } from 'react';

import { fittedWidthsOf } from '@/features/data-grid/renderers/aggrid/fit-columns';
import { isFitted, widthInTable } from '@/features/data-grid/renderers/table/helpers';

import type { RefObject } from 'react';
import type { ITableColumn, TColumnWidths } from '@/features/data-grid/renderers/table/types';

export function useKeptWidths<Row>({
  tableRef,
  section,
  columns,
  widths,
  rows,
}: {
  tableRef: RefObject<HTMLTableElement | null>;
  section?: string;
  columns: ReadonlyArray<ITableColumn<Row>>;
  widths: TColumnWidths;
  rows: ReadonlyArray<Row>;
}): TColumnWidths | undefined {
  const [kept, setKept] = useState<TColumnWidths>();
  const hasRows = rows.length > 0;

  useLayoutEffect(() => {
    const fitted = columns.filter((column) => isFitted(column, widths));
    if (fitted.length === 0) return;
    const last = fittedWidthsOf(section);
    if (!hasRows) {
      setKept(Object.fromEntries(last));
      return;
    }
    for (const { id } of fitted) last.set(id, Math.round(widthInTable(tableRef.current, id)));
  }, [tableRef, section, columns, widths, hasRows]);

  return hasRows ? undefined : kept;
}
