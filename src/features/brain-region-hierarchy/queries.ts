/**
 * @file The requests a data page makes to know its species and brain regions.
 *
 * The server and the browser use the same functions. So both store the answer under the same name,
 * and the browser finds what the server already loaded. It does not ask a second time.
 *
 * @example
 * await addFirstQueries(regionQueries()); // on the server, while it builds the page
 *
 * const { data } = useQuery(savedSelectionQuery()); // in the browser: already there
 */

import { getBrainAtlases } from '@/api/entitycore/queries/general/brain-atlas';
import { getBrainRegionHierarchiesWithSpecies } from '@/api/entitycore/queries/general/brain-region';
import { getWorkspaceHierarchySpeciesPreference } from '@/api/virtual-lab-svc/queries/user';
import { keyBuilderAtlas, keyBuilderHierarchy } from '@/ui/use-query-keys/atlas';

/** The species and brain region the user chose last. */
export const savedSelectionQuery = () => ({
  queryKey: keyBuilderHierarchy.hierarchyPreference(),
  queryFn: () => getWorkspaceHierarchySpeciesPreference(),
});

/** What a data page needs before it knows its species and brain region. */
export const regionQueries = () => [
  {
    queryKey: keyBuilderHierarchy.hierarchies(),
    queryFn: () => getBrainRegionHierarchiesWithSpecies(),
  },
  { queryKey: keyBuilderAtlas.all(), queryFn: () => getBrainAtlases({}) },
  savedSelectionQuery(),
];
