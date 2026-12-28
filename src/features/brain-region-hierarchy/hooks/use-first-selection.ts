/**
 * @file In the browser: which species and brain region does this page start with?
 *
 * It looks in this order:
 * - the address of the page
 * - the choice you saved last time
 * - all species, when there is nothing else
 *
 * It gives null while it does not know yet, and also once the species menu is ready, because then
 * the menu decides.
 *
 * @example
 * const first = useFirstSelection();
 * const region = first?.brainRegionId; // the region to filter the list with
 */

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
