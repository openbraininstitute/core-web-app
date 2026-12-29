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

export const WHOLE_BRAIN = 'Whole brain';

export const SPECIES_FIELD_EDGE =
  'border-primary-9/20 bg-white hover:border-primary-9/40 has-focus-visible:border-primary-7';

/** Where a region search shows its tree while in use: in a panel over the page, or unfolded under the box. */
export const TreePlace = { Panel: 'panel', Unfolded: 'unfolded' } as const;

export type TTreePlace = (typeof TreePlace)[keyof typeof TreePlace];
