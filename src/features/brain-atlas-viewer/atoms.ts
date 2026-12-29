import { atom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';

import {
  BRAIN_BACKGROUND_KEY,
  BRAIN_LOOK_KEY,
  DEFAULT_BRAIN_BACKGROUND,
  DEFAULT_BRAIN_LOOK,
  RegionMetric,
} from '@/features/brain-atlas-viewer/constants';

import type {
  TBrainBackground,
  TBrainLook,
  TRegionMetric,
} from '@/features/brain-atlas-viewer/types';

export const brainLookAtom = atomWithStorage<TBrainLook>(BRAIN_LOOK_KEY, DEFAULT_BRAIN_LOOK);

export const brainBackgroundAtom = atomWithStorage<TBrainBackground>(
  BRAIN_BACKGROUND_KEY,
  DEFAULT_BRAIN_BACKGROUND
);

export const isDataMenuHiddenAtom = atom(false);

export const pointedRegionAtom = atom<string | null>(null);

export const regionUnderMouseAtom = atom<string | null>(null);

export const regionMetricAtom = atom<TRegionMetric>(RegionMetric.None);
