/**
 * @file Turns the brain region you picked into filters for a request.
 *
 * The list then shows what is in that region, in the smaller regions inside it, and in the bigger
 * ones around it. With no region there is no filter.
 *
 * @example
 * brainRegionParams(regionId); // { within_brain_region_brain_region_id: regionId, ... }
 * brainRegionParams(null); // {}
 */

import { BrainRegionDirection } from '@/api/entitycore/types/shared/request';

/** The request params that keep a listing to one brain region; none when there is no region. */
export function brainRegionParams(brainRegionId?: string | null) {
  return brainRegionId
    ? {
        within_brain_region_brain_region_id: brainRegionId,
        within_brain_region_direction: BrainRegionDirection.ASCENDANTS_AND_DESCENDANTS,
      }
    : {};
}
