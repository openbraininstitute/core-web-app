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
