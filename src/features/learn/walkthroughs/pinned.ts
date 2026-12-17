import { atomWithStorage, createJSONStorage } from 'jotai/utils';

import { PINNED_STORAGE_KEY } from '@/features/learn/walkthroughs/constants';

import type { IPinnedWalkthrough } from '@/features/learn/walkthroughs/types';

export const pinnedWalkthroughAtom = atomWithStorage<IPinnedWalkthrough | null>(
  PINNED_STORAGE_KEY,
  null,
  createJSONStorage(() => window.sessionStorage)
);
