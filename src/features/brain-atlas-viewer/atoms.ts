import { atom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';

import { BRAIN_LOOK_KEY, BrainLook, RegionMetric } from '@/features/brain-atlas-viewer/constants';

import type { TBrainLook, TRegionMetric } from '@/features/brain-atlas-viewer/types';

export const brainLookAtom = atomWithStorage<TBrainLook>(BRAIN_LOOK_KEY, BrainLook.Atlas);

export const regionMetricAtom = atom<TRegionMetric>(RegionMetric.None);
