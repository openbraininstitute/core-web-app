// NOTE: please note this file is used in server components
// importing runtime constants from a client module into a server component is unsafe
// so this file should not have the directive "use client";

export const BrainRegionUrlBoundaryMode = {
  Sync: 'sync',
  Strip: 'strip',
  None: 'none',
} as const;

export type TBrainRegionUrlBoundaryMode =
  (typeof BrainRegionUrlBoundaryMode)[keyof typeof BrainRegionUrlBoundaryMode];

export const SELECTOR_TITLE = 'text-neutral-4/85 text-xs leading-none font-normal';

export const WHITE = 'ffffff';

export const WHOLE_BRAIN = 'Whole brain';

/** Where a region search shows its tree: in a panel over the page, always under the box, or unfolded under it while in use. */
export const TreePlace = { Panel: 'panel', Always: 'always', Unfolded: 'unfolded' } as const;

export type TTreePlace = (typeof TreePlace)[keyof typeof TreePlace];
