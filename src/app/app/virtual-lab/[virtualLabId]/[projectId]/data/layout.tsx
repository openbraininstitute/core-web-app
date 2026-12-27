import { getBrainAtlases } from '@/api/entitycore/queries/general/brain-atlas';
import { getBrainRegionHierarchiesWithSpecies } from '@/api/entitycore/queries/general/brain-region';
import { getWorkspaceHierarchySpeciesPreference } from '@/api/virtual-lab-svc/queries/user';
import { FirstSpeciesMode } from '@/features/brain-region-hierarchy/components/first-species-mode';
import { BrainRegionUrlBoundary } from '@/features/brain-region-hierarchy/components/url-boundary';
import { BrainRegionUrlBoundaryMode } from '@/features/brain-region-hierarchy/constants';
import { addFirstData, waitForFirstData } from '@/query-provider/first-data';
import { getQueryClient, HydrateClient } from '@/query-provider/server';
import { DataListStateSnapshotLifecycleManager } from '@/ui/segments/data-table/elements/data-lifecycle-manager';
import { keyBuilderAtlas, keyBuilderHierarchy } from '@/ui/use-query-keys/atlas';

import type { ReactNode } from 'react';
import type { WorkspaceContext } from '@/types/common';

export default async function DataLayout({
  children,
}: { params: Promise<WorkspaceContext> } & {
  children: ReactNode;
}) {
  const queryClient = await getQueryClient();
  addFirstData(
    queryClient.prefetchQuery({
      queryKey: keyBuilderHierarchy.hierarchies(),
      queryFn: () => getBrainRegionHierarchiesWithSpecies(),
    })
  );
  addFirstData(
    queryClient.prefetchQuery({
      queryKey: keyBuilderAtlas.all(),
      queryFn: () => getBrainAtlases({}),
    })
  );
  addFirstData(
    queryClient.prefetchQuery({
      queryKey: keyBuilderHierarchy.hierarchyPreference(),
      queryFn: () => getWorkspaceHierarchySpeciesPreference(),
    })
  );

  await waitForFirstData();

  return (
    <HydrateClient
      only={[
        keyBuilderHierarchy.hierarchies(),
        keyBuilderAtlas.all(),
        keyBuilderHierarchy.hierarchyPreference(),
      ]}
    >
      <FirstSpeciesMode>
        <BrainRegionUrlBoundary mode={BrainRegionUrlBoundaryMode.Sync}>
          <DataListStateSnapshotLifecycleManager>{children}</DataListStateSnapshotLifecycleManager>
        </BrainRegionUrlBoundary>
      </FirstSpeciesMode>
    </HydrateClient>
  );
}
