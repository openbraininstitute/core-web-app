import { isBrowser } from '@/utils/environment';

import type { IBrainRegionHierarchy } from '@/api/entitycore/types/entities/brain-region';

export type TBrainRegionClickEvent = {
  dataKey: string;
  node: IBrainRegionHierarchy;
};

const BrainRegionClickEvent = 'BrainRegionClickEvent' as const;

export const makeBrainRegionClickEvent = (detail: TBrainRegionClickEvent) => {
  const event = new CustomEvent<TBrainRegionClickEvent>(BrainRegionClickEvent, {
    detail,
  });
  if (isBrowser()) window.dispatchEvent(event);
};
