import { BrainRegionUrlBoundaryMode } from './constants';

import type { TBrainRegionUrlBoundaryMode } from './constants';

export function shouldClearAppliedUrlOverrideState({
  boundaryMode,
  hasActiveUrlOverride,
}: {
  boundaryMode: TBrainRegionUrlBoundaryMode;
  hasActiveUrlOverride: boolean;
}) {
  return boundaryMode !== BrainRegionUrlBoundaryMode.None && !hasActiveUrlOverride;
}
