'use client';

import Link from 'next/link';
import { useId } from 'react';

import { isDetailRow } from '@/features/data-grid/renderers/aggrid/detail-rows';
import { cn } from '@/utils/css-class';

import type { ColDef, ICellRendererParams } from 'ag-grid-community';
import type { ComponentType, ReactNode } from 'react';

type TRowLinkParams<Row> = {
  rowHref: (row: Row) => string;
  focusable: boolean;
  wrapText?: boolean;
  inner?: ComponentType<ICellRendererParams<Row>>;
  innerParams?: Record<string, unknown>;
};

function RowLinkCell<Row>(props: ICellRendererParams<Row> & TRowLinkParams<Row>) {
  const contentId = useId();
  const { data, rowHref, focusable, wrapText, inner: Inner, innerParams } = props;
  const content: ReactNode = Inner ? (
    <Inner {...props} {...innerParams} />
  ) : (
    (props.valueFormatted ?? props.value)
  );
  if (data == null || isDetailRow(data)) return content;

  return (
    <>
      <Link
        href={rowHref(data)}
        prefetch={false}
        className="focus-visible:outline-primary-8 absolute inset-0 focus-visible:outline-2 focus-visible:-outline-offset-2"
        {...(focusable ? { 'aria-labelledby': contentId } : { tabIndex: -1, 'aria-hidden': true })}
      />
      <div
        id={contentId}
        className={cn(
          'pointer-events-none relative min-w-0 [&_a]:pointer-events-auto [&_button]:pointer-events-auto',
          !wrapText && 'truncate'
        )}
      >
        {content}
      </div>
    </>
  );
}

/**
 * Makes every cell of a row a link to `rowHref(row)`, under the cell's content, so links and
 * buttons inside a cell keep working. Only the first column's link is a tab stop.
 */
export function withRowLinks<Row>(
  colDefs: Array<ColDef<Row>>,
  rowHref: ((row: Row) => string) | undefined,
  skipColIds: ReadonlySet<string> = new Set()
): Array<ColDef<Row>> {
  if (!rowHref) return colDefs;
  const focusId = colDefs.find((d) => !d.hide && !skipColIds.has(d.colId ?? ''))?.colId;

  return colDefs.map((colDef) =>
    skipColIds.has(colDef.colId ?? '')
      ? colDef
      : {
          ...colDef,
          cellRenderer: RowLinkCell,
          cellRendererParams: {
            rowHref,
            focusable: colDef.colId === focusId,
            wrapText: colDef.wrapText,
            inner: colDef.cellRenderer,
            innerParams: colDef.cellRendererParams,
          } satisfies TRowLinkParams<Row>,
        }
  );
}
