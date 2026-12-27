import { useLayoutEffect, useRef } from 'react';

import { SLIDE_MS } from '@/features/data-grid/renderers/table/constants';
import { columnCellsOf, columnLefts } from '@/features/data-grid/renderers/table/helpers';

import type { RefObject } from 'react';

export function useColumnSlide(
  tableRef: RefObject<HTMLTableElement | null>,
  order: ReadonlyArray<string>
) {
  const remembered = useRef<ReadonlyMap<string, number>>(undefined);
  const slides = useRef<ReadonlyArray<Animation>>([]);

  useLayoutEffect(() => {
    const table = tableRef.current;
    const before = remembered.current;
    remembered.current = undefined;
    if (!table || !before) return;
    for (const slide of slides.current) slide.cancel();
    slides.current = [...columnLefts(table, order)].flatMap(([id, left]) => {
      const distance = (before.get(id) ?? left) - left;
      if (Math.abs(distance) < 1) return [];
      return Array.from(columnCellsOf(table, id), (cell) =>
        cell.animate([{ transform: `translateX(${distance}px)` }, { transform: 'none' }], {
          duration: SLIDE_MS,
          easing: 'ease',
        })
      );
    });
  }, [tableRef, order]);

  return () => {
    if (tableRef.current) remembered.current = columnLefts(tableRef.current, order);
  };
}
