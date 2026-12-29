/**
 * @file Tells a data page if it starts with all species or with one.
 *
 * The menu and the lists need to know this for their first draw, also on the server. Otherwise the
 * page would start with one choice and jump to another. Once the page is running, the species menu
 * takes over.
 *
 * The layout of the data pages uses it once, around everything.
 *
 * @example
 * <FirstSpeciesMode>{children}</FirstSpeciesMode>
 */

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
