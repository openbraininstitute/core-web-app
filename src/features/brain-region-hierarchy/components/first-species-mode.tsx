'use client';

import { useHydrateAtoms } from 'jotai/utils';

import { speciesSelectionModeAtom } from '@/features/brain-region-hierarchy/context';
import { useFirstSelection } from '@/features/brain-region-hierarchy/hooks/use-first-selection';
import { useHydrated } from '@/ui/hooks/use-hydrated';

import type { PropsWithChildren } from 'react';
import type { TSpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';

/**
 * Sets the species mode while the server draws the page and while the browser takes that page
 * over, so the lists start with it. Later the selector decides.
 */
export function FirstSpeciesMode({ children }: PropsWithChildren) {
  const isHydrated = useHydrated();
  const first = useFirstSelection();
  const firstMode: Array<[typeof speciesSelectionModeAtom, TSpeciesSelectionMode]> =
    !isHydrated && first ? [[speciesSelectionModeAtom, first.mode]] : [];
  useHydrateAtoms(firstMode);

  return children;
}
