import { cn } from '@/utils/css-class';
/**
 * Shared className overrides pinning the data-grid's `ui/molecules` Select and Input
 * surfaces to a quiet look, without touching the shared components: their semantic
 * tokens (`border`, `bg-popover`, `focus:bg-accent`) render dark and square in this theme.
 */

/**
 * Grid overlays portal to `document.body`
 */
export const GRID_OVERLAY_Z_CLASS = 'z-1002';

/** Numeric twin of {@link GRID_OVERLAY_Z_CLASS}, for APIs taking a `zIndex` (antd). */
export const GRID_OVERLAY_Z_INDEX = 1002;

/** Overlays opened from INSIDE a grid overlay (operator Select, date calendar). */
export const GRID_NESTED_OVERLAY_Z_CLASS = 'z-1003';

export const GRID_SELECT_TRIGGER_CLASS =
  'rounded-xl border-gray-200 bg-white text-sm text-primary-8 shadow-none data-placeholder:text-gray-400';

/** Dropdown panel: hairline border, white surface, soft elevation, generous radius. */
export const GRID_SELECT_CONTENT_CLASS = cn(
  'rounded-xl border-gray-200 bg-white p-1.5 shadow-lg',
  GRID_NESTED_OVERLAY_Z_CLASS
);

/**
 * Dropdown panel pinned to exactly the trigger's width. The molecule uses Radix's
 * `--radix-select-trigger-width` only as a `min-w`, so a long option makes the panel
 * outgrow its trigger — which looks broken in a fixed-width filter popover.
 */
export const GRID_SELECT_CONTENT_MATCH_TRIGGER_CLASS = cn(
  GRID_SELECT_CONTENT_CLASS,
  'w-(--radix-select-trigger-width) min-w-(--radix-select-trigger-width)'
);

/** Dropdown row: rounded hover/active highlight in a calm gray. */
export const GRID_SELECT_ITEM_CLASS =
  'rounded-lg py-1.5 focus:bg-gray-100 focus:text-primary-8 data-[state=checked]:font-medium';

export const GRID_ICON_BUTTON_ACTIVE_CLASS = cn(
  'outline-none transition-colors hover:bg-primary-8 focus-visible:bg-primary-8',
  '[&_svg]:transition-colors [&:hover_svg]:fill-white [&:focus-visible_svg]:fill-white'
);

/** Text/search input: hairline border, white surface, no ring noise. */
export const GRID_INPUT_CLASS =
  'h-9 rounded-xl border-gray-200 bg-white text-sm shadow-none! ring-0 focus-visible:border-primary-6! focus-visible:ring-0! focus-visible:shadow-none!';

/**
 * The Data page's card edge, set by the entity selector: a faint navy ring and a soft
 * navy drop under a white top highlight.
 */
export const CARD_EDGE_CLASS =
  'ring-1 ring-primary-9/5 shadow-[inset_0_1px_0_rgb(255_255_255/0.9),0_4px_12px_-6px_rgb(0_39_102/0.08),0_1px_2px_rgb(0_39_102/0.04)]';

/** The toolbar above a framed table: flush with the table card's edges. */
export const FRAMED_TOOLBAR_CLASS = 'px-0 pt-0 pb-3';
