import { act, renderHook } from '@testing-library/react';
import { isEqual, uniqWith } from 'es-toolkit';
import { useLayoutEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  cellOf,
  ROWS,
  renderTable,
  SCHEMA,
} from '@/__tests__/data-grid/renderers/table/table-fixture';
import { GridActionType } from '@/features/data-grid/core';
import { CellRendererRegistry } from '@/features/data-grid/react/cell-renderer-registry';
import { useDrawnRows } from '@/features/data-grid/renderers/table/hooks/use-drawn-rows';

import type { ITestRow } from '@/__tests__/data-grid/renderers/table/table-fixture';
import type { ICellRendererProps } from '@/features/data-grid/react';

const PICTURE_ROW = 118;
const TEXT_ROW = 44;

const pageOf = (page: number, count = 30) =>
  Array.from({ length: count }, (_, index) => `${page}-${index}`);

function openPages(rowHeight: number) {
  const drawn: Array<[number, number]> = [];
  const take = () => uniqWith(drawn.splice(0), isEqual);
  const { result, rerender } = renderHook(
    (ids: string[]) => {
      const rows = useDrawnRows(ids, rowHeight);
      drawn.push([rows.from, rows.to]);
      return rows;
    },
    { initialProps: pageOf(1) }
  );
  return {
    first: take(),
    open: (ids: string[]) => {
      rerender(ids);
      return take();
    },
    scroll: (top: number) => {
      act(() => result.current.followScroll(top));
      return take();
    },
  };
}

describe('the rows the list table draws first', () => {
  it('are all of them when the list opens with its rows, as the server draws it', () => {
    expect(openPages(PICTURE_ROW).first).toEqual([[0, 30]]);
  });

  it('are those of the first screen on a new page, then all', () => {
    const { open } = openPages(PICTURE_ROW);

    expect(open(pageOf(2))).toEqual([
      [0, 14],
      [0, 30],
    ]);
  });

  it('are those around the scroll place on a new page', () => {
    const { open, scroll } = openPages(PICTURE_ROW);

    expect(scroll(1500)).toEqual([[0, 30]]);
    expect(open(pageOf(2))).toEqual([
      [6, 28],
      [0, 30],
    ]);
    scroll(2700);
    expect(open(pageOf(3))).toEqual([
      [16, 30],
      [0, 30],
    ]);
    expect(open(pageOf(4, 5))).toEqual([[0, 5]]);
  });

  it('are all when a screen holds the page, and when the same rows load again', () => {
    expect(openPages(TEXT_ROW).open(pageOf(2))).toEqual([[0, 30]]);
    expect(openPages(PICTURE_ROW).open(pageOf(1))).toEqual([[0, 30]]);
  });
});

describe('the cells of the list table', () => {
  afterEach(() => vi.restoreAllMocks());

  it('keep the room of the rows that come next', () => {
    const seen = new Set<string>();
    const pageRows = (page: number): ITestRow[] =>
      pageOf(page).map((id) => ({ id, name: `Row ${id}` }));
    function Probe() {
      useLayoutEffect(() => {
        const body = document.querySelector('tbody');
        const rows = body?.querySelectorAll('[row-id]').length;
        const space = body?.querySelector<HTMLElement>('tr[aria-hidden]')?.style.height;
        seen.add(`${rows} rows, ${space ?? 'no space'}`);
      }, []);
      return null;
    }
    const { update } = renderTable({
      schema: { rowHeight: PICTURE_ROW },
      rows: pageRows(1),
      cellRenderers: new CellRendererRegistry().register('action', Probe),
    });
    seen.clear();

    update({ rows: pageRows(2) });

    expect([...seen]).toEqual(['14 rows, calc(var(--row-height) * 16)', '30 rows, no space']);
  });

  it('are not drawn again when a column goes or moves, only when their row changes', () => {
    const draw = vi.fn(({ row }: ICellRendererProps<ITestRow>) => <b>{row.name}</b>);
    const { controller, container, update } = renderTable({
      cellRenderers: new CellRendererRegistry().register('action', draw),
    });
    draw.mockClear();

    act(() =>
      controller.store.dispatch({ type: GridActionType.SetHiddenColumns, hidden: ['count'] })
    );
    act(() =>
      controller.store.dispatch({
        type: GridActionType.SetColumnOrder,
        order: SCHEMA.columns.map(({ id }) => id).toReversed(),
      })
    );
    expect(cellOf(container, 'a', 'count')).toBeNull();
    expect(draw).not.toHaveBeenCalled();

    update({ rows: ROWS.map((row) => (row.id === 'b' ? { ...row, name: 'Changed' } : row)) });
    expect(draw).toHaveBeenCalledOnce();
    expect(cellOf(container, 'b', 'actions')).toHaveTextContent('Changed');
  });
});
