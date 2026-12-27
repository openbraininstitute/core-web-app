'use client';

import { useAtomValue } from 'jotai';
import { useHydrateAtoms } from 'jotai/utils';

import {
  hierarchyRegistrySyncSettledAtom,
  speciesSelectionModeAtom,
  useHierarchyBrainRegionUrlState,
} from '@/features/brain-region-hierarchy/context';
import { resolveFirstSelection } from '@/features/brain-region-hierarchy/helpers';
import { useRemoteUserPreferenceHierarchySpeciesQuery } from '@/features/brain-region-hierarchy/hooks/use-brain-region-species';
import { useHydrated } from '@/ui/hooks/use-hydrated';

import type { PropsWithChildren } from 'react';
import type { TSpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';

/**
 * Sets the species mode while the server draws the page and while the browser takes that page
 * over, so the lists start with it. Later the selector decides.
 */
export function FirstSpeciesMode({ children }: PropsWithChildren) {
  const isHydrated = useHydrated();
  const isSettled = useAtomValue(hierarchyRegistrySyncSettledAtom);
  const { urlState } = useHierarchyBrainRegionUrlState();
  const { remoteUserPreferenceHierarchySpecies, loading } =
    useRemoteUserPreferenceHierarchySpeciesQuery();

  const first = resolveFirstSelection({
    ...urlState,
    preference: loading ? undefined : (remoteUserPreferenceHierarchySpecies ?? null),
  });
  const firstMode: Array<[typeof speciesSelectionModeAtom, TSpeciesSelectionMode]> =
    !isHydrated && !isSettled && first ? [[speciesSelectionModeAtom, first.mode]] : [];
  useHydrateAtoms(firstMode);

  return children;
}
