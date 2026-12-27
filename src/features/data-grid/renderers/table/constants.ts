import type { TSchemaSelectionMode } from '@/features/data-grid/renderers/aggrid/selection';

export const TableRole = {
  Grid: 'grid',
  Row: 'row',
  Header: 'columnheader',
  Cell: 'gridcell',
} as const;

export const MoveDirection = {
  Left: 'left',
  Right: 'right',
} as const;

export const SchemaSelectionMode = {
  Single: 'single',
  Multi: 'multiRow',
} as const satisfies Record<string, TSchemaSelectionMode>;

export const PARTLY_PICKED = 'indeterminate' as const;
export const NATURAL_WIDTH = 'max-content';

export const DEFAULT_ROW_HEIGHT = 44;
export const DEFAULT_COLUMN_WIDTH = 200;
export const DEFAULT_MIN_WIDTH = 36;
export const SELECTION_COLUMN_WIDTH = 48;
export const EXPANDER_COLUMN_WIDTH = 40;

export const FIRST_ROWS_HEIGHT = 1600;
export const SCROLL_STEP = 800;

export const FITTED_PADDING = 20;
export const KEYBOARD_RESIZE_STEP = 2;

export const DRAG_START_DISTANCE = 4;
export const SLIDE_MS = 200;
export const EDGE_SCROLL_ZONE = 50;
export const EDGE_SCROLL_EVERY_MS = 100;
export const EDGE_SCROLL_STEP = 5;
export const EDGE_SCROLL_MAX = 100;
export const GHOST_OFFSET = { x: 10, y: 8 } as const;

export const ROW_TINTS_CLASS =
  'bg-[linear-gradient(var(--row-picked),var(--row-picked)),linear-gradient(var(--row-hover),var(--row-hover)),linear-gradient(var(--row-active),var(--row-active))]';

export const CELL_CLASS =
  'flex items-center overflow-hidden border-x border-transparent px-[15px] py-0';

export const HEADER_CELL_CLASS =
  'relative flex h-[48px] cursor-default items-center overflow-hidden px-[16px] py-0 text-left leading-[normal] font-semibold whitespace-nowrap outline-none focus-visible:shadow-[inset_0_0_0_3px_--alpha(var(--color-primary-6)/16%)] has-focus-visible:shadow-[inset_0_0_0_3px_--alpha(var(--color-primary-6)/16%)] [&_[aria-haspopup]:focus-visible]:shadow-[inset_0_0_0_3px_--alpha(var(--color-primary-6)/16%)] [&_button]:outline-none';

export const SELECTION_CELL_CLASS =
  'sticky left-0 z-1 flex items-center justify-center border-x border-transparent bg-(--table-surface) p-0 pr-px';

export const PINNED_CLASS = 'sticky z-1 bg-(--table-surface)';

export const LEFT_EDGE_CLASS = 'border-r border-r-primary-9/8';
export const RIGHT_EDGE_CLASS = 'border-l border-l-primary-9/8';
