'use client';

import { useAtomValue } from 'jotai';

import {
  hierarchyRegistrySyncSettledAtom,
  useHierarchyBrainRegionUrlState,
} from '@/features/brain-region-hierarchy/context';
import { resolveFirstSelection } from '@/features/brain-region-hierarchy/helpers';
import { useRemoteUserPreferenceHierarchySpeciesQuery } from '@/features/brain-region-hierarchy/hooks/use-brain-region-species';

/** The selection a data page starts with; null once the selector has settled and decides. */
export function useFirstSelection() {
  const isSettled = useAtomValue(hierarchyRegistrySyncSettledAtom);
  const { urlState } = useHierarchyBrainRegionUrlState();
  const { remoteUserPreferenceHierarchySpecies, loading } =
    useRemoteUserPreferenceHierarchySpeciesQuery();

  if (isSettled) return null;
  return resolveFirstSelection({
    ...urlState,
    preference: loading ? undefined : (remoteUserPreferenceHierarchySpecies ?? null),
  });
}
