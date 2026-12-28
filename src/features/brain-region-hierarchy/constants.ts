// NOTE: please note this file is used in server components
// importing runtime constants from a client module into a server component is unsafe
// so this file should not have the directive "use client";

import { createLoader, parseAsString, parseAsStringLiteral } from 'nuqs/server';

import { SpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';

export const BrainRegionUrlBoundaryMode = {
  Sync: 'sync',
  Strip: 'strip',
  None: 'none',
} as const;

export type TBrainRegionUrlBoundaryMode =
  (typeof BrainRegionUrlBoundaryMode)[keyof typeof BrainRegionUrlBoundaryMode];

/**
 * url parameter keys for brain region hierarchy
 */
export const URL_PARAMS = {
  BRAIN_REGION_ID: 'br_id',
  HIERARCHY_ID: 'h_id',
  SPECIES: 's',
} as const;

/** The species and the region held in the URL, read on both sides with the same parsers. */
export const BRAIN_REGION_URL_PARSERS = {
  brainRegionId: parseAsString.withDefault(''),
  hierarchyId: parseAsString.withDefault(''),
  speciesMode: parseAsStringLiteral([SpeciesSelectionMode.All, SpeciesSelectionMode.Focused]),
};

/** The short names of these values in the address. */
export const BRAIN_REGION_URL_KEYS = {
  brainRegionId: URL_PARAMS.BRAIN_REGION_ID,
  hierarchyId: URL_PARAMS.HIERARCHY_ID,
  speciesMode: URL_PARAMS.SPECIES,
} as const;

/** Reads these values from the address on the server. */
export const loadBrainRegionUrlState = createLoader(BRAIN_REGION_URL_PARSERS, {
  urlKeys: BRAIN_REGION_URL_KEYS,
});
