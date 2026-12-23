import { atomWithStorage, createJSONStorage } from 'jotai/utils';

import { PINNED_STORAGE_KEY } from '@/features/learn/walkthroughs/constants';

import type { IPinnedWalkthrough } from '@/features/learn/walkthroughs/types';

/**
 * The walkthrough pinned to the side of the platform, or null when none is pinned. It holds the
 * walkthrough's id, the frame it is on, whether its window is open or folded, its width and whether it plays.
 * Stored as JSON in sessionStorage under `PINNED_STORAGE_KEY` (`learn:<yyyymmdd><n>:walkthrough:pinned`),
 * so it stays across pages and reloads in the same tab and ends when the tab closes.
 */
export const pinnedWalkthroughAtom = atomWithStorage<IPinnedWalkthrough | null>(
  PINNED_STORAGE_KEY,
  null,
  createJSONStorage(() => window.sessionStorage)
);
