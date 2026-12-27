import { GRID_OVERLAY_Z_CLASS } from '@/features/data-grid/react/molecules-theme';
import { MoveDirection } from '@/features/data-grid/renderers/table/constants';
import { cn } from '@/utils/css-class';

import type { RefObject } from 'react';
import type { IColumnDrag } from '@/features/data-grid/renderers/table/types';

const ARROWS = 'M5 9 2 12 5 15M9 5 12 2 15 5M15 19 12 22 9 19M19 9 22 12 19 15M2 12H22M12 2V22';

const EDGE_ARROW = {
  [MoveDirection.Left]: 'm12 19-7-7 7-7M19 12H5',
  [MoveDirection.Right]: 'M5 12h14m-7-7 7 7-7 7',
} as const;

export function ColumnGhost({
  drag: { label, x, y, scrolling },
  ghostRef,
}: {
  drag: IColumnDrag;
  ghostRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      ref={ghostRef}
      data-testid="data-grid-column-ghost"
      style={{ translate: `${x}px ${y}px` }}
      className={cn(
        GRID_OVERLAY_Z_CLASS,
        'pointer-events-none fixed top-0 left-0 flex h-[48px] items-center gap-[12px] rounded-[8px] border border-primary-9/8 bg-background px-[16px] text-[14px] font-medium whitespace-nowrap text-primary-8 shadow-[0_8px_28px_-6px_--alpha(var(--color-primary-9)/28%)]'
      )}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={scrolling ? EDGE_ARROW[scrolling] : ARROWS} />
      </svg>
      {label}
    </div>
  );
}
