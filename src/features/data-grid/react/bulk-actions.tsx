import { useState } from 'react';

import { GridActionType } from '@/features/data-grid/core';
import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';
import type { GridController } from '@/features/data-grid/core';

export interface IBulkActionsRenderArgs<Row> {
  /** ids of the currently selected rows (across pages) */
  selectedIds: string[];
  /** the selected rows loaded since the grid mounted; can be fewer than `selectedIds` */
  selectedRows: Row[];
  /** how many rows are selected; the same number the footer shows */
  selectedCount: number;
  clearSelection: () => void;
  /** drop just these ids from the selection, leaving the rest of the basket alone */
  deselectRows: (ids: string[]) => void;
}

export interface IBulkActionsProps<Row> {
  controller: GridController<Row>;
  rows: Row[];
  selection: string[];
  /** how many rows are selected; the same number the footer shows */
  selectedCount: number;
  /** host-provided actions (download / delete buttons) receiving the selection */
  children: (args: IBulkActionsRenderArgs<Row>) => ReactNode;
  /** render the actions with nothing selected too, for buttons that stay in place */
  keepWhenEmpty?: boolean;
  className?: string;
}

/**
 * Merge the current page's rows into the cross-page cache, pruning entries that are
 * neither selected nor on the page so memory stays bounded. Pure, hence testable.
 */
export function accumulateSeenRows<Row>(
  cache: ReadonlyMap<string, Row>,
  rows: Row[],
  selection: ReadonlyArray<string>,
  getRowId: (row: Row) => string
): Map<string, Row> {
  const selected = new Set(selection);
  const next = new Map<string, Row>();
  for (const [id, row] of cache) {
    if (selected.has(id)) next.set(id, row);
  }
  for (const row of rows) {
    next.set(getRowId(row), row);
  }
  return next;
}

/**
 * Bridges the store's id-only, cross-page selection to host-owned bulk-action buttons,
 * keeping an id→row cache so they receive full rows. Renders nothing until a row is
 * selected, unless `keepWhenEmpty`.
 */
export function BulkActions<Row>({
  controller,
  rows,
  selection,
  selectedCount,
  children,
  keepWhenEmpty = false,
  className,
}: IBulkActionsProps<Row>) {
  const getRowId = controller.schema.getRowId;

  // "Derive state from props during render": fold new rows into the cache before paint.
  const [cache, setCache] = useState<ReadonlyMap<string, Row>>(() => new Map());
  const [prevRows, setPrevRows] = useState<Row[]>();
  if (prevRows !== rows) {
    setPrevRows(rows);
    setCache(accumulateSeenRows(cache, rows, selection, getRowId));
  }

  if (selection.length === 0 && !keepWhenEmpty) return null;

  const selectedRows = selection
    .map((id) => cache.get(id))
    .filter((row): row is Row => row !== undefined);

  return (
    <div className={cn('flex items-center gap-2', className)}>
      {children({
        selectedIds: selection,
        selectedRows,
        selectedCount,
        clearSelection: () =>
          controller.store.dispatch({ type: GridActionType.SetSelection, ids: [] }),
        deselectRows: (ids) => {
          const dropped = new Set(ids);
          controller.store.dispatch({
            type: GridActionType.SetSelection,
            ids: controller.store.getSnapshot().selection.filter((id) => !dropped.has(id)),
          });
        },
      })}
    </div>
  );
}
