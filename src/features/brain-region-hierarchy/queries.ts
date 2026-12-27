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
