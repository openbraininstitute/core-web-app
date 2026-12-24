import { URL_PARAMS } from './context';

import type { TBrainRegionUrlBoundaryMode } from './constants';

export function shouldClearAppliedUrlOverrideState({
  boundaryMode,
  hasActiveUrlOverride,
}: {
  boundaryMode: TBrainRegionUrlBoundaryMode;
  hasActiveUrlOverride: boolean;
}) {
  return boundaryMode !== 'none' && !hasActiveUrlOverride;
}

/** Whether the address bar still holds the region an override was read from. */
export function isRegionInAddress(brainRegionId: string, search: string) {
  const inAddress = new URLSearchParams(search).get(URL_PARAMS.BRAIN_REGION_ID);
  return !inAddress || !brainRegionId || inAddress === brainRegionId;
}
